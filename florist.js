(() => {
  'use strict';
  const relay = window.FlowerRelay;
  const workbench = document.querySelector('#workbench');
  const ticket = document.querySelector('#ticket');
  const inbox = document.querySelector('#order-list');
  const empty = document.querySelector('#empty');
  const failure = document.querySelector('#failure');
  const feedback = document.querySelector('#feedback');
  const channelActions = document.querySelector('#channel-actions');
  let current;
  let invalid = false;
  let imported = false;
  let listening = false;
  let channelReady = false;
  const money = number => number.toLocaleString('ru-RU') + '\u00a0₽';
  const identifier = id => '№ ' + id.slice(-6).toUpperCase();

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }
  function line(parent, term, description) {
    parent.append(element('dt', null, term), element('dd', null, description));
  }
  function renderList(rows) {
    inbox.replaceChildren();
    for (const order of rows) {
      const product = relay.products[order.bouquet];
      const button = element('button', 'entry');
      button.type = 'button';
      button.dataset.id = order.id;
      if (current === order.id) button.setAttribute('aria-current', 'true');
      button.setAttribute('aria-label', product.name + ', ' + identifier(order.id) + ', ' + relay.statuses[order.status]);
      const image = element('img');
      image.src = './assets/' + product.image; image.alt = ''; image.width = 54; image.height = 64;
      const text = element('span', 'entry-text');
      text.append(element('strong', null, product.name), element('small', null, relay.displayDate(order.date)), element('span', 'entry-status', relay.statuses[order.status]));
      button.append(image, text);
      inbox.append(button);
    }
  }
  function renderTicket(order) {
    const product = relay.products[order.bouquet];
    const head = element('div', 'ticket-head');
    const title = element('div');
    title.append(element('p', 'order-number', 'Заявка ' + identifier(order.id)), element('h2', null, 'Букет «' + product.name + '»'));
    const photo = element('img');
    photo.src = './assets/' + product.image; photo.alt = ''; photo.width = 94; photo.height = 102;
    head.append(title, photo);
    const info = element('dl', 'spec');
    line(info, 'Дата доставки', relay.displayDate(order.date));
    line(info, 'Интервал', relay.slots[order.slot] + ' мск');
    line(info, 'Цена букета в демо', money(product.price));
    line(info, 'Бюджет покупателя', 'До ' + money(order.budget));
    const home = order.destination === 'home';
    line(info, 'Куда доставить', 'Вологда · ' + relay.destinations[order.destination]);
    line(info, 'Учебный адрес', home ? 'Демо-улица, д. 1, кв. 7' : 'Демо-проспект, д. 2, офис 3');
    line(info, 'Учебный контакт', home ? 'Получатель А · +7 (000) 000-00-01' : 'Получатель Б · +7 (000) 000-00-02');

    const controls = element('div', 'ticket-controls');
    const status = element('label', 'status');
    status.append(element('span', null, 'Этап работы'));
    const options = element('select');
    options.id = 'ticket-status';
    for (const [value, name] of Object.entries(relay.statuses)) {
      const option = element('option', null, name);
      option.value = value; option.selected = order.status === value; options.append(option);
    }
    status.append(options);
    const copy = element('button', 'subtle', 'Скопировать ссылку на заявку');
    copy.type = 'button'; copy.dataset.action = 'copy-order';
    controls.append(status, copy);
    const note = element('p', 'card-note', 'Контакты и адрес в карточке учебные. Этап работы сохраняется в этом браузере.');
    ticket.replaceChildren(head, info, controls, note);
  }
  function render() {
    if (location.hash.startsWith('#room=') && !channelReady && !invalid) {
      workbench.hidden = true; empty.hidden = true; channelActions.hidden = true;
      return;
    }
    const rows = relay.list();
    if (!rows.some(order => order.id === current)) current = rows[0]?.id;
    failure.hidden = !invalid;
    workbench.hidden = !rows.length || invalid;
    empty.hidden = rows.length > 0 || invalid;
    channelActions.hidden = imported || invalid || !channelReady;
    if (!rows.length || invalid) return;
    const previouslyFocused = document.activeElement;
    const focusedId = inbox.contains(previouslyFocused) ? previouslyFocused.dataset.id : null;
    const restoreStatus = previouslyFocused?.id === 'ticket-status';
    renderList(rows);
    renderTicket(rows.find(order => order.id === current));
    if (focusedId) [...inbox.children].find(button => button.dataset.id === focusedId)?.focus({ preventScroll:true });
    if (restoreStatus) document.getElementById('ticket-status').focus({ preventScroll:true });
  }
  function openLocation() {
    invalid = false;
    imported = location.hash.startsWith('#order=');
    if (imported) {
      try {
        const result = relay.importOrder(relay.readLink(location.hash));
        current = result.id;
        if (!result.stored) feedback.textContent = 'Хранилище браузера недоступно. Сохраните ссылку на заявку.';
      } catch { invalid = true; }
    } else if (location.hash && !(location.hash.startsWith('#room=') && location.hash.length > 6 && location.hash.length <= 5000) && location.hash !== '#content') {
      invalid = true;
    }
    if (location.hash.startsWith('#room=') && !window.FlowerLive) invalid = true;
    render();
    if (!invalid && !imported && !listening && typeof window.FlowerLive?.listen === 'function') {
      listening = true;
      const live = window.FlowerLive;
      Promise.resolve(live.ready).then(() => {
        const shop = live.shopUrl();
        const desk = live.inboxUrl();
        channelReady = Boolean(shop && desk);
        if (location.hash.startsWith('#room=') && !desk) { invalid = true; render(); return; }
        if (shop) {
          for (const link of document.querySelectorAll('a[href="./"]')) link.href = shop;
        }
        render();
        return live.listen();
      }).catch(() => {
        if (location.hash.startsWith('#room=') && !channelReady) { invalid = true; render(); }
        document.querySelector('#live-status').textContent = 'Канал временно недоступен. Карточку можно открыть по отдельной ссылке.';
      });
    }
  }
  function copyLink(url) {
    feedback.textContent = '';
    relay.copy(url).then(() => { feedback.textContent = 'Ссылка скопирована.'; }).catch(() => {
      feedback.replaceChildren();
      const label = element('label', 'manual-copy', 'Выделите и скопируйте ссылку');
      const field = element('input');
      field.readOnly = true; field.value = url; label.append(field); feedback.append(label);
      field.focus(); field.select();
    });
  }
  inbox.addEventListener('click', event => {
    const button = event.target.closest('[data-id]');
    if (!button) return;
    current = button.dataset.id;
    feedback.replaceChildren();
    render();
    if (matchMedia('(max-width: 720px)').matches) {
      ticket.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
  });
  ticket.addEventListener('change', event => {
    if (event.target.id !== 'ticket-status') return;
    const ok = relay.setStatus(current, event.target.value);
    feedback.textContent = ok ? 'Этап работы сохранён.' : 'Этап изменён до закрытия страницы. Хранилище браузера недоступно.';
  });
  ticket.addEventListener('click', event => {
    const button = event.target.closest('[data-action="copy-order"]');
    if (button) copyLink(relay.linkFor(relay.list().find(order => order.id === current)));
  });
  channelActions.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    feedback.textContent = '';
    try {
      await window.FlowerLive.ready;
      const url = button.id === 'copy-shop' ? window.FlowerLive.shopUrl() : window.FlowerLive.inboxUrl();
      if (!url) throw new Error();
      copyLink(url);
    } catch { feedback.textContent = 'Не удалось подготовить ссылку на канал. Можно поделиться отдельной заявкой.'; }
  });
  document.querySelector('.skip').addEventListener('click', event => {
    event.preventDefault();
    document.getElementById('content').focus();
  });
  relay.subscribe(render);
  window.addEventListener('hashchange', () => {
    // A journal link and a single-card link have separate subscriptions and storage.
    if (location.hash !== '#content') location.reload();
  });
  openLocation();
})();
