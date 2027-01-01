{
/* Adresa, na kterou se poptávka odešle (metodou POST, multipart/form-data).
   Dokud je prázdná, formulář nic neodesílá a řekne to. */
const ENDPOINT = '';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- plynulé rolování ---------- */
const lenis = !calm && window.Lenis ? new Lenis({ lerp: .09 }) : null;
const goTo = el => {
  if (lenis) lenis.scrollTo(el, { offset: el.id === 'uvod' ? 0 : -60, duration: 1.5 });
  else el.scrollIntoView();
};

/* ---------- hlavička a menu ---------- */
const header = $('#hlavicka'), menuBtn = $('#menu-btn');
const setMenu = open => {
  header.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', open);
  if (lenis) open ? lenis.stop() : lenis.start();
  document.body.style.overflow = open ? 'hidden' : '';
};
menuBtn.onclick = () => setMenu(!header.classList.contains('open'));
addEventListener('keydown', e => {
  if (e.key === 'Escape' && header.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
});
matchMedia('(min-width:1121px)').addEventListener('change', () => setMenu(false));

$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const el = $(a.getAttribute('href'));
  if (!el || a.classList.contains('skip')) return;
  e.preventDefault();
  setMenu(false);
  goTo(el);
}));

/* ---------- vše, co se hýbe s rolováním ---------- */
const pars = $$('.par'), steps = $('#steps'), hero = $('.hero');
let last = 0;
const frame = () => {
  const y = scrollY, vh = innerHeight;
  header.classList.toggle('solid', y > hero.offsetHeight - 90);
  if (Math.abs(y - last) > 6) {
    header.classList.toggle('away', y > last && y > vh * .5);
    last = y;
  }
  if (calm) return;
  for (const p of pars) {
    const b = p.getBoundingClientRect();
    if (b.bottom < 0 || b.top > vh) continue;
    const t = (vh - b.top) / (vh + b.height);
    p.firstElementChild.style.transform = `translate3d(0,${-t * b.height * .18}px,0)`;
  }
  const s = steps.getBoundingClientRect();
  steps.style.setProperty('--p', Math.min(1, Math.max(0, (vh * .72 - s.top) / s.height)));
};
if (lenis) {
  const tick = t => { lenis.raf(t); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
addEventListener('scroll', frame, { passive: true });
addEventListener('resize', frame);
frame();

const seen = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
}), { rootMargin: '0px 0px -8% 0px' });
$$('.r').forEach(el => seen.observe(el));

/* ---------- galerie produktů ---------- */
$$('.product').forEach(sec => {
  const reel = sec.querySelector('.reel'), prev = sec.querySelector('.prev'), next = sec.querySelector('.next');
  const move = d => {
    const x = reel.scrollLeft, stops = [...reel.children].map(f => f.offsetLeft);
    const to = d > 0 ? stops.find(s => s > x + 8) : stops.reverse().find(s => s < x - 8);
    if (to !== undefined) reel.scrollTo({ left: to, behavior: calm ? 'auto' : 'smooth' });
  };
  const ends = () => {
    prev.disabled = reel.scrollLeft < 8;
    next.disabled = reel.scrollLeft > reel.scrollWidth - reel.clientWidth - 8;
  };
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  reel.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); }
  });
  reel.addEventListener('scroll', ends, { passive: true });
  new ResizeObserver(ends).observe(reel);
});

/* tlačítko u produktu ho rovnou zaškrtne v poptávce */
$$('[data-zajem]').forEach(a => a.addEventListener('click', () => {
  const box = $(`[name=zajem][value="${a.dataset.zajem}"]`);
  if (!box.checked) box.click();
}));

/* ---------- poptávkový formulář ---------- */
const form = $('#form'), status = $('#status'), send = $('#odeslat'), files = $('#prilohy');
const fileText = () => {
  const n = files.files.length;
  $('#prilohy-txt').textContent = !n ? 'Vybrat soubory' : n === 1 ? files.files[0].name : `Vybrané soubory: ${n}`;
};
files.onchange = fileText;
const fail = (el, msg) => {
  const p = el.closest('.f').querySelector('.err');
  p.id = el.id + '-err';
  p.textContent = msg;
  el.setAttribute('aria-invalid', !!msg);
  el.setAttribute('aria-describedby', p.id);
  return !msg;
};
const rules = {
  jmeno: v => v ? '' : 'Doplňte prosím jméno.',
  email: v => /^\S+@\S+\.\S+$/.test(v) ? '' : v ? 'E-mail nevypadá správně. Zkontrolujte ho prosím.' : 'Doplňte e-mail, ať vám můžeme odpovědět.',
};
const check = id => fail($('#' + id), rules[id]($('#' + id).value.trim()));
const kinds = () => {
  const ok = !!form.querySelector('[name=zajem]:checked');
  $('#kinds-err').textContent = ok ? '' : 'Vyberte aspoň jednu možnost.';
  return ok;
};
form.addEventListener('input', e => {
  if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.id);
  if (e.target.name === 'zajem' && $('#kinds-err').textContent) kinds();
});
form.addEventListener('submit', async e => {
  e.preventDefault();
  status.textContent = '';
  const bad = [kinds() ? null : $('#k-kuchyne'), ...Object.keys(rules).map(id => check(id) ? null : $('#' + id))].find(Boolean);
  if (bad) return bad.focus();
  if (!ENDPOINT) {
    status.textContent = 'Formulář je vyplněný správně. Tohle je ale zatím návrh webu, takže se nic neodeslalo.';
    return status.focus();
  }
  send.disabled = true;
  send.textContent = 'Odesílám…';
  try {
    const r = await fetch(ENDPOINT, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(r.status);
    form.reset();
    fileText();
    status.textContent = 'Děkujeme, poptávka dorazila. Ozveme se vám na uvedený e-mail.';
  } catch {
    status.textContent = 'Poptávku se nepodařilo odeslat. Zkuste to prosím znovu, nebo nám zavolejte.';
  }
  send.disabled = false;
  send.textContent = 'Odeslat poptávku';
  status.focus();
});
}
