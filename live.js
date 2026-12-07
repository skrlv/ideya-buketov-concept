(() => {
  'use strict';

  const ownKey = 'idea-florist:private-room:v1';
  const service = 'https://ntfy.sh/';
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const algorithm = { name: 'AES-GCM', length: 256 };
  const hash = location.hash;
  const capability = /^#(?:room|shop)/i.test(hash);
  const singleCard = hash.startsWith('#order=');
  let room;
  let topic;
  let recipient;
  let reader;
  let listening = false;
  let checking = false;
  let timer;
  let failures = 0;
  let nextRead = 0;
  let nextPublish = 0;
  let lastEvent;
  const pending = new Map();
  const recent = new Set();

  function encode(bytes) {
    return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  }
  function decode(value, length) {
    if (typeof value !== 'string' || !/^[\w-]+$/.test(value) || value.length > 2048) throw Error('Некорректная ссылка.');
    const data = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    if ((length && data.length !== length) || encode(data) !== value) throw Error('Некорректная длина ключа.');
    return data;
  }
  function parseRoom(value, privateRoom) {
    const parts = value.split('.');
    if (parts.length !== (privateRoom ? 3 : 2)) throw Error('Неполная ссылка.');
    const [nonce, pub, secret] = parts;
    decode(nonce, 16);
    if (decode(pub, 65)[0] !== 4) throw Error('Некорректный ключ.');
    if (privateRoom) decode(secret, 32);
    return { nonce, pub, secret };
  }
  function format(value, includeSecret) {
    return [value.nonce, value.pub, ...(includeSecret ? [value.secret] : [])].join('.');
  }
  function getOwn() {
    try {
      const stored = localStorage.getItem(ownKey);
      return stored ? parseRoom(stored, true) : null;
    } catch { return null; }
  }
  function saveOwn(value) {
    try { localStorage.setItem(ownKey, format(value, true)); } catch { /* The exported room link works without storage. */ }
    return value;
  }
  async function newRoom() {
    const keys = await crypto.subtle.generateKey(curve, true, ['deriveKey']);
    const raw = await crypto.subtle.exportKey('raw', keys.publicKey);
    const jwk = await crypto.subtle.exportKey('jwk', keys.privateKey);
    return { nonce: encode(crypto.getRandomValues(new Uint8Array(16))), pub: encode(raw), secret: jwk.d };
  }
  async function loadOwn() {
    const saved = getOwn();
    if (saved) return saved;
    if (navigator.locks) return navigator.locks.request(ownKey, async () => getOwn() || saveOwn(await newRoom()));
    // IndexedDB serializes these read-write transactions even on browsers without Web Locks.
    const candidate = await newRoom();
    if (!window.indexedDB) return saveOwn(getOwn() || candidate);
    return new Promise(resolve => {
      const fallback = () => resolve(saveOwn(getOwn() || candidate));
      let open;
      try { open = indexedDB.open(ownKey, 1); } catch { fallback(); return; }
      open.onerror = fallback;
      open.onblocked = fallback;
      open.onupgradeneeded = () => open.result.createObjectStore('settings');
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('settings', 'readwrite');
        const store = tx.objectStore('settings');
        let selected;
        const read = store.get('owner');
        read.onsuccess = () => {
          try { selected = parseRoom(read.result, true); } catch { selected = getOwn() || candidate; store.put(format(selected, true), 'owner'); }
        };
        tx.oncomplete = () => { db.close(); resolve(saveOwn(selected)); };
        tx.onabort = () => { db.close(); fallback(); };
      };
    });
  }
  async function importPublic(pub) {
    return crypto.subtle.importKey('raw', decode(pub, 65), curve, false, []);
  }
  async function init() {
    if (!crypto.subtle || singleCard) return false;
    if (capability && !/^#(?:room|shop)=/.test(hash)) return false;
    const value = capability ? parseRoom(hash.slice(hash.indexOf('=') + 1), hash.startsWith('#room=')) : await loadOwn();
    const publicKey = await importPublic(value.pub);
    let privateKey;
    if (value.secret) {
      const raw = decode(value.pub, 65);
      const jwk = { kty: 'EC', crv: 'P-256', x: encode(raw.slice(1, 33)), y: encode(raw.slice(33)), d: value.secret, ext: true };
      privateKey = await crypto.subtle.importKey('jwk', jwk, curve, false, ['deriveKey']);
    }
    const fingerprint = await crypto.subtle.digest('SHA-256', encoder.encode(format(value, false)));
    topic = 'idea-buketov-' + Array.from(new Uint8Array(fingerprint).slice(0, 24), n => n.toString(16).padStart(2,'0')).join('');
    recipient = publicKey;
    reader = privateKey;
    room = value;
    return true;
  }

  function makeLink(file, fragment) {
    const url = new URL(file, location.href);
    url.hash = fragment;
    return url.href;
  }
  function inboxUrl() {
    return room?.secret ? makeLink('./florist.html', 'room=' + format(room, true)) : null;
  }
  function shopUrl() {
    return room ? makeLink('./', 'shop=' + format(room, false)) : makeLink('./', capability ? 'shop=invalid' : '');
  }
  function roomId() {
    return room ? 'r_' + room.nonce + '_' + room.pub : capability ? 'unavailable_room' : 'offline_owner';
  }
  function status(message) {
    const node = document.getElementById('live-status');
    if (node && node.textContent !== message) node.textContent = message;
  }

  async function request(path, options = {}) {
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 9000);
    try {
      const response = await fetch(service + path, {
        credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: abort.signal, ...options
      });
      if (!response.ok) {
        const error = Error('Канал временно недоступен.');
        error.status = response.status;
        const value = response.headers.get('retry-after');
        const seconds = value && (/^\d+$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000);
        if (Number.isFinite(seconds) && seconds > 0) error.retry = seconds * 1000;
        throw error;
      }
      return await response.text();
    } finally { clearTimeout(timeout); }
  }
  function keyFor(privateKey, publicKey, usage) {
    return crypto.subtle.deriveKey({ name: 'ECDH', public: publicKey }, privateKey, algorithm, false, [usage]);
  }
  function cipherSpec(iv) {
    return { name: 'AES-GCM', iv, additionalData: encoder.encode(topic), tagLength: 128 };
  }
  async function send(record) {
    if (recent.has(record.id)) return true;
    if (Date.now() < nextPublish) return false;
    nextPublish = Date.now() + 750;
    // The canonical card contains only fixed fictional delivery choices, dates and amounts.
    const clear = new URL(FlowerRelay.linkFor(record)).hash;
    const ephemeral = await crypto.subtle.generateKey(curve, true, ['deriveKey']);
    const publicBytes = await crypto.subtle.exportKey('raw', ephemeral.publicKey);
    const sharedKey = await keyFor(ephemeral.privateKey, recipient, 'encrypt');
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(cipherSpec(iv), sharedKey, encoder.encode(clear));
    const body = ['f1', encode(publicBytes), encode(iv), encode(encrypted)].join('.');
    let confirmation;
    try {
      confirmation = JSON.parse(await request(topic, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body }));
    } catch (error) {
      if (error.status === 429) nextPublish = Date.now() + (error.retry || 60000);
      return false;
    }
    if (confirmation.event !== 'message' || confirmation.topic !== topic || confirmation.message !== body || !confirmation.id) return false;
    recent.add(record.id);
    if (recent.size > 200) recent.delete(recent.values().next().value);
    return true;
  }
  async function publish(record) {
    if (!await ready || !record?.id) return { sent:false, inboxUrl:null };
    if (!pending.has(record.id)) pending.set(record.id, send(record).catch(() => false).finally(() => pending.delete(record.id)));
    return { sent: await pending.get(record.id), inboxUrl: inboxUrl() };
  }
  async function receive(message) {
    if (typeof message !== 'string' || message.length > 1500) return;
    const parts = message.split('.');
    if (parts.length !== 4 || parts[0] !== 'f1') return;
    const key = await keyFor(reader, await importPublic(parts[1]), 'decrypt');
    const clear = await crypto.subtle.decrypt(cipherSpec(decode(parts[2], 12)), key, decode(parts[3]));
    FlowerRelay.importOrder(FlowerRelay.readLink(decoder.decode(clear)));
  }
  function schedule(delay) {
    clearTimeout(timer);
    if (!document.hidden && navigator.onLine !== false) timer = setTimeout(poll, delay);
  }
  async function poll() {
    if (checking || !listening || document.hidden || navigator.onLine === false) return;
    if (Date.now() < nextRead) { schedule(nextRead - Date.now()); return; }
    checking = true;
    let delay = 6000;
    try {
      const history = await request(topic + '/json?poll=1&since=' + encodeURIComponent(lastEvent || 'all'));
      for (const line of history.split('\n')) {
        if (!line.trim()) continue;
        let event;
        try { event = JSON.parse(line); } catch { continue; }
        if (event.event !== 'message' || event.topic !== topic) continue;
        try { await receive(event.message); } catch { /* Ignore malformed or unrelated messages. */ }
        if (/^[a-zA-Z0-9]{1,32}$/.test(event.id)) lastEvent = event.id;
      }
      failures = 0;
      status('Канал подключён. Новые демо-заявки появляются автоматически.');
    } catch (error) {
      failures++;
      delay = Math.min(60000, 3000 * 2 ** Math.min(5, failures));
      if (error.status === 429) delay = Math.max(delay, error.retry || 60000);
      status('Связь с каналом прервалась. Журнал повторит подключение автоматически.');
    } finally {
      checking = false;
      nextRead = Date.now() + delay;
      schedule(delay);
    }
  }
  async function listen() {
    if (listening) return;
    if (!await ready || !reader) {
      status('Канал недоступен. Откройте полную ссылку на журнал флориста.');
      return;
    }
    if (listening) return;
    listening = true;
    status('Подключаем журнал к каналу заявок…');
    function resume() {
      if (document.hidden) clearTimeout(timer);
      else if (navigator.onLine === false) status('Нет связи. Журнал продолжит проверку после подключения.');
      else poll();
    }
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    window.addEventListener('offline', resume);
    resume();
  }
  const ready = init().catch(() => false);
  window.FlowerLive = { ready, roomId, inboxUrl, shopUrl, publish, listen };
})();
