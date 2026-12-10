// Логіка макета: меню, кошик, тест, ескіз торта, бронювання. Нічого нікуди не надсилається.
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CATS = window.MENU_CATEGORIES, ITEMS = window.MENU_ITEMS;
const byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
const rub = n => n.toLocaleString('uk-UA') + ' грн';
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const say = t => { $('#live').textContent = ''; setTimeout(() => $('#live').textContent = t, 30); };

/* ---------- час у Києві ---------- */
const OPEN = 9, CLOSE = 21;
const KYIV_FMT = (() => { for (const timeZone of ['Europe/Kyiv', 'Europe/Kiev']) try { return new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }); } catch {} return null; })();
const kyiv = () => { // київський час; читати через getUTC*
  if (!KYIV_FMT) return new Date(Date.now() + 2 * 36e5);
  const p = Object.fromEntries(KYIV_FMT.formatToParts(new Date()).map(x => [x.type, x.value]));
  return new Date(Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second));
};
const iso = d => d.toISOString().slice(0, 10);
const hm = m => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
const nowMin = () => { const d = kyiv(); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const showStatus = () => {
  const m = nowMin(), open = m >= OPEN * 60 && m < CLOSE * 60, el = $('#status');
  el.textContent = open ? 'Відчинено до 21:00' : 'Відчинимося о 9:00';
  el.classList.toggle('open', open);
};
showStatus(); setInterval(showStatus, 60000);

/* ---------- кошик ---------- */
const KEY = 'lm-cart';
let cart = {};
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const id in saved) if (byId[id] && saved[id] > 0) cart[id] = Math.min(99, Math.floor(saved[id]));
} catch { cart = {}; }
const total = () => Object.entries(cart).reduce((s, [id, n]) => s + byId[id].price * n, 0);
const pieces = () => Object.values(cart).reduce((a, b) => a + b, 0);

const control = id => cart[id]
  ? `<div class="stepper" role="group" aria-label="${esc(byId[id].name)}, кількість"><button type="button" data-dec="${id}" aria-label="Прибрати одну">−</button><output>${cart[id]}</output><button type="button" data-inc="${id}" aria-label="Додати ще">+</button></div>`
  : `<button class="plus" type="button" data-inc="${id}" aria-label="Додати в кошик: ${esc(byId[id].name)}, ${byId[id].size}">+</button>`;
const slot = id => `<span data-slot="${id}">${control(id)}</span>`;

const renderCart = () => {
  const ids = Object.keys(cart);
  $('#order').hidden = !ids.length;
  $('#cartbody').innerHTML = ids.length ? ids.map(id => {
    const i = byId[id];
    return `<div class="ci">${i.photo ? `<img src="img/menu/${id}.webp" alt="">` : '<span class="ph"><img src="img/cut/cup.webp" alt=""></span>'}
      <div><b>${esc(i.name)}</b><small>${i.size}, ${rub(i.price * cart[id])}</small></div><span data-slot="${id}">${control(id)}</span></div>`;
  }).join('') : '<div class="cart-empty"><img src="img/cut/cheesecake-pistachio.webp" alt=""><p>Тут поки порожньо.<br>Почніть з чизкейку.</p><button class="btn" type="button" data-close data-go="menu">Відкрити меню</button></div>';
  $('#total').textContent = rub(total());
};

const refresh = (id, from) => {
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch {}
  const inCart = from && from.closest('#cart'), wasDec = from && 'dec' in from.dataset;
  const holder = from && from.closest('[data-slot]');
  $$('[data-slot]').forEach(s => { if (!id || s.dataset.slot === id) s.innerHTML = control(s.dataset.slot); });
  renderCart();
  $$('[data-count]').forEach(c => {
    const n = pieces(); c.hidden = !n; c.textContent = n;
    c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
  });
  // повернути фокус на ту саму кнопку після перемальовування
  if (from) {
    const root = inCart ? $('#cartbody').querySelector(`[data-slot="${id}"]`) : holder;
    const next = root && (wasDec && root.querySelector('[data-dec]') || root.querySelector('[data-inc]'));
    (next || (inCart && $('#cart .x')))?.focus({ preventScroll: true });
  }
};

document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return;
  const d = b.dataset;
  if (d.inc) {
    cart[d.inc] = Math.min(99, (cart[d.inc] || 0) + 1);
    refresh(d.inc, b); say(`${byId[d.inc].name}: у кошику ${cart[d.inc]}`);
  } else if (d.dec) {
    if (--cart[d.dec] < 1) delete cart[d.dec];
    refresh(d.dec, b); say(`${byId[d.dec].name}: ${cart[d.dec] ? 'у кошику ' + cart[d.dec] : 'прибрано з кошика'}`);
  }
  if ('openCart' in d) { fillWhen(); renderCart(); $('#cart').showModal(); }
  if ('close' in d) b.closest('dialog').close();
  if (d.go) document.getElementById(d.go).scrollIntoView();
});
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

/* ---------- з чого почати ---------- */
const PICKS = [['cheesecake-pistachio', 'cheesecake-pistachio'], ['raf-halva', 'cup'], ['tart-mango', 'tart-mango'], ['latte-cheese', 'latte-cheese']];
$('#picks').innerHTML = PICKS.map(([id, img]) => {
  const i = byId[id];
  return `<article class="pick"><img src="img/cut/${img}.webp" alt=""><h3>${esc(i.name)}</h3><p>${esc(i.desc ? i.desc + ', ' : '')}${i.size}</p><div class="buy"><span class="price">${rub(i.price)}</span>${slot(id)}</div></article>`;
}).join('');

/* ---------- меню ---------- */
let cat = CATS[0].id;
const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[’ʼ`]/g, "'");
const renderMenu = () => {
  const q = norm($('#search').value.trim());
  const list = q ? ITEMS.filter(i => norm(i.name + ' ' + (i.desc || '') + ' ' + CATS.find(c => c.id === i.cat).name).includes(q)) : ITEMS.filter(i => i.cat === cat);
  $$('#tabs button').forEach(b => b.setAttribute('aria-pressed', !q && b.dataset.cat === cat));
  const withPhoto = list.filter(i => i.photo), plain = list.filter(i => !i.photo);
  const sub = i => `<small>${i.desc ? esc(i.desc) + ', ' : ''}${i.size}</small>`;
  $('#dishes').innerHTML = list.length
    ? (withPhoto.length ? `<div class="grid">${withPhoto.map(i => `<article class="dish"><img src="img/menu/${i.id}.webp" width="440" height="440" alt="" loading="lazy"><h3>${esc(i.name)}</h3>${sub(i)}<div class="buy"><span class="price">${rub(i.price)}</span>${slot(i.id)}</div></article>`).join('')}</div>` : '')
      + (plain.length ? `<div class="lines">${plain.map(i => `<div class="line"><div>${esc(i.name)}${sub(i)}</div><span class="price">${rub(i.price)}</span>${slot(i.id)}</div>`).join('')}</div>` : '')
    : '<p class="empty">Такого в меню немає. Спробуйте «чизкейк», «сирники» або «раф».</p>';
  $('#found').textContent = q ? `Знайдено: ${list.length}` : '';
};
$('#tabs').innerHTML = CATS.map(c => `<button type="button" data-cat="${c.id}">${esc(c.name)}</button>`).join('');
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  cat = b.dataset.cat; $('#search').value = ''; renderMenu();
  const t = $('#tabs'); t.scrollTo({ left: b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  const top = $('.menu-head').getBoundingClientRect().bottom;
  if (top < 0) $('#menu').scrollIntoView();
});
$('#search').addEventListener('input', renderMenu);
renderMenu();

/* ---------- тест ---------- */
const QUIZ = [
  ['Який смак вам ближчий?', [['strong', 'Міцний, щоб прокинутися'], ['milk', "М'який, з молоком"], ['none', 'Сьогодні без кави']]],
  ['А який настрій?', [['classic', 'Хочу перевірену класику'], ['sweet', 'Хочу солоденького'], ['new', 'Здивуйте мене']]],
  ['Що візьмемо до напою?', [['cheesecake', 'Чизкейк'], ['cookie', 'Печиво'], ['breakfast', 'Сніданок']]],
];
const DRINK = { strong: { classic: 'americano', sweet: 'flatwhite', new: 'latte-peach' }, milk: { classic: 'cappuccino', sweet: 'latte-caramel', new: 'raf-tatar' }, none: { classic: 'tea-tatar', sweet: 'hot-choco', new: 'matcha' } };
const FOOD = { cheesecake: { classic: 'cheesecake-newyork', sweet: 'cheesecake-caramel', new: 'cheesecake-mango' }, cookie: { classic: 'cookie-oat', sweet: 'cookie-choco', new: 'cookie-lemon' }, breakfast: { classic: 'syrniki-sweet', sweet: 'waffle-choco', new: 'waffle-salmon' } };
let ans = [];
const renderQuiz = focus => {
  const box = $('#quizbox'), n = ans.length;
  if (n < 3) {
    const [q, opts] = QUIZ[n];
    box.innerHTML = `<p class="q" tabindex="-1">${q}</p><div class="answers">${opts.map(([v, t]) => `<button type="button" data-a="${v}">${t}</button>`).join('')}</div><div class="q-nav"><span>Питання ${n + 1} з 3</span>${n ? '<button type="button" class="link" data-back>Назад</button>' : ''}</div>`;
  } else {
    const pair = [DRINK[ans[0]][ans[1]], FOOD[ans[2]][ans[1]]].map(id => byId[id]);
    box.innerHTML = `<p class="q" tabindex="-1">Вам пасуватиме така пара</p><div class="result">${pair.map(i => `<div class="res${i.photo ? '' : ' noimg'}">${i.photo ? `<img src="img/menu/${i.id}.webp" alt="">` : ''}<div><b>${esc(i.name)}</b><small>${i.desc ? esc(i.desc) + ', ' : ''}${i.size}</small></div><span class="price">${rub(i.price)}</span></div>`).join('')}</div>
      <div class="actions"><button type="button" class="btn" data-pair="${pair.map(i => i.id)}">Додати обидва за ${rub(pair[0].price + pair[1].price)}</button><button type="button" class="link" data-again>Пройти ще раз</button></div>`;
  }
  if (focus) $('.q', box).focus({ preventScroll: true });
};
$('#quizbox').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a) { ans.push(b.dataset.a); renderQuiz(true); }
  else if ('back' in b.dataset) { ans.pop(); renderQuiz(true); }
  else if ('again' in b.dataset) { ans = []; renderQuiz(true); }
  else if (b.dataset.pair) {
    b.dataset.pair.split(',').forEach(id => cart[id] = Math.min(99, (cart[id] || 0) + 1));
    refresh(); b.textContent = 'Додано в кошик'; b.disabled = true; say('Напій і десерт додано в кошик');
  }
});
renderQuiz();

/* ---------- ескіз торта ---------- */
const TIERS = [[1, 'Один'], [2, 'Два'], [3, 'Три']];
const COLORS = { white: ['Білий', '#fffaf3', '#e3d6c9'], pink: ['Рожевий', '#f3a9ae', '#cf7780'], pistachio: ['Фісташковий', '#c6d296', '#95a563'], sky: ['Блакитний', '#a5d5dc', '#6ba8b3'], choco: ['Шоколадний', '#7a4a35', '#4a281a'] };
const DECOR = { berries: 'Ягоди', flowers: 'Квіти', drip: 'Шоколадні патьоки', none: 'Без прикрас' };
const spec = { tiers: 2, color: 'white', decor: 'berries' };
const radio = (name, v, label, sw) => `<label><input type="radio" name="${name}" value="${v}"${String(spec[name]) === String(v) ? ' checked' : ''}><span>${sw ? `<i style="background:${sw}"></i>` : ''}${label}</span></label>`;
$('#o-tiers').innerHTML = TIERS.map(([v, t]) => radio('tiers', v, t)).join('');
$('#o-color').innerHTML = Object.entries(COLORS).map(([v, c]) => radio('color', v, c[0], c[1])).join('');
$('#o-decor').innerHTML = Object.entries(DECOR).map(([v, t]) => radio('decor', v, t)).join('');

const drawCake = () => {
  const [, light, dark] = COLORS[spec.color], n = spec.tiers, cx = 300, base = 506;
  const W = { 1: [400], 2: [400, 270], 3: [400, 292, 184] }[n], H = { 1: [190], 2: [165, 145], 3: [140, 120, 105] }[n];
  const chip = spec.color === 'choco' ? ['#f9ead8', '#e6cfb4'] : ['#5b2f1f', '#3d1d12'];
  let y = base, body = '', deco = '';
  const ry = w => w * .125;
  const berry = (x, yy, s, r, kind) => `<image href="img/cut/${kind}.webp" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" transform="translate(${x} ${yy}) rotate(${r})"/>`;
  const flower = (x, yy, s, c) => `<g transform="translate(${x} ${yy}) scale(${s})">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="10" ry="15" cy="-13" transform="rotate(${a})" fill="${c}" stroke="rgb(120 60 70/.18)"/>`).join('')}<circle r="6.5" fill="#ebcf3c"/></g>`;
  const leaf = (x, yy, r) => `<path d="M0 0C14-16 34-14 46 0 32 12 12 12 0 0Z" transform="translate(${x} ${yy}) rotate(${r})" fill="#2f7357"/>`;
  W.forEach((w, i) => {
    const h = H[i], r = ry(w), L = cx - w / 2, R = cx + w / 2, top = y - h;
    if (i) body += `<ellipse cx="${cx}" cy="${y + 5}" rx="${w / 2 + 12}" ry="${r + 5}" fill="rgb(60 30 20/.16)"/>`;
    body += `<path d="M${L} ${top}V${y}A${w / 2} ${r} 0 0 0 ${R} ${y}V${top}Z" fill="url(#side)"/><ellipse cx="${cx}" cy="${top}" rx="${w / 2}" ry="${r}" fill="url(#lid)"/>`;
    if (spec.decor === 'drip') {
      const k = Math.round(w / 27), pt = t => [cx - w / 2 * Math.cos(Math.PI * t), top + r * Math.sin(Math.PI * t)];
      let d = `M${L} ${top}`;
      for (let j = 0; j < k; j++) {
        const [x0, y0] = pt(j / k), [x1, y1] = pt((j + 1) / k), len = h * (i ? .16 : .08) + h * (i ? .34 : .17) * Math.abs(Math.sin(j * 2.7 + i * 1.3)), m = (x1 - x0) / 2;
        d += `L${x0} ${y0 + 5}C${x0 + m * .25} ${y0 + 8} ${x0 + m * .1} ${y0 + len} ${x0 + m} ${(y0 + y1) / 2 + len + 4}S${x1 - m * .25} ${y1 + 8} ${x1} ${y1 + 5}`;
      }
      body += `<path d="${d}L${R} ${top}A${w / 2} ${r} 0 0 0 ${L} ${top}Z" fill="${chip[0]}"/><ellipse cx="${cx}" cy="${top}" rx="${w / 2}" ry="${r}" fill="${chip[0]}"/><ellipse cx="${cx - w * .1}" cy="${top - r * .15}" rx="${w * .3}" ry="${r * .45}" fill="#fff" opacity=".1"/>`;
    }
    y = top;
  });
  const tw = W[n - 1], tr = ry(tw), lw = W[0], ltop = base - H[0];
  if (spec.decor === 'berries') {
    const c = tw > 300 ? 9 : tw > 200 ? 7 : 5;
    for (let j = 0; j < c; j++) { const a = Math.PI * (1.08 + j / (c - 1) * .84); deco += berry(cx + tw * .37 * Math.cos(a), y + tr * .72 * Math.sin(a) - 12, 44, j * 47, j % 3 === 1 ? 'blueberry' : 'strawberry'); }
    for (let j = 0; j < c; j++) { const a = Math.PI * (.95 - j / (c - 1) * .9); deco += berry(cx + tw * .37 * Math.cos(a), y + tr * .66 * Math.sin(a) - 12, j % 3 === 1 ? 30 : 50, 20 + j * 61, j % 3 === 1 ? 'blueberry' : 'strawberry'); }
    if (n > 1) for (const [dx, dy, s, r, k] of [[-.44, -6, 54, 30, 'strawberry'], [-.35, 8, 34, 0, 'blueberry'], [-.27, 10, 50, -50, 'strawberry'], [.4, -2, 52, 70, 'strawberry'], [.31, 10, 32, 0, 'blueberry']]) deco += berry(cx + lw * dx, ltop + ry(lw) * .5 + dy, s, r, k);
  }
  if (spec.decor === 'flowers') {
    const P = ['#fff', '#f7b9c1', '#c9b6e4'];
    deco += leaf(cx + 14, y - 8, -28) + leaf(cx - 18, y - 4, 200) + flower(cx - 34, y - 8, 1.25, P[1]) + flower(cx + 34, y - 10, 1.15, P[2]) + flower(cx, y - 22, 1.5, P[0]) + flower(cx + 4, y + 8, .95, P[1]);
    const ex = cx + lw * .42, ey = ltop + 18;
    deco += leaf(ex - 4, ey + 44, 60) + leaf(ex - 34, ey - 8, 190) + flower(ex - 30, ey - 2, 1.1, P[2]) + flower(ex, ey + 10, 1.45, P[0]) + flower(ex - 10, ey + 46, 1.15, P[1]) + flower(ex + 12, ey + 70, .8, P[2]);
  }
  // напис по дузі нижнього ярусу
  const text = $('#caketext').value.trim(), fs = Math.min(60, 660 / Math.max(6, text.length)), ty = base - H[0] * (spec.decor === 'drip' ? .2 : .3);
  const ink = spec.color === 'choco' ? '#fff3e4' : '#5b2f1f', half = lw * .46, sag = ry(lw) * .86;
  $('#cakesvg').innerHTML = `<defs>
    <linearGradient id="side"><stop offset="0" stop-color="${dark}"/><stop offset=".22" stop-color="${light}"/><stop offset=".6" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <linearGradient id="lid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}" stop-opacity=".75"/></linearGradient>
    <linearGradient id="plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d7e2e0"/></linearGradient>
    <path id="arc" d="M${cx - half} ${ty}Q${cx} ${ty + sag * 1.9} ${cx + half} ${ty}"/></defs>
    <ellipse cx="300" cy="548" rx="262" ry="34" fill="rgb(120 40 40/.16)"/>
    <ellipse cx="300" cy="522" rx="262" ry="44" fill="#b9cdca"/><ellipse cx="300" cy="514" rx="262" ry="44" fill="url(#plate)"/>
    <ellipse cx="300" cy="${base + 8}" rx="${lw / 2 + 14}" ry="${ry(lw) + 6}" fill="rgb(60 30 20/.18)"/>${body}${deco}
    <text font-family="Marck,cursive" font-size="${fs}" fill="${ink}" text-anchor="middle"><textPath href="#arc" startOffset="50%">${esc(text)}</textPath></text>`;
  $('#cakesvg').setAttribute('aria-label', `Ескіз торта. Ярусів: ${n}. Крем: ${COLORS[spec.color][0].toLowerCase()}. Прикраса: ${DECOR[spec.decor].toLowerCase()}. Напис: ${text || 'немає'}`);
};
$('#cakeform').addEventListener('change', e => {
  const { name, value } = e.target;
  if (name in spec) { spec[name] = name === 'tiers' ? +value : value; drawCake(); }
});
$('#caketext').addEventListener('input', drawCake);
drawCake();

/* ---------- форми ---------- */
const digits = v => { let d = v.replace(/\D/g, ''); if (/^\s*\+?38/.test(v) || d.startsWith('380')) d = d.slice(2); return d.slice(0, 10); };
$$('input[type=tel]').forEach(i => i.addEventListener('input', e => {
  if (e.inputType && e.inputType.startsWith('delete')) return;
  if (i.selectionStart !== i.value.length) return;
  const d = digits(i.value);
  i.value = d || /[38+]/.test(i.value) ? '+38' + (d ? ' (' + d.slice(0, 3) : '') + (d.length > 3 ? ') ' + d.slice(3, 6) : '') + (d.length > 6 ? '-' + d.slice(6, 8) : '') + (d.length > 8 ? '-' + d.slice(8) : '') : '';
}));
const today = () => iso(kyiv());
const addDays = n => iso(new Date(+kyiv() + n * 864e5));
const human = s => new Date(s + 'T12:00:00').toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
const problem = i => {
  if (i.closest('[hidden]')) return '';
  const v = i.value.trim();
  if (i.type === 'tel') return digits(v).length === 10 ? '' : 'Введіть номер з 10 цифр після +38';
  if (i.type === 'date') return !v ? 'Оберіть дату' : v < i.min ? `Оберіть дату не раніше ${human(i.min)}` : '';
  if (i.type === 'number') return +v >= +i.min && +v <= +i.max ? '' : `Вкажіть число від ${i.min} до ${i.max}`;
  return v ? '' : i.name === 'address' ? 'Напишіть, куди привезти замовлення' : 'Напишіть, як до вас звертатися';
};
const mark = (i, msg) => {
  const f = i.closest('.field'); let e = $('.err', f);
  if (!msg) { e?.remove(); i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); return; }
  if (!e) { e = document.createElement('span'); e.className = 'err'; e.id = 'e' + Math.random().toString(36).slice(2); f.append(e); }
  e.textContent = msg; i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', e.id);
};
const valid = form => {
  let first;
  $$('[required]', form).forEach(i => { const p = problem(i); mark(i, p); if (p && !first) first = i; });
  first?.focus(); return !first;
};
document.addEventListener('input', e => { if (e.target.getAttribute?.('aria-invalid')) mark(e.target, problem(e.target)); });
const done = (title, text) => { $('#done-h').textContent = title; $('#done-p').textContent = text; $('#done').showModal(); };

// бронювання
const bookDate = $('#booking [name=date]');
const fillBook = () => {
  const from = bookDate.value === today() ? Math.max(OPEN * 60, Math.ceil((nowMin() + 30) / 30) * 30) : OPEN * 60, keep = $('#booktime').value;
  let o = ''; for (let m = from; m <= (CLOSE - 1) * 60; m += 30) o += `<option>${hm(m)}</option>`;
  $('#booktime').innerHTML = o; if (keep && o.includes(`>${keep}<`)) $('#booktime').value = keep;
};
const lateToday = nowMin() + 30 > (CLOSE - 1) * 60;
bookDate.min = lateToday ? addDays(1) : today(); bookDate.value = bookDate.min;
bookDate.addEventListener('change', fillBook); fillBook(); if ($('#booktime').querySelector('option')) $('#booktime').selectedIndex = Math.min(4, $('#booktime').options.length - 1);
let guests = 2;
$('#booking').addEventListener('click', e => { const g = e.target.closest('[data-g]'); if (g) { guests = Math.min(20, Math.max(1, guests + +g.dataset.g)); $('#guests').textContent = guests; } });
$('#booking').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target; if (!valid(f)) return;
  done('Столик заброньовано', `${f.elements.name.value.trim()}, чекаємо на вас ${human(bookDate.value)} о ${$('#booktime').value}. Гостей: ${guests}.`);
  f.elements.name.value = f.elements.phone.value = '';
});

// торт
const cakeDate = $('#cakeform [name=date]'); cakeDate.min = addDays(1);
$('#cakeform').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target; if (!valid(f)) return;
  done('Ескіз у кондитера', `Торт на ${human(cakeDate.value)}: ${['один ярус', 'два яруси', 'три яруси'][spec.tiers - 1]}, ${COLORS[spec.color][0].toLowerCase()} крем. Передзвонимо й назвемо вартість.`);
  f.elements.phone.value = '';
});

// замовлення
function fillWhen() {
  const m = nowMin(), open = m >= OPEN * 60 && m < CLOSE * 60 - 30, sel = $('#when'), keep = sel.value;
  const tomorrow = m >= CLOSE * 60 - 30;
  let o = open ? '<option>Якнайшвидше</option>' : '';
  for (let t = open ? Math.ceil((m + 60) / 30) * 30 : OPEN * 60 + 30; t <= CLOSE * 60 - 30; t += 30) o += `<option>${tomorrow ? 'Завтра' : 'Сьогодні'} о ${hm(t)}</option>`;
  sel.innerHTML = o; if (keep && o.includes(`>${keep}<`)) sel.value = keep;
}
$('#order').addEventListener('change', e => {
  if (e.target.name !== 'way') return;
  const p = e.target.value === 'pickup';
  $('#addr').hidden = p; $('#delnote').hidden = p; $('#picknote').hidden = !p;
});
$('#order').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target; if (!valid(f)) return;
  const n = pieces(), when = $('#when').value, p = f.elements.way.value === 'pickup';
  const t = `${n} шт. на ${rub(total())}. ${p ? 'Самовивіз' : 'Доставка'}: ${when[0].toLowerCase() + when.slice(1)}. Передзвонимо, щоб підтвердити.`;
  cart = {}; refresh(); f.reset(); $('#addr').hidden = $('#delnote').hidden = false; $('#picknote').hidden = true;
  $('#cart').close(); done('Замовлення оформлено', t);
});
refresh(); fillWhen();

/* ---------- десерти стежать за курсором ---------- */
const stage = $('#stage');
if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) {
  let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
  const step = () => {
    x += (tx - x) * .08; y += (ty - y) * .08;
    stage.style.setProperty('--mx', x.toFixed(2)); stage.style.setProperty('--my', y.toFixed(2));
    raf = Math.abs(tx - x) + Math.abs(ty - y) > .05 ? requestAnimationFrame(step) : 0;
  };
  $('#home').addEventListener('pointermove', e => {
    tx = (e.clientX / innerWidth - .5) * -16; ty = (e.clientY / innerHeight - .5) * -12;
    if (!raf) raf = requestAnimationFrame(step);
  });
}

/* ---------- жива карта (Google Карти, Київ), якщо сторінка відкрита не у фреймі ---------- */
if (window.self === window.top && navigator.onLine) {
  const load = () => {
    const f = document.createElement('iframe');
    f.title = 'Карта: Солодкий момент, вул. Ярославів Вал, 14, Київ'; f.allowFullscreen = true; f.loading = 'lazy';
    f.referrerPolicy = 'no-referrer-when-downgrade';
    f.src = 'https://maps.google.com/maps?q=' + encodeURIComponent('Київ, вулиця Ярославів Вал, 14') + '&z=16&hl=uk&output=embed';
    $('#map').append(f);
  };
  const seen = new IntersectionObserver(en => { if (en.some(x => x.isIntersecting)) { seen.disconnect(); load(); } }, { rootMargin: '400px' });
  seen.observe($('#map'));
}
}
