(() => {
  'use strict';
  const products = Object.freeze({
    rosa: { name: 'Румянец', price: 2900, image: 'rosa.webp' },
    vinyl: { name: 'Винил', price: 4500, image: 'vinyl.webp' },
    luna: { name: 'Луна', price: 6900, image: 'luna.webp' }
  });
  const slots = Object.freeze({ morning: '10:00–13:00', day: '13:00–16:00', evening: '16:00–19:00' });
  const destinations = Object.freeze({ home: 'Квартира', office: 'Офис' });
  const statuses = Object.freeze({ new: 'Новая', preparing: 'В сборке', ready: 'Собрана' });
  const groupPrefix = 'idea-florist:v1:';
  let activeScope;
  function scope() {
    let result;
    if (location.hash.startsWith('#order=')) {
      try { result = 'card-' + readLink(location.hash).id; } catch { result = 'invalid'; }
    } else {
      let room;
      try { room = window.FlowerLive?.roomId?.(); } catch { /* Invalid room links are reported by the journal. */ }
      result = typeof room === 'string' && /^[a-zA-Z0-9_-]{12,120}$/.test(room) ? room : 'local';
    }
    if (activeScope !== result) {
      memory.clear();
      progress.clear();
      activeScope = result;
    }
    return groupPrefix + result + ':';
  }
  const ordersKey = () => scope() + 'order:';
  const statusesKey = () => scope() + 'status:';
  const memory = new Map();
  const progress = new Map();
  const changes = new EventTarget();
  const idPattern = /^[a-f0-9]{24}$/;

  function requireValue(ok) {
    if (!ok) throw new Error('Некорректные данные заявки.');
  }
  function displayDate(date) {
    return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(date + 'T12:00:00Z'));
  }
  function localToday() {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const part = name => parts.find(item => item.type === name).value;
    return part('year') + '-' + part('month') + '-' + part('day');
  }
  function normalizeOrder(raw, historical) {
    requireValue(raw && typeof raw === 'object' && !Array.isArray(raw));
    const { bouquet, budget, date, slot, destination } = raw;
    requireValue(typeof bouquet === 'string' && Object.hasOwn(products, bouquet));
    requireValue(Number.isSafeInteger(budget) && budget >= products[bouquet].price && budget <= 1000000);
    requireValue(typeof date === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(date));
    const when = new Date(date + 'T12:00:00Z');
    requireValue(Number.isFinite(when.getTime()) && when.toISOString().slice(0, 10) === date);
    if (!historical) requireValue(date >= localToday());
    requireValue(typeof slot === 'string' && Object.hasOwn(slots, slot));
    requireValue(typeof destination === 'string' && Object.hasOwn(destinations, destination));
    return { bouquet, budget, date, slot, destination };
  }
  function canonical(raw) {
    requireValue(raw && typeof raw.id === 'string' && idPattern.test(raw.id));
    requireValue(Number.isSafeInteger(raw.created) && raw.created > 0 && raw.created < 10000000000000);
    return { id: raw.id, created: raw.created, ...normalizeOrder(raw, true) };
  }
  function storedValue(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function persist(key, value) {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
  }
  function findOrder(id) {
    if (!idPattern.test(id)) return null;
    const saved = storedValue(ordersKey() + id);
    if (saved) {
      try {
        const record = canonical(JSON.parse(saved));
        if (record.id === id) { memory.set(id, record); return record; }
      } catch { /* A broken local entry must not block other orders. */ }
    }
    return memory.get(id) || null;
  }
  function readStatus(id) {
    const status = storedValue(statusesKey() + id) || progress.get(id);
    return Object.hasOwn(statuses, status) ? status : 'new';
  }
  function importOrder(raw) {
    const record = canonical(raw);
    const existing = findOrder(record.id);
    if (existing) requireValue(JSON.stringify(existing) === JSON.stringify(record));
    memory.set(record.id, record);
    const stored = persist(ordersKey() + record.id, JSON.stringify(record));
    if (!existing) changes.dispatchEvent(new Event('change'));
    return { ...record, stored };
  }
  function list() {
    const orderPrefix = ordersKey();
    let keys = [];
    try { keys = Object.keys(localStorage); } catch { /* The current page still has its in-memory orders. */ }
    for (const key of keys) {
      if (key.startsWith(orderPrefix)) findOrder(key.slice(orderPrefix.length));
    }
    return [...memory.values()].sort((a, b) => b.created - a.created || a.id.localeCompare(b.id))
      .map(order => ({ ...order, status: readStatus(order.id) }));
  }
  function setStatus(id, status) {
    requireValue(typeof status === 'string' && Object.hasOwn(statuses, status) && findOrder(id));
    progress.set(id, status);
    const stored = persist(statusesKey() + id, status);
    changes.dispatchEvent(new Event('change'));
    return stored;
  }
  function linkFor(raw) {
    const order = canonical(raw);
    const values = [1, order.id, order.created, order.bouquet, order.budget, order.date, order.slot, order.destination];
    // Only fixed codes, a date, budget and a random ID enter the shareable fragment.
    const bytes = new TextEncoder().encode(JSON.stringify(values));
    const encoded = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const url = new URL('./florist.html', location.href);
    url.hash = 'order=' + encoded;
    return url.href;
  }
  function readLink(hash) {
    const match = /^#order=([A-Za-z0-9_-]{1,600})$/.exec(hash);
    requireValue(match);
    const ascii = atob(match[1].replace(/-/g, '+').replace(/_/g, '/'));
    const values = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(ascii, c => c.charCodeAt(0))));
    requireValue(Array.isArray(values) && values.length === 8 && values[0] === 1);
    const [, id, created, bouquet, budget, date, slot, destination] = values;
    return canonical({ id, created, bouquet, budget, date, slot, destination });
  }
  function submit(input) {
    const clean = normalizeOrder(input, false);
    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('');
    const order = { id, created: Date.now(), ...clean };
    const { stored } = importOrder(order);
    return { id, url: linkFor(order), stored, order };
  }
  async function copy(url) {
    try { await navigator.clipboard.writeText(url); return; } catch { /* Some mobile browsers expose only selection copying. */ }
    const previousFocus = document.activeElement;
    const field = document.createElement('textarea');
    field.readOnly = true;
    field.value = url;
    field.style.cssText = 'position:fixed;inset:0 auto auto 0;opacity:0;font-size:16px;';
    document.body.append(field);
    try {
      field.focus(); field.select(); field.setSelectionRange(0, url.length);
      if (!document.execCommand('copy')) throw new Error('Не удалось скопировать ссылку.');
    } finally { field.remove(); previousFocus?.focus({ preventScroll: true }); }
  }
  async function share(url) {
    if (typeof navigator.share === 'function') {
      await navigator.share({ title: 'Идея букетов · демо-заявка', url });
      return 'shared';
    }
    await copy(url);
    return 'copied';
  }
  function subscribe(handler) {
    changes.addEventListener('change', handler);
    return () => changes.removeEventListener('change', handler);
  }
  window.addEventListener('storage', e => {
    const orderPrefix = ordersKey();
    const statusPrefix = statusesKey();
    if (e.key !== null && !e.key.startsWith(orderPrefix) && !e.key.startsWith(statusPrefix)) return;
    if (e.key === null) { memory.clear(); progress.clear(); }
    else if (!e.newValue && e.key.startsWith(orderPrefix)) memory.delete(e.key.slice(orderPrefix.length));
    else if (!e.newValue && e.key.startsWith(statusPrefix)) progress.delete(e.key.slice(statusPrefix.length));
    changes.dispatchEvent(new Event('change'));
  });
  window.FlowerRelay = { submit, importOrder, linkFor, readLink, list, setStatus, copy, share, subscribe, products, statuses, slots, destinations, displayDate };
})();
