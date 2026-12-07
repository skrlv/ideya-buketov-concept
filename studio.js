(() => {
  'use strict';
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cover = document.querySelector('.cover');
  const coverPhoto = cover.querySelector('.cover-photo img');
  const paperBack = cover.querySelector('.paper-back');
  const paperFront = cover.querySelector('.paper-front');
  const atlasPhoto = document.querySelector('#atlas-photo');
  const basePhoto = document.querySelector('#base-photo');
  const print = document.querySelector('.atlas-print');
  const buttons = [...document.querySelectorAll('[data-plate]')];
  const catalog = {
    rosa: ['Розы и ранункулюсы', '2 900', 'Садовые розы и ранункулюсы пудрового оттенка'],
    vinyl: ['Винные георгины', '4 500', 'Бархатные лепестки тёмных георгинов'],
    luna: ['Каллы и антуриум', '6 900', 'Белые каллы и зелёный антуриум на шалфейном фоне']
  };
  let selected = 'rosa';
  let request = 0;
  let activeAnimations = [];
  const stopPrinting = () => {
    activeAnimations.forEach(animation => animation.cancel());
    activeAnimations = [];
    print.replaceChildren();
  };
  async function changePlate(id) {
    if (!catalog[id]) return;
    const ticket = ++request;
    const next = new Image();
    next.src = './assets/' + id + '.webp';
    try {await next.decode()} catch {return}
    if (ticket !== request || selected === id) return;
    selected = id;
    stopPrinting();
    const previous = basePhoto.currentSrc || basePhoto.src;
    basePhoto.src = next.src;
    basePhoto.alt = catalog[id][2];
    document.querySelector('#atlas-caption').textContent = catalog[id][0];
    document.querySelector('#atlas-price').textContent = catalog[id][1] + ' ₽ в демо';
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.plate === id)));
    if (motion.matches) return;
    // Each panel carries the same complete frame, aligned behind its paper cut.
    for (let i = 0; i < 4; i++) {
      const panel = document.createElement('div');
      panel.className = 'atlas-slice';
      const image = document.createElement('img');
      image.alt = '';
      image.src = previous;
      panel.append(image);
      print.append(panel);
      const left = i * 25, right = left + 25;
      const tiltedLeft = i === 0 ? 0 : left - 5;
      const tiltedRight = i === 3 ? 100 : right - 5;
      const open = 'polygon(' + left + '% 0,' + right + '% 0,' + tiltedRight + '% 100%,' + tiltedLeft + '% 100%)';
      const folded = 'polygon(' + right + '% 0,' + right + '% 0,' + tiltedRight + '% 100%,' + tiltedRight + '% 100%)';
      const animation = panel.animate([{clipPath:open},{clipPath:folded}],{duration:420,delay:i*42,easing:'cubic-bezier(.22,.78,.2,1)',fill:'both'});
      activeAnimations.push(animation);
      animation.onfinish = () => panel.remove();
    }
  }
  buttons.forEach(button => button.addEventListener('click', () => changePlate(button.dataset.plate)));
  const incomingShop = location.hash.startsWith('#shop=');
  if (incomingShop) document.querySelectorAll('[data-desk]').forEach(link => {link.hidden = true});
  function moveTo(id) {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({behavior:motion.matches?'instant':'smooth',block:'start'});
    if (!incomingShop) history.replaceState(null,'','#' + id);
  }
  // In-page navigation must not erase a florist's invitation in the URL fragment.
  document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click', event => {
    const id = link.getAttribute('href').slice(1);
    if (id && document.getElementById(id)) {
      event.preventDefault();
      moveTo(id);
      if(link.classList.contains('skip')) document.querySelector('#order input')?.focus({preventScroll:true});
    }
  }));
  document.querySelector('#choose-atlas').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('flower:pick',{detail:{id:selected}}));
    moveTo('order');
  });
  let pending = false;
  const clamp = value => Math.min(1,Math.max(0,value));
  function drawFold() {
    pending = false;
    const h = cover.getBoundingClientRect();
    const a = atlasPhoto.getBoundingClientRect();
    const p = motion.matches ? 0 : clamp(-h.top / (h.height * .74));
    if (h.bottom >= -10 || motion.matches) {
      coverPhoto.style.setProperty('--photo-zoom', String(1.025 + p * .05));
      coverPhoto.style.setProperty('--photo-y', Math.round(p * 17) + 'px');
      paperBack.setAttribute('d','M0 ' + (88-p*95) + ' 1200 ' + (34-p*67) + 'V100H0Z');
      paperFront.setAttribute('d','M0 ' + (72-p*105) + ' 1200 ' + (98-p*44) + 'V100H0Z');
    }
    if (a.top <= innerHeight && a.bottom >= 0) {
      const progress = motion.matches ? .45 : clamp((innerHeight-a.top)/(innerHeight+a.height));
      atlasPhoto.style.setProperty('--atlas-pos',Math.round(29+progress*27)+'%');
    }
  }
  function schedule() {if (!pending) {pending=true;requestAnimationFrame(drawFold)}}
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);
  motion.addEventListener('change',()=>{if(motion.matches)stopPrinting();schedule()});
  schedule();
})();
