(() => {
  'use strict';

  const app = document.getElementById('order-app');
  if (!app) return;
  const flowers = [
    { id: 'rosa', name: 'Румянец', price: 2900, description: 'Пудровый, мягкий, воздушный.', alt: 'Светло-розовый букет «Румянец»', color: '#d6a7a0' },
    { id: 'vinyl', name: 'Винил', price: 4500, description: 'Вишнёвые оттенки и глубокие тени.', alt: 'Букет «Винил» в винных оттенках', color: '#8f4553' },
    { id: 'luna', name: 'Луна', price: 6900, description: 'Белые цветы и чистые линии.', alt: 'Белые цветы и зелень в букете «Луна»', color: '#93a795' }
  ];
  const slots = [
    { id: 'morning', label: '10:00–13:00', end: 13 },
    { id: 'day', label: '13:00–16:00', end: 16 },
    { id: 'evening', label: '16:00–19:00', end: 19 }
  ];
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  });
  const displayDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const moneyFormat = new Intl.NumberFormat('ru-RU');
  const money = value => moneyFormat.format(value) + ' ₽';
  const arrow = '<svg class="fo-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
  const tick = '<svg class="fo-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>';
  const nowInVologda = () => {
    const parts = Object.fromEntries(clock.formatToParts(new Date()).map(part => [part.type, part.value]));
    return { date: parts.year + '-' + parts.month + '-' + parts.day, hour: Number(parts.hour) };
  };
  function tomorrowInVologda() {
    const date = new Date(nowInVologda().date + 'T12:00:00Z');
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
  }

  app.innerHTML = `
    <div class="fo-wrap">
      <header class="fo-heading"><h2>Выберите свой букет<span>.</span></h2><p>Задайте бюджет и день доставки. Флорист увидит ваш выбор в одной заявке.</p></header>
      <form class="fo-form" novalidate>
        <div class="fo-filters">
          <div class="fo-filter"><label for="fo-budget">Бюджет до</label><div class="fo-filter-body"><div class="fo-money"><input id="fo-budget" name="budget" type="number" min="1" max="1000000" step="1" inputmode="numeric" value="7000" required aria-describedby="fo-budget-error"><span aria-hidden="true">₽</span></div>
          <div class="fo-presets" aria-label="Быстрый выбор бюджета">${[3000,5000,7000].map(n => '<button type="button" data-budget="' + n + '" aria-pressed="' + (n === 7000) + '">' + moneyFormat.format(n) + '</button>').join('')}</div></div>
          <p class="fo-error" id="fo-budget-error" hidden></p></div>
          <div class="fo-filter"><label for="fo-date">Дата доставки</label><div class="fo-filter-body"><input id="fo-date" name="date" type="date" max="2099-12-31" required aria-describedby="fo-date-error"></div><p class="fo-error" id="fo-date-error" hidden></p></div>
        </div>
        <div class="fo-board">
          <figure class="fo-portrait" aria-label="Фотография выбранного букета">
            <div class="fo-picture"><img src="./assets/rosa.webp" alt="Светло-розовый букет «Румянец»" loading="lazy" decoding="async"></div>
            <figcaption><span class="fo-art-name">Румянец</span><span class="fo-art-price">2 900 ₽</span></figcaption>
          </figure>
          <div class="fo-choices">
            <fieldset class="fo-items"><legend>Букеты в бюджете <span class="fo-available" aria-live="polite"></span></legend>
              <div class="fo-options">${flowers.map(flower => `<label class="fo-option" data-flower="${flower.id}"><input type="radio" name="bouquet" value="${flower.id}"><span class="fo-check" aria-hidden="true">${tick}</span><img class="fo-thumb" src="./assets/${flower.id}.webp" width="42" height="48" loading="lazy" alt=""><span class="fo-option-name">${flower.name}<small>${flower.description}</small></span><span class="fo-option-price">${money(flower.price)}</span></label>`).join('')}</div>
            </fieldset>
            <p class="fo-prices">Цены и букеты для примера. Наличие на выбранную дату и стоимость доставки подтверждает флорист.</p>
            <div class="fo-empty" hidden><p>Самый доступный букет в этой подборке стоит <strong>2 900 ₽</strong>.</p><button type="button" class="fo-text-button" data-minimum>Показать за 2 900 ₽ ${arrow}</button></div>
            <fieldset class="fo-time"><legend>Время доставки</legend><div class="fo-chips">${slots.map(slot => `<label><input type="radio" name="slot" value="${slot.id}"><span>${slot.label}</span></label>`).join('')}</div><p class="fo-error" id="fo-time-error" hidden></p></fieldset>
            <div class="fo-destination"><label for="fo-destination">Куда доставить</label><select id="fo-destination" name="destination"><option value="home">Домой, Вологда</option><option value="office">В офис, Вологда</option></select><p>В демо адрес и контакт получателя уже заполнены условными данными.</p></div>
            <div class="fo-submit-line"><button class="fo-submit" type="submit">Передать демо-заявку ${arrow}</button><p class="fo-error" id="fo-submit-error" role="alert" hidden></p></div>
          </div>
        </div>
      </form>
      <section class="fo-done" hidden aria-labelledby="fo-done-title">
        <div class="fo-ticket"><div class="fo-ticket-head"><span>Заявка флористу</span><span class="fo-ticket-id"></span></div>
          <h3 id="fo-done-title" tabindex="-1">Карточка готова</h3><p class="fo-result-detail"></p>
          <dl class="fo-recap"></dl>
          <a class="fo-submit fo-open-result">Открыть карточку флориста ${arrow}</a>
        </div>
        <div class="fo-transfer"><h4>Передать карточку</h4><p>По этой ссылке можно открыть одну демо-заявку на другом устройстве.</p><div class="fo-tools"><button type="button" class="fo-text-button" data-copy>Скопировать ссылку</button><button type="button" class="fo-text-button" data-share hidden>Поделиться</button></div>
          <label class="fo-manual" hidden>Ссылка на карточку<input type="text" readonly></label><p class="fo-transfer-status" role="status"></p>
          <button type="button" class="fo-reset">Собрать ещё один букет ${arrow}</button>
        </div>
      </section>
    </div>`;

  const form = app.querySelector('form');
  const budget = form.elements.budget;
  const date = form.elements.date;
  const options = [...app.querySelectorAll('.fo-option')];
  const chips = [...app.querySelectorAll('input[name="slot"]')];
  const presets = [...app.querySelectorAll('[data-budget]')];
  const figure = app.querySelector('.fo-portrait');
  const picture = app.querySelector('.fo-picture');
  const submit = app.querySelector('.fo-submit-line button');
  const done = app.querySelector('.fo-done');
  let selection = flowers[0];
  let lastPortrait = '';
  let lastResult;
  let inFlight = false;
  let budgetTouched = false;
  let dateTouched = false;
  const photoMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function fieldMessage(id, message, field) {
    const item = app.querySelector('#' + id);
    item.textContent = message;
    item.hidden = !message;
    if (field) {
      if (message) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    }
  }

  function readBudget() {
    return budget.validity.valid && Number.isSafeInteger(budget.valueAsNumber) ? budget.valueAsNumber : null;
  }

  function paintPhoto() {
    if (!selection || lastPortrait === selection.id) return;
    const hadPortrait = Boolean(lastPortrait);
    lastPortrait = selection.id;
    const current = picture.querySelector('img');
    current.src = './assets/' + selection.id + '.webp';
    current.alt = selection.alt;
    picture.style.backgroundColor = selection.color;
    app.querySelector('.fo-art-name').textContent = selection.name;
    app.querySelector('.fo-art-price').textContent = money(selection.price);
    if (hadPortrait && !photoMotion.matches && current.animate) {
      for (const motion of current.getAnimations()) motion.cancel();
      current.animate([
        { clipPath: 'polygon(0 0, 72% 0, 33% 100%, 0 100%)', transform: 'translateX(2%)' },
        { clipPath: 'polygon(0 0, 102% 0, 102% 100%, 0 100%)', transform: 'translateX(0)' }
      ], { duration: 360, easing: 'cubic-bezier(.2,.75,.2,1)' });
    }
  }

  function syncBudget() {
    const limit = readBudget();
    const eligible = limit === null ? [] : flowers.filter(flower => flower.price <= limit);
    if (!eligible.some(flower => flower.id === selection?.id)) selection = eligible[0] || null;
    app.querySelector('.fo-available').textContent = '· ' + eligible.length;
    for (const label of options) {
      const input = label.querySelector('input');
      const enabled = eligible.some(flower => flower.id === input.value);
      label.hidden = !enabled;
      input.disabled = !enabled;
      input.checked = selection?.id === input.value;
    }
    for (const button of presets) button.setAttribute('aria-pressed', String(Number(button.dataset.budget) === limit));
    app.querySelector('.fo-empty').hidden = Boolean(eligible.length) || limit === null;
    app.querySelector('.fo-prices').hidden = !eligible.length;
    figure.hidden = !eligible.length;
    app.querySelector('.fo-board').classList.toggle('fo-no-match', !eligible.length);
    fieldMessage('fo-budget-error', limit === null && budgetTouched ? 'Введите целую сумму от 1 до 1 000 000 ₽.' : '', budget);
    paintPhoto();
  }

  function syncDate(force) {
    const now = nowInVologda();
    date.min = now.date;
    const valid = Boolean(date.value) && date.validity.valid && date.value.length === 10;
    const dateError = date.validity.rangeOverflow ? 'Выберите дату до конца 2099 года.' : 'Выберите сегодняшнюю или будущую дату.';
    fieldMessage('fo-date-error', !valid && (force || dateTouched) ? dateError : '', date);
    for (const chip of chips) {
      const slot = slots.find(value => value.id === chip.value);
      chip.disabled = !valid || (date.value === now.date && now.hour >= slot.end);
      if (chip.disabled) chip.checked = false;
    }
    const first = chips.find(el => !el.disabled);
    if (first && !chips.some(el => el.checked)) first.checked = true;
    fieldMessage('fo-time-error', valid && !first ? 'На сегодня интервалы закончились. Выберите другой день.' : '');
    return valid && Boolean(first);
  }

  function sync() {
    syncBudget();
    const hasTime = syncDate(false);
    submit.disabled = inFlight || !selection || !hasTime;
    app.querySelector('.fo-time').disabled = !selection;
    form.elements.destination.disabled = !selection;
  }

  date.value = tomorrowInVologda();
  sync();
  budget.addEventListener('input', () => { budgetTouched = true; sync(); });
  budget.addEventListener('blur', () => { budgetTouched = true; sync(); });
  date.addEventListener('input', () => { dateTouched = true; sync(); });
  date.addEventListener('blur', () => { dateTouched = true; sync(); });
  window.addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });

  for (const button of presets) button.addEventListener('click', () => {
    budget.value = button.dataset.budget;
    budgetTouched = true;
    sync();
  });
  window.addEventListener('flower:pick', event => {
    if (inFlight) return;
    const flower = flowers.find(item => item.id === event.detail?.id);
    if (!flower) return;
    done.hidden = true;
    form.hidden = false;
    if (readBudget() === null || readBudget() < flower.price) budget.value = flower.price;
    selection = flower;
    sync();
  });
  app.querySelector('[data-minimum]').addEventListener('click', () => {
    budget.value = flowers[0].price;
    sync();
    options[0].querySelector('input').focus({preventScroll: true});
  });
  form.addEventListener('change', event => {
    if (event.target.name !== 'bouquet') return;
    selection = flowers.find(flower => flower.id === event.target.value);
    paintPhoto();
  });

  const manual = app.querySelector('.fo-manual');
  function offerManualLink() {
    manual.hidden = false;
    const input = manual.querySelector('input');
    input.value = lastResult.url;
    input.focus();
    input.select();
    app.querySelector('.fo-transfer-status').textContent = 'Ссылка выделена. Скопируйте её через меню устройства.';
  }

  function showReceipt(receipt, remote, details) {
    lastResult = receipt;
    const title = app.querySelector('#fo-done-title');
    title.textContent = remote?.sent ? 'Заявка передана' : 'Карточка готова';
    app.querySelector('.fo-result-detail').textContent = remote?.sent
      ? 'Заявка появилась в демонстрационном журнале флориста. Магазин не принимает реальных заказов через это демо.'
      : 'Карточку можно посмотреть и передать флористу по отдельной ссылке. Реальный заказ не оформлен.';
    app.querySelector('.fo-ticket-id').textContent = '№ ' + receipt.id.slice(-6).toUpperCase();
    const recap = app.querySelector('.fo-recap');
    recap.replaceChildren();
    const lines = [
      ['Букет', details.flower.name + ' · ' + money(details.flower.price)],
      ['Бюджет', 'до ' + money(details.budget)],
      ['Доставка', displayDate.format(new Date(details.date + 'T12:00:00Z')) + ', ' + details.slotLabel],
      ['Получение', details.destination === 'home' ? 'Домой, Вологда' : 'В офис, Вологда']
    ];
    for (const [name, detail] of lines) {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = name;
      dd.textContent = detail;
      recap.append(dt, dd);
    }
    const openResult = app.querySelector('.fo-open-result');
    openResult.href = remote?.sent && remote.inboxUrl ? remote.inboxUrl : receipt.url;
    const linkLabel = remote?.sent ? (remote.inboxUrl ? 'Открыть журнал флориста' : 'Открыть свою заявку') : 'Открыть карточку флориста';
    openResult.innerHTML = linkLabel + ' ' + arrow;
    app.querySelector('[data-share]').hidden = typeof navigator.share !== 'function';
    manual.hidden = true;
    app.querySelector('.fo-transfer-status').textContent = '';
    form.hidden = true;
    done.hidden = false;
    title.focus({preventScroll:true});
    done.scrollIntoView({block:'start', behavior:'instant'});
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (inFlight) return;
    budgetTouched = dateTouched = true;
    sync();
    if (submit.disabled || !form.reportValidity()) return;
    const data = new FormData(form);
    const order = { bouquet: selection.id, budget: readBudget(), date: date.value, slot: data.get('slot'), destination: data.get('destination') };
    const details = { ...order, flower: selection, slotLabel: slots.find(value => value.id === order.slot).label };
    let receipt;
    let remote;
    inFlight = true;
    submit.disabled = true;
    submit.textContent = 'Формируем заявку…';
    form.setAttribute('aria-busy', 'true');
    form.inert = true;
    fieldMessage('fo-submit-error', '');
    try {
      try { await window.FlowerLive?.ready; } catch { /* Local handoff still works offline. */ }
      receipt = await window.FlowerRelay.submit(order);
      try { remote = await window.FlowerLive?.publish(receipt.order); } catch { /* The transferable card remains available. */ }
      showReceipt(receipt, remote, details);
    } catch {
      fieldMessage('fo-submit-error', 'Не удалось сформировать заявку. Проверьте дату и попробуйте ещё раз.');
    } finally {
      inFlight = false;
      form.removeAttribute('aria-busy');
      form.inert = false;
      submit.innerHTML = 'Передать демо-заявку ' + arrow;
      sync();
    }
  });

  app.querySelector('[data-copy]').addEventListener('click', async () => {
    if (!lastResult) return;
    try {
      await window.FlowerRelay.copy(lastResult.url);
      app.querySelector('.fo-transfer-status').textContent = 'Ссылка на карточку скопирована.';
    } catch { offerManualLink(); }
  });
  app.querySelector('[data-share]').addEventListener('click', async () => {
    if (!lastResult) return;
    try { await window.FlowerRelay.share(lastResult.url); }
    catch (error) { if (error?.name !== 'AbortError') offerManualLink(); }
  });
  app.querySelector('.fo-reset').addEventListener('click', () => {
    done.hidden = true;
    form.hidden = false;
    selection = flowers[0];
    budget.value = 7000;
    date.value = tomorrowInVologda();
    form.elements.destination.value = 'home';
    chips.forEach((chip, index) => { chip.checked = index === 0; });
    dateTouched = budgetTouched = false;
    sync();
    budget.focus({preventScroll:true});
    app.scrollIntoView({block:'start',behavior:'instant'});
  });
})();
