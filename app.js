(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const norm = s => (s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  const books = window.__BOOKS__ || [];

  const toast = msg => {
    const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg, role: 'status' });
    document.body.append(t);
    setTimeout(() => t.remove(), 1800);
  };
  const copy = async (text, msg = 'Copied') => {
    try { await navigator.clipboard.writeText(text); toast(msg); } catch { prompt('Copy:', text); }
  };

  // reveal on scroll
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
  $$('.reveal').forEach(el => io ? io.observe(el) : el.classList.add('is-in'));

  // spotlight carousel
  const spot = $('[data-spotlight]');
  if (spot) {
    const slides = $$('[data-slide]', spot), dots = $$('[data-dot]', spot);
    let i = 0, timer;
    const go = n => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => {
        s.classList.toggle('is-active', k === i);
        s.setAttribute('aria-hidden', k !== i);
        $$('a', s).forEach(a => a.tabIndex = k === i ? 0 : -1);
      });
      dots.forEach((d, k) => d.setAttribute('aria-selected', k === i));
      spot.style.setProperty('--c', slides[i].dataset.c);
      spot.style.setProperty('--a', slides[i].dataset.a);
    };
    const play = () => { clearInterval(timer); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => go(i + 1), 6500); };
    $('[data-next]', spot).addEventListener('click', () => { go(i + 1); play(); });
    $('[data-prev]', spot).addEventListener('click', () => { go(i - 1); play(); });
    dots.forEach((d, k) => d.addEventListener('click', () => { go(k); play(); }));
    spot.addEventListener('mouseenter', () => clearInterval(timer));
    spot.addEventListener('mouseleave', play);
    let x0 = null;
    spot.addEventListener('touchstart', e => (x0 = e.touches[0].clientX), { passive: true });
    spot.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { go(i + (dx < 0 ? 1 : -1)); play(); } x0 = null; });
    play();
  }

  // shelf arrows
  const shelf = $('[data-shelf]');
  if (shelf) {
    const step = () => shelf.clientWidth * 0.8;
    $('[data-shelf-next]').addEventListener('click', () => shelf.scrollBy({ left: step(), behavior: 'smooth' }));
    $('[data-shelf-prev]').addEventListener('click', () => shelf.scrollBy({ left: -step(), behavior: 'smooth' }));
  }

  // grid / list view
  $$('[data-view]').forEach(b => b.addEventListener('click', () => {
    $$('[data-view]').forEach(o => { o.classList.toggle('is-on', o === b); o.setAttribute('aria-pressed', o === b); });
    $('[data-grid]').classList.toggle('is-list', b.dataset.view === 'list');
  }));

  // mobile menu
  const menuBtn = $('[data-menu]');
  menuBtn?.addEventListener('click', () => {
    const nav = $('.nav');
    const open = nav.classList.toggle('is-open');
    menuBtn.setAttribute('aria-expanded', open);
  });

  // copy buttons
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.copy, b.dataset.copy.startsWith('http') ? 'Link copied' : 'ISBN copied')));

  // citation tabs
  const cite = $('[data-cite]');
  if (cite) {
    $$('[data-tab]', cite).forEach(tab => tab.addEventListener('click', () => {
      $$('[data-tab]', cite).forEach(t => t.setAttribute('aria-selected', t === tab));
      $$('[data-pane]', cite).forEach(p => (p.hidden = p.dataset.pane !== tab.dataset.tab));
    }));
    $('[data-copy-cite]', cite).addEventListener('click', () => copy($('[data-pane]:not([hidden])', cite).textContent, 'Citation copied'));
  }

  // catalogue filtering (home)
  const grid = $('[data-grid]');
  if (grid) {
    const q = $('[data-filter-q]'), lang = $('[data-filter-lang]'), sort = $('[data-sort]');
    const count = $('[data-count]'), empty = $('[data-empty]');
    let subject = '', limit = 20;
    const PAGE = 20, MORE = 40;
    const moreBtn = $('[data-more]');
    const e = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const full = b => (b.s ? `${b.t}: ${b.s}` : b.t);
    const hi = b => b.l === 'Hindi';
    // same markup as card() in build.mjs
    const cardHtml = b => `<article class="card" style="--c:${b.col};--a:${b.acc}" data-book>
  <a href="${b.u}" class="card-link" aria-label="${e(full(b))}">
    <div class="card-cover"><img class="cover" src="${b.c}" srcset="${b.c} 320w, ${b.cl} 640w" sizes="(max-width:600px) 45vw, 220px" alt="Cover of ${e(full(b))} by ${e(b.a)}" width="320" height="${b.h}" loading="lazy" decoding="async"><span class="badge">${hi(b) ? 'हिन्दी' : (b.y >= 2025 ? 'New ' : '') + b.y}</span><span class="card-peek">View book →</span></div>
    <div class="card-body">
      <h3 class="card-title${hi(b) ? ' deva' : ''}"${hi(b) ? ' lang="hi"' : ''}>${e(b.t)}</h3>
      ${b.s ? `<p class="card-sub">${e(b.s)}</p>` : ''}
      <p class="card-author">${e(b.a)}</p>
      <p class="card-meta"><span>ISBN ${e(b.i)}</span></p>
      <p class="chips">${b.sub.map(x => `<span class="chip">${e(x)}</span>`).join('')}</p>
    </div>
  </a>
</article>`;
    moreBtn.addEventListener('click', () => { limit += MORE; apply(false); });
    const apply = (push = true, reset = false) => {
      if (reset) limit = PAGE;
      const terms = norm(q.value).replace(/-/g, '').split(/\s+/).filter(Boolean);
      const res = books.filter(b => {
        const hay = norm(`${b.t} ${b.s} ${b.a} ${b.ad} ${b.sub.join(' ')} ${b.f} ${b.l}`).replace(/-/g, '') + ' ' + b.d;
        return terms.every(t => hay.includes(t)) && (!subject || b.sub.includes(subject)) && (!lang.value || b.l === lang.value);
      });
      const key = { title: b => norm(full(b)), 'title-desc': b => norm(full(b)), author: b => norm(b.a) }[sort.value];
      if (sort.value === 'featured') res.sort((a, b) => a.o - b.o);
      else res.sort((a, b) => key(a).localeCompare(key(b)) * (sort.value === 'title-desc' ? -1 : 1));
      const filtered = terms.length || subject || lang.value;
      count.textContent = filtered && res.length ? `${res.length} matching book${res.length === 1 ? '' : 's'}` : '';
      empty.hidden = res.length > 0;
      grid.innerHTML = res.slice(0, limit).map(cardHtml).join('');
      moreBtn.hidden = res.length <= limit;
      if (push) {
        const p = new URLSearchParams();
        if (q.value) p.set('q', q.value);
        if (subject) p.set('subject', subject);
        if (lang.value) p.set('lang', lang.value);
        if (sort.value !== 'featured') p.set('sort', sort.value);
        history.replaceState(null, '', (p.toString() ? '?' + p : location.pathname) + '#catalogue');
      }
    };
    const setSubject = s => {
      subject = s;
      $$('[data-filter-subject]').forEach(b => b.classList.toggle('is-on', b.dataset.filterSubject === s));
    };
    q.addEventListener('input', () => apply(true, true));
    lang.addEventListener('change', () => apply(true, true));
    sort.addEventListener('change', () => apply(true, true));
    $$('[data-filter-subject]').forEach(b => b.addEventListener('click', () => { setSubject(b.dataset.filterSubject); apply(true, true); }));
    $('[data-reset]').addEventListener('click', () => { q.value = ''; lang.value = ''; sort.value = 'featured'; setSubject(''); apply(true, true); });

    // hero search → filter catalogue
    $('[data-hero-search]')?.addEventListener('submit', e => {
      e.preventDefault();
      q.value = e.target.q.value;
      apply();
      $('#catalogue').scrollIntoView();
    });

    // restore from URL
    const p = new URLSearchParams(location.search);
    if (p.has('q')) { q.value = p.get('q'); const hq = $('#hero-q'); if (hq) hq.value = p.get('q'); }
    if (p.has('subject')) setSubject(p.get('subject'));
    if (p.has('lang')) lang.value = p.get('lang');
    if (p.has('sort')) sort.value = p.get('sort');
    apply(false);
    if ([...p.keys()].length && !location.hash) $('#catalogue').scrollIntoView();
  }

  // quick search overlay (/ key)
  const overlay = $('[data-search-overlay]');
  const input = $('[data-quick-input]');
  const list = $('[data-quick-results]');
  let active = 0;
  const hl = (text, terms) => {
    let out = text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    terms.forEach(t => { if (t.length > 1) out = out.replace(new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'), '<mark>$1</mark>'); });
    return out;
  };
  const render = () => {
    const raw = input.value.trim();
    const terms = norm(raw).replace(/-/g, '').split(/\s+/).filter(Boolean);
    const res = books.filter(b => {
      const hay = norm(`${b.t} ${b.s} ${b.a} ${b.ad} ${b.sub.join(' ')} ${b.f} ${b.l}`).replace(/-/g, '') + ' ' + b.d;
      return terms.every(t => hay.includes(t));
    }).slice(0, 8);
    active = 0;
    list.innerHTML = res.length
      ? res.map((b, i) => `<li><a href="${b.u}" class="${i === 0 ? 'is-active' : ''}"><img src="${b.c}" alt=""><span><b>${hl(b.t, terms)}</b><small>${hl(b.a, terms)} · ISBN ${b.i}</small></span></a></li>`).join('')
      : `<li class="none">No books found for “${raw.replace(/</g, '&lt;')}”</li>`;
  };
  const openSearch = () => { overlay.hidden = false; input.value = ''; render(); input.focus(); document.body.style.overflow = 'hidden'; };
  const closeSearch = () => { overlay.hidden = true; document.body.style.overflow = ''; };
  $$('[data-open-search]').forEach(b => b.addEventListener('click', openSearch));
  $('[data-close-search]').addEventListener('click', closeSearch);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeSearch(); });
  input.addEventListener('input', render);
  input.addEventListener('keydown', e => {
    const links = $$('a', list);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!links.length) return;
      links[active].classList.remove('is-active');
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links[active].classList.add('is-active');
      links[active].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && links[active]) {
      location.href = links[active].href;
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !overlay.hidden) closeSearch();
    if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && overlay.hidden && !/input|textarea|select/i.test(document.activeElement.tagName)) {
      e.preventDefault();
      openSearch();
    }
  });

  // enquiry forms → delivered to the inbox via FormSubmit (falls back to the visitor's email app)
  $$('[data-mail-form]').forEach(form => {
    const params = new URLSearchParams(location.search);
    const isbn = params.get('isbn');
    if (isbn) {
      const opt = $$('option', form).find(o => o.value.replace(/-/g, '').includes(isbn));
      if (opt) opt.selected = true;
      const book = books.find(b => b.d === isbn);
      if (book && form.book) {
        form.book.value = `${book.t} (ISBN ${book.i})`;
        if (form.enquiry) form.enquiry.value = 'Book request';
        form.message.value = `I would like to request "${book.t}${book.s ? ': ' + book.s : ''}" by ${book.a} (ISBN ${book.i}).\nPreferred format: PDF / EPUB\nFor: personal use / library / course`;
      }
    }
    const note = $('[data-form-note]', form), btn = $('[data-submit]', form);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (form._honey && form._honey.value) return;
      const fd = new FormData(form);
      fd.delete('_honey');
      const data = Object.fromEntries([...fd.entries()].filter(([, v]) => v));
      const who = `${fd.get('name')}${fd.get('institution') ? ' (' + fd.get('institution') + ')' : ''}`;
      const kind = fd.get('enquiry') || form.dataset.kind;
      const payload = { ...data, enquiry: kind, page: location.href, _subject: `Grovix Ebooks: ${kind} from ${who}`, _replyto: fd.get('email'), _template: 'table', _captcha: 'false' };
      btn.disabled = true; btn.textContent = 'Sending…';
      try {
        const r = await fetch(`https://formsubmit.co/ajax/${form.dataset.to}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || String(j.success) === 'false') throw new Error(j.message || 'failed');
        form.reset();
        btn.textContent = 'Sent ✓';
        note.textContent = `Thank you, we have received your enquiry and will reply to ${data.email}.`;
        note.classList.add('ok');
      } catch {
        btn.disabled = false; btn.textContent = 'Send enquiry';
        const lines = Object.entries(data).map(([k, v]) => `${k[0].toUpperCase() + k.slice(1)}: ${v}`);
        note.innerHTML = `Couldn't send from the page. <a href="mailto:${form.dataset.to}?subject=${encodeURIComponent(payload._subject)}&body=${encodeURIComponent(lines.join('\n'))}">Send it by email instead</a>.`;
      }
    });
  });
})();
