/* Behaviour for every page. Events go to window.dataLayer (GTM maps them to GA4 / Meta Pixel):
   click_phone, click_whatsapp, click_email, cta_quiz, lang_switch, catalog_filter, view_item, quiz_start, quiz_step,
   exit_popup_show, generate_lead (form: quiz | not_found | exit_popup | callback, with lead_tier hot | warm | early). */
{
window.dataLayer = window.dataLayer || [];
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const track = (event, p = {}) => dataLayer.push({ event, ...p });
const root = document.body.dataset.root, base = document.body.dataset.base;
const UK = document.documentElement.lang === 'uk';
const T = UK ? {
  thanks: 'Дякуємо! Ми з вами зв\'яжемося.', draft: 'Макет: поки нічого не надсилає', phone: 'Вкажіть, будь ласка, номер телефону.', pick: 'Оберіть, будь ласка, варіант.',
  step: n => `Крок ${n} з 6`, send: 'Дізнатися ціну', next: 'Далі', more: n => `Показати ще ${n}`, menu: 'Меню', close: 'Закрити', exit: t => `${t}: порахувати за вашими розмірами?`
} : {
  thanks: 'Danke! Wir melden uns bei Ihnen.', draft: 'Entwurf: sendet noch nichts', phone: 'Bitte geben Sie eine Telefonnummer an.', pick: 'Bitte wählen Sie eine Option.',
  step: n => `Schritt ${n} von 6`, send: 'Preis anfragen', next: 'Weiter', more: n => `${n} weitere zeigen`, menu: 'Menü', close: 'Schließen', exit: t => `${t}: Preis für Ihr Maß?`
};
const store = (s, k, v) => { try { if (v === undefined) return s.getItem(k); s.setItem(k, v); } catch { return null; } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- attribution: kept for the session, so it survives moving between pages ---------- */
const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];
const query = new URLSearchParams(location.search);
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const attribution = parse(store(sessionStorage, 'attribution'), {});
KEYS.forEach(k => { if (query.get(k)) attribution[k] = query.get(k); });
store(sessionStorage, 'attribution', JSON.stringify(attribution));

document.addEventListener('click', e => {
  const a = e.target.closest('[data-track]');
  if (a) track(a.dataset.track, { place: a.closest('header') ? 'header' : a.closest('footer') ? 'footer' : a.closest('.sticky') ? 'sticky' : a.closest('dialog') ? 'exit_popup' : 'page' });
});

/* ---------- recently viewed ---------- */
const item = document.body.dataset.item;
const seen = () => { const v = parse(store(localStorage, 'recent'), []); return Array.isArray(v) ? v : []; };
const before = seen().filter(x => x !== item);
if (item) { store(localStorage, 'recent', JSON.stringify([item, ...before].slice(0, 9))); track('view_item', { item_id: item }); }
const box = $('[data-recent]');
let products = null;
const loadProducts = () => products ||= fetch(base + 'assets/products.json').then(r => r.json()).then(all => { if (UK) Object.values(all).forEach(p => Object.assign(p, { t: p.tu, n: p.nu, p: p.pu })); return all; }).catch(() => ({}));
if (box && before.length) loadProducts().then(all => {
  const list = before.filter(x => Object.hasOwn(all, x));
  if (!list.length) return;
  $('.rail', box).innerHTML = list.map(x => { const p = all[x]; return `<a class="card" href="${root}${p.u}"><span class="sq"><img src="${base}img/k/${p.i}-s.webp" alt="" loading="lazy"></span><span class="body"><b>${esc(p.t)}</b><span>${esc(p.n)}</span><span class="price">${esc(p.p)}</span></span></a>`; }).join('');
  box.hidden = false;
  arrows(box);
});

/* ---------- leads ---------- */
/* TODO (Sasha): send { ...contact, ...full } to the CRM / Google Sheet / Telegram bot here. Nothing leaves the browser yet.
   The phone number must not go to dataLayer. */
function submitLead(contact, lead) {
  const full = { ...lead, site_lang: UK ? 'uk' : 'de', viewed: seen().join(','), page: location.pathname, ...attribution };
  track('generate_lead', full);
  store(sessionStorage, 'lead_sent', '1');
}
const THANKS = `<p class="done" role="status">${T.thanks} <span class="ph">${T.draft}</span></p>`;
const phoneOk = v => v.replace(/\D/g, '').length >= 7;
$$('form.mini').forEach(f => f.addEventListener('submit', e => {
  e.preventDefault();
  const d = new FormData(f), t = d.get('timing');
  if (!phoneOk(d.get('tel'))) { $('.err', f).textContent = T.phone; return f.elements.tel.focus(); }
  submitLead({ tel: d.get('tel') }, { form: f.dataset.form, model_ref: f.dataset.model, request: d.get('text') || '', timing: t || 'not_set', lead_tier: f.dataset.model && (t === 'soon' || t === 'mid') ? 'warm' : 'early' });
  f.innerHTML = THANKS;
}));

/* ---------- quiz ---------- */
const quiz = $('#quiz');
let quizStarted = false;
if (quiz) {
  const start = Number(quiz.dataset.start);
  let n = start;
  const val = k => new FormData(quiz).get(k) || '';
  const show = focus => {
    $$('.step', quiz).forEach(s => s.classList.toggle('on', Number(s.dataset.step) === n));
    $('#qnum').textContent = T.step(n);
    $('#bar').style.width = `${n / 6 * 100}%`;
    $('#qback').hidden = n === 1;
    $('#qnext').textContent = n === 6 ? T.send : T.next;
    $('#qm').hidden = !val('model_ref') || n < 3;
    $('#qm b').textContent = val('model_ref');
    $('.err', quiz).textContent = '';
    if (focus) $('.step.on input, .step.on select', quiz)?.focus({ preventScroll: true });
  };
  show();
  $('#qback').onclick = () => { n--; show(true); };
  $('#qchange').onclick = () => { n = 2; show(true); };
  quiz.addEventListener('submit', e => {
    e.preventDefault();
    const need = { 1: 'product', 2: 'model_type', 5: 'timing' }[n];
    if (need && !val(need)) return $('.err', quiz).textContent = T.pick;
    if (n === 6 && !phoneOk(val('tel'))) return $('.err', quiz).textContent = T.phone;
    if (!quizStarted) { quizStarted = true; track('quiz_start'); }
    track('quiz_step', { step: n });
    if (n < 6) { n++; return show(true); }
    const photos = quiz.elements.photo.files.length, m = val('model_type');
    /* hot = model or own sketch + size or photo + needed within 3 months (the client closes about 1 in 4 of these) */
    const score = (m === 'catalog' || m === 'sketch') + (parseFloat(val('length').replace(',', '.')) > 0 || photos > 0) + (val('timing') !== 'later');
    submitLead({ name: val('name'), tel: val('tel') }, { form: 'quiz', product: val('product'), model_type: m, model_ref: val('model_ref'), country: val('country'), city: val('city'), length_m: val('length'), size_unknown: !!val('nosize'), photos, timing: val('timing'), channel: val('channel'), language: val('language'), lead_tier: score === 3 ? 'hot' : score === 2 ? 'warm' : 'early' });
    quizStarted = false;
    quiz.innerHTML = THANKS;
  });
}

/* ---------- library filters ---------- */
const lib = $('[data-library]');
if (lib) {
  const cards = $$('.card', lib), more = $('[data-more]'), size = Number(lib.dataset.page) || Infinity;
  const f = {}; let all = false;
  const hit = (c, skip) => Object.entries(f).every(([k, v]) => !v || k === skip || c.dataset[k] === v);
  const render = () => {
    const list = cards.filter(c => hit(c));
    cards.forEach(c => c.hidden = true);
    list.slice(0, all ? Infinity : size).forEach(c => c.hidden = false);
    if (more) { more.hidden = all || list.length <= size; more.textContent = T.more(list.length - size); }
    const empty = $('.empty'); if (empty) empty.hidden = list.length > 0;
    $$('[data-filter]').forEach(g => $$('.chip', g).forEach(b => {
      b.setAttribute('aria-pressed', String((f[g.dataset.filter] || '') === b.dataset.v));
      $('i', b).textContent = cards.filter(c => hit(c, g.dataset.filter) && (!b.dataset.v || c.dataset[g.dataset.filter] === b.dataset.v)).length;
    }));
  };
  $$('[data-filter]').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    f[g.dataset.filter] = b.dataset.v; all = false; render();
    track('catalog_filter', { filter: g.dataset.filter, value: b.dataset.v || 'all' });
  }));
  const s = query.get('stil'); if (cards.some(c => c.dataset.style === s)) f.style = s;
  if (more) more.onclick = () => { all = true; render(); };
  render();
}

/* ---------- sliders ---------- */
function arrows(sec) {
  const r = $('.rail', sec), b = $$('.arr', sec);
  const upd = () => { const fits = r.scrollWidth <= r.clientWidth + 2; b.forEach(x => x.hidden = fits); b[0].disabled = r.scrollLeft < 4; b[1].disabled = r.scrollLeft + r.clientWidth > r.scrollWidth - 4; };
  if (!sec.dataset.on) { sec.dataset.on = 1; b.forEach(x => x.onclick = () => r.scrollBy({ left: x.dataset.dir * r.clientWidth * .75, behavior: 'smooth' })); r.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); }
  upd();
}
$$('section:has(> .rail):not([hidden])').forEach(arrows);

/* ---------- gallery, mobile menu ---------- */
const big = $('#big');
$$('.thumbs button').forEach(b => b.onclick = () => { big.removeAttribute('srcset'); big.src = b.dataset.full; $$('.thumbs button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
const burger = $('.burger'), mob = $('#mob');
burger.onclick = () => { mob.hidden = !mob.hidden; burger.setAttribute('aria-expanded', String(!mob.hidden)); burger.textContent = mob.hidden ? T.menu : T.close; };

/* ---------- exit popup: once per session, after 15 s, never after a lead or while a form is in use ---------- */
const dlg = $('#exit');
const started = Number(store(sessionStorage, 'started')) || Date.now();
store(sessionStorage, 'started', String(started));
async function exit(trigger) {
  if (store(sessionStorage, 'started') === null || dlg.open || Date.now() - started < 15000 || quizStarted) return;
  if (store(sessionStorage, 'exit_shown') || store(sessionStorage, 'lead_sent') || document.activeElement?.matches('input,select,textarea')) return;
  store(sessionStorage, 'exit_shown', '1');
  const last = seen()[0];
  if (last) { const all = await loadProducts(); if (Object.hasOwn(all, last)) { $('#exit-t').textContent = T.exit(all[last].t); $('form', dlg).dataset.model = all[last].t; } }
  dlg.showModal();
  track('exit_popup_show', { trigger });
}
document.addEventListener('mouseout', e => { if (!e.relatedTarget && e.clientY <= 0) exit('mouse'); });
if (matchMedia('(hover:none)').matches) {
  let y = scrollY, at = Date.now(), deep = 0;
  addEventListener('scroll', () => { const now = Date.now(); if (now - at < 120) return; deep = Math.max(deep, y); if ((y - scrollY) / (now - at) > 2.2 && deep > innerHeight * 2) exit('scroll_up'); y = scrollY; at = now; }, { passive: true });
}
$('.x', dlg).onclick = () => dlg.close();
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
}
