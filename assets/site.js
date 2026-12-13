/* Marren demo site: menu, quote cart, configurator, forms. No network calls. */
(function () {
  'use strict';
  var M = window.MARREN || { products: {}, config: {}, fabrics: {} };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var usd = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  if (/[?&]static\b/.test(location.search)) document.documentElement.classList.add('static');

  /* ---------- storage (may be blocked) ---------- */
  var KEY = 'marren-quote-v1';
  var mem = [], stored = true;
  function clean(v) {
    if (!Array.isArray(v)) return [];
    return v.filter(function (l) { return l && M.products[l.id]; }).map(function (l) {
      var q = parseInt(l.qty, 10); l.qty = q >= 1 ? Math.min(999, q) : 1; l.fin = +l.fin >= 0 && M.products[l.id].fin[+l.fin] ? +l.fin : 0; return l;
    });
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
    if (raw === null) { try { raw = sessionStorage.getItem(KEY); } catch (e) { /* ignore */ } }
    if (raw === null) return mem;
    try { return clean(JSON.parse(raw)); } catch (e) { return []; }
  }
  function save(c) {
    mem = c; var s = JSON.stringify(c), ok = false;
    try { localStorage.setItem(KEY, s); ok = true; } catch (e) { /* ignore */ }
    if (!ok) { try { sessionStorage.setItem(KEY, s); ok = true; } catch (e) { /* ignore */ } }
    stored = ok; updateCount();
  }
  function count(c) { return c.reduce(function (a, l) { return a + l.qty; }, 0); }
  function updateCount() {
    var n = count(load());
    $$('[data-q-count]').forEach(function (el) { el.textContent = n; el.hidden = n === 0; });
  }
  function lineInfo(l) {
    var p = M.products[l.id]; if (!p) return null;
    if (l.cfg) return { name: p.n, sku: p.sku, label: l.cfg.label, unit: l.cfg.price, lead: l.cfg.lead, img: l.cfg.img || p.img };
    var f = p.fin[l.fin] || p.fin[0];
    return { name: p.n, sku: p.sku, label: f[0], unit: p.price + f[1], lead: f[2] || p.lead, img: p.img };
  }

  /* ---------- toast ---------- */
  var tt;
  function toast(html) {
    var t = $('[data-toast]'); if (!t) return;
    t.innerHTML = html; t.hidden = false; clearTimeout(tt);
    tt = setTimeout(function () { t.hidden = true; }, 4200);
  }
  function addLine(line) {
    var c = load();
    var key = function (l) { return l.id + '|' + (l.cfg ? l.cfg.label : l.fin); };
    var hit = c.filter(function (l) { return key(l) === key(line); })[0];
    if (hit) hit.qty = Math.min(999, hit.qty + line.qty); else c.push(line);
    save(c);
    var p = M.products[line.id];
    toast('Added ' + line.qty + ' × ' + p.n + '. <a href="quote.html">View quote</a>');
  }

  /* ---------- menu ---------- */
  var burgers = $$('[data-menu]'), burger = burgers[0], mnav = $('#mnav');
  function closeMenu() { if (!burger) return; burgers.forEach(function (x) { x.setAttribute('aria-expanded', 'false'); x.setAttribute('aria-label', 'Open menu'); }); mnav.hidden = true; lockScroll(false); }
  function lockScroll(on) { document.documentElement.style.overflow = document.body.style.overflow = on ? 'hidden' : ''; }
  if (burger && mnav) {
    burgers.forEach(function (bg) { bg.addEventListener('click', function () {
      var open = bg.getAttribute('aria-expanded') === 'true';
      if (open) closeMenu(); else { burgers.forEach(function (x) { x.setAttribute('aria-expanded', 'true'); x.setAttribute('aria-label', 'Close menu'); }); mnav.hidden = false; lockScroll(true); var fa = $('a', mnav); if (fa) fa.focus(); }
    }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !mnav.hidden) { closeMenu(); var vb = burgers.filter(function (x) { return x.offsetParent !== null && !x.closest('[inert]'); })[0]; if (vb) vb.focus(); } });
    document.addEventListener('click', function (e) { if (!mnav.hidden && !mnav.contains(e.target) && !burgers.some(function (x) { return x.contains(e.target); })) closeMenu(); });
        $$('a', mnav).forEach(function (a) { a.addEventListener('click', closeMenu); });
  }

  /* ---------- home: compact nav after the hero ---------- */
  var late = $('[data-late]');
  if (late) {
    var hero = $('.hero');
    var tog = function () { var on = hero.getBoundingClientRect().bottom < 60; late.classList.toggle('show', on); if (on) late.removeAttribute('inert'); else late.setAttribute('inert', ''); };
    late.setAttribute('inert', ''); window.addEventListener('scroll', tog, { passive: true }); tog();
  }

  /* ---------- add to quote buttons ---------- */
  $$('[data-add]').forEach(function (b) {
    b.addEventListener('click', function () { addLine({ id: b.getAttribute('data-add'), fin: 0, qty: 1 }); });
  });
  $$('[data-addform]').forEach(function (f) {
    var id = f.getAttribute('data-addform'), p = M.products[id];
    var radios = $$('input[name=fin]', f), price = $('[data-price="' + id + '"]'), leadEl = $('[data-lead="' + id + '"]');
    var gal = $('[data-gal]'), thumbs = $$('[data-gi]'), frameEls = {};
    function fin() { var r = radios.filter(function (x) { return x.checked; })[0]; return r ? +r.value : 0; }
    function showImg(el) { $$('img', gal).forEach(function (i) { i.classList.toggle('on', i === el); }); thumbs.forEach(function (t) { var on = $$('img', gal)[+t.getAttribute('data-gi')] === el; t.classList.toggle('on', on); t.setAttribute('aria-pressed', on); }); }
    function upd() {
      var q = Math.max(1, parseInt(f.elements.qty.value, 10) || 1);
      var u = p.price + p.fin[fin()][1];
      if (leadEl) leadEl.textContent = 'Lead time ' + (p.fin[fin()][2] || p.lead) + ' weeks from approved quote.';
      if (price) price.innerHTML = usd(u) + ' <span class="dim">per ' + p.unit + (q > 1 ? ', ' + usd(u * q) + ' for ' + q : '') + ', example price</span>';
    }
    thumbs.forEach(function (t) { t.addEventListener('click', function () { showImg($$('img', gal)[+t.getAttribute('data-gi')]); }); });
    radios.forEach(function (r) { r.addEventListener('change', function () {
      upd();
      var fr = r.getAttribute('data-frame'); if (!fr || !gal) return;
      var el = frameEls[fr];
      if (!el) {
        el = document.createElement('img'); el.src = 'assets/img/c-' + fr + '-1600.webp'; el.srcset = 'assets/img/c-' + fr + '-800.webp 800w, assets/img/c-' + fr + '-1600.webp 1600w';
        el.sizes = '(min-width:900px) 55vw, 100vw'; el.width = 1600; el.height = 1200; el.alt = p.n + ', ' + p.fin[fin()][0]; gal.appendChild(el); frameEls[fr] = el;
      }
      requestAnimationFrame(function () { showImg(el); });
    }); });
    f.elements.qty.addEventListener('input', upd);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = parseInt(f.elements.qty.value, 10);
      if (!(q >= 1 && q <= 999)) { f.elements.qty.focus(); toast('Enter a quantity from 1 to 999.'); return; }
      addLine({ id: id, fin: fin(), qty: q });
    });
  });
  $$('[data-addset]').forEach(function (b) {
    b.addEventListener('click', function () {
      var added = 0;
      b.getAttribute('data-addset').split(',').forEach(function (id) { var c = load(); if (!c.some(function (l) { return l.id === id && !l.cfg; })) { c.push({ id: id, fin: 0, qty: 1 }); save(c); added++; } });
      toast(added ? 'Added ' + added + (added === 1 ? ' piece' : ' pieces') + ', one of each. <a href="quote.html">View quote</a>' : 'Those pieces are already in your quote. <a href="quote.html">View quote</a>');
    });
  });

  /* ---------- home: collection preview, mini config ---------- */
  var ci = $('.ci');
  if (ci) {
    var imgs = $$('.ci-prev img', ci), lis = $$('.ci-list li', ci);
    function show(i) { imgs.forEach(function (im, k) { im.classList.toggle('on', k === i); }); lis.forEach(function (l, k) { l.classList.toggle('on', k === i); }); }
    $$('.ci-list a', ci).forEach(function (a) {
      var i = +a.getAttribute('data-i');
      a.addEventListener('mouseenter', function () { show(i); });
      a.addEventListener('focus', function () { show(i); });
    });
  }
  var mini = $('[data-mini]');
  if (mini) {
    var mi = $$('img', mini), mb = $$('[data-mini-sw]');
    mb.forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-mini-sw');
        mi.forEach(function (im, k) { im.classList.toggle('on', k === i); });
        mb.forEach(function (x, k) { x.classList.toggle('on', k === i); x.setAttribute('aria-pressed', k === i); });
      });
    });
  }

  /* ---------- projects filter ---------- */
  var fb = $$('[data-filter]');
  if (fb.length) {
    function apply(v) {
      var n = 0;
      $$('.pj').forEach(function (p) { var ok = v === 'all' || p.getAttribute('data-sector') === v; p.hidden = !ok; if (ok) n++; });
      fb.forEach(function (b) { var on = b.getAttribute('data-filter') === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('[data-empty]').hidden = n > 0;
    }
    fb.forEach(function (b) { b.addEventListener('click', function () { apply(b.getAttribute('data-filter')); }); });
  }

  /* ---------- configurator ---------- */
  var cfg = $('[data-cfg]');
  if (cfg) {
    var C = M.config, stage = $('[data-cfg-stage]', cfg), cap = $('[data-cfg-cap]', cfg), fbox = $('[data-finish-box]', cfg);
    var cache = {};
    $$('img', stage).forEach(function (im) { cache['c-steel-black-slate'] = im; });
    var st = { frame: 'steel', finish: 'black', uph: 'slate' };
    var h = (location.hash || '').replace('#', '').split('-');
    if (h.length === 3 && C.finish[h[0]] && C.finish[h[0]].some(function (f) { return f[0] === h[1]; }) && M.fabrics[h[2]]) st = { frame: h[0], finish: h[1], uph: h[2] };
    function name(arr, id) { return arr.filter(function (x) { return x[0] === id; })[0]; }
    function renderFinish() {
      fbox.innerHTML = C.finish[st.frame].map(function (f) {
        return '<label class="opt-c"><input type="radio" name="finish" value="' + f[0] + '"' + (f[0] === st.finish ? ' checked' : '') + '><span><b>' + f[1] + '</b><small>' + (f[2] ? '+' + usd(f[2]) : 'Included') + '</small></span></label>';
      }).join('');
      $$('input', fbox).forEach(function (r) { r.addEventListener('change', function () { st.finish = r.value; update(); }); });
    }
    function build() {
      var fr = name(C.frame, st.frame), fi = name(C.finish[st.frame], st.finish), up = name(C.uph, st.uph);
      return { id: 'c-' + st.frame + '-' + st.finish + '-' + st.uph, price: C.base + fr[3] + fi[2] + up[2], lead: fr[4], label: fr[1] + ' frame, ' + fi[1].toLowerCase() + ', ' + up[1] + ' wool' };
    }
    function update() {
      var b = build(), el = cache[b.id];
      if (!el) {
        el = document.createElement('img'); el.src = 'assets/img/' + b.id + '-1600.webp'; el.srcset = 'assets/img/' + b.id + '-800.webp 800w, assets/img/' + b.id + '-1600.webp 1600w';
        el.sizes = '(min-width:960px) 55vw, 100vw'; el.width = 1600; el.height = 1200; el.alt = 'Hollis Lounge Chair, ' + b.label;
        stage.appendChild(el); cache[b.id] = el;
      }
      el.alt = 'Hollis Lounge Chair, ' + b.label;
      requestAnimationFrame(function () { $$('img', stage).forEach(function (i) { i.classList.toggle('on', i === el); }); });
      cap.textContent = b.label;
      $('[data-cfg-price]', cfg).textContent = usd(b.price);
      $('[data-cfg-lead]', cfg).textContent = 'Lead time ' + b.lead + ' weeks from approved quote.';
      try { history.replaceState(null, '', '#' + st.frame + '-' + st.finish + '-' + st.uph); } catch (e) { /* ignore */ }
      cfg._b = b;
    }
    $$('input[name=frame]', cfg).forEach(function (r) {
      r.checked = r.value === st.frame;
      r.addEventListener('change', function () { st.frame = r.value; st.finish = C.finish[st.frame][0][0]; renderFinish(); update(); });
    });
    $$('input[name=uph]', cfg).forEach(function (r) { r.checked = r.value === st.uph; r.addEventListener('change', function () { st.uph = r.value; update(); }); });
    renderFinish(); update();
    $('[data-cfg-add]', cfg).addEventListener('click', function () {
      var q = parseInt($('[data-cfg-qty]', cfg).value, 10);
      if (!(q >= 1 && q <= 999)) { toast('Enter a quantity from 1 to 999.'); return; }
      var b = cfg._b;
      addLine({ id: 'hollis-lounge', fin: 0, qty: q, cfg: { label: b.label, price: b.price, lead: b.lead, img: b.id, frame: b.id } });
    });
    $('[data-cfg-copy]', cfg).addEventListener('click', function () {
      var u = location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { toast('Link copied.'); }, function () { toast('Copy the link from the address bar.'); });
      else toast('Copy the link from the address bar.');
    });
  }

  /* ---------- forms ---------- */
  var MSG = {
    name: 'Enter your full name.', email: 'Enter your email, for example name@company.com.', company: 'Enter your company name.',
    phone: 'Enter a US phone number with 10 digits.', location: 'Enter the project city and state, for example Columbus, OH.',
    window: 'Choose a delivery window.', topic: 'Choose a topic.', message: 'Write a short message.', address: 'Enter a shipping address with street, city, state and ZIP.',
    note: 'Add a note.'
  };
  function validField(el) {
    var v = el.value.trim(), n = el.name;
    if (el.required && !v) return MSG[n] || 'This field is required.';
    if (n === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'That email address looks incomplete. Use the form name@company.com.';
    if (n === 'phone' && v && v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '').length !== 10) return MSG.phone;
    if (n === 'address' && v && v.length < 10) return MSG.address;
    return '';
  }
  function setErr(el, msg) {
    var box = el.closest('.fld'); if (!box) return;
    var p = $('[data-err]', box); box.classList.toggle('bad', !!msg);
    if (msg) { p.textContent = msg; p.hidden = false; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', p.id = p.id || ('e-' + el.id)); }
    else { p.hidden = true; el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
  }
  $$('form[data-form]').forEach(function (f) {
    var kind = f.getAttribute('data-form'), done = f.parentNode.querySelector('[data-done]');
    var fields = $$('input[type=text],input[type=email],input[type=tel],select,textarea', f);
    fields.forEach(function (el) { el.addEventListener('blur', function () { if (el.value || el.closest('.bad')) setErr(el, validField(el)); }); el.addEventListener('input', function () { if (el.closest('.bad')) setErr(el, validField(el)); }); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var first = null;
      fields.forEach(function (el) { var m = validField(el); setErr(el, m); if (m && !first) first = el; });
      if (kind === 'quote' && !load().length) {
        var qe = $('[data-q-empty]'); qe.hidden = false; toast('Add at least one piece to your list first.');
        if (!first) { qe.scrollIntoView({ block: 'center' }); return; }
      }
      if (first) { first.focus(); return; }
      var ref = '';
      if (kind === 'quote') {
        ref = 'QR-' + String(Math.floor(10000 + Math.random() * 89999));
        var c = load(), sum = 0;
        c.forEach(function (l) { var i = lineInfo(l); if (i) sum += i.unit * l.qty; });
        $('[data-done-text]', done).innerHTML = 'Reference <b>' + ref + '</b>. ' + count(c) + (count(c) === 1 ? ' piece' : ' pieces') + ', estimated ' + usd(sum) + ' at list price. You will receive price per line, freight, lead time, and a quote valid for 30 days. A sales engineer will reply within two business days. This is a demo, so nothing was sent. <a href="trade.html#samples">Request a sample kit</a>.';
        save([]); renderQuote();
      } else if (kind === 'samples') {
        var sw = $$('input[name=swatch]:checked', f).map(function (x) { return x.value; });
        $('[data-done-text]', done).textContent = 'Swatches: ' + (sw.length ? sw.join(', ') : 'all four wools') + '. The kit ships within three business days. This is a demo, so nothing was sent.';
      }
      f.hidden = true; done.hidden = false; done.focus();
    });
    var edit = done && $('[data-edit]', done);
    if (edit) edit.addEventListener('click', function () { done.hidden = true; f.hidden = false; var el = fields[0]; if (el) el.focus(); });
  });

  /* ---------- quote page ---------- */
  function renderQuote() {
    var root = $('[data-quote]'); if (!root) return;
    var c = load(), box = $('[data-q-lines]', root);
    box.innerHTML = '';
    var sum = 0, lead = 0;
    c.forEach(function (l, idx) {
      var p = M.products[l.id], i = lineInfo(l); if (!i) return;
      sum += i.unit * l.qty; lead = Math.max(lead, i.lead);
      var d = document.createElement('div'); d.className = 'ql';
      var opts = l.cfg ? '<span class="dim">' + i.label + '. <a href="configurator.html#' + (l.cfg.frame || '').replace(/^c-/, '') + '">Edit</a></span>'
        : '<select aria-label="Finish for ' + p.n + '">' + p.fin.map(function (f, k) { return '<option value="' + k + '"' + (k === l.fin ? ' selected' : '') + '>' + f[0] + (f[1] ? ' (' + (f[1] > 0 ? '+' : '−') + usd(Math.abs(f[1])) + ')' : '') + '</option>'; }).join('') + '</select>';
      d.innerHTML = '<img src="assets/img/' + i.img + '-800.webp" width="168" height="126" alt="" loading="lazy"><div><h3><a href="product-' + l.id + '.html">' + p.n + '</a></h3><span class="sku">' + p.sku + ' · ' + usd(i.unit) + ' each · ' + i.lead + ' weeks</span></div>' +
        '<div class="ql-c">' + opts + '<span class="stp"><button type="button" data-m aria-label="Decrease quantity of ' + p.n + '">−</button><input type="number" min="1" max="999" value="' + l.qty + '" aria-label="Quantity of ' + p.n + '" inputmode="numeric"><button type="button" data-p aria-label="Increase quantity of ' + p.n + '">+</button></span><span class="ql-p">' + usd(i.unit * l.qty) + '</span><button type="button" class="ql-x" data-x>Remove</button></div>';
      var sel = $('select', d), inp = $('input', d);
      if (sel) sel.addEventListener('change', function () { var cc = load(); cc[idx].fin = +sel.value; save(cc); renderQuote(); });
      inp.addEventListener('change', function () { var q = Math.max(1, Math.min(999, parseInt(inp.value, 10) || 1)); var cc = load(); cc[idx].qty = q; save(cc); renderQuote(); });
      $('[data-m]', d).addEventListener('click', function () { var cc = load(); cc[idx].qty = Math.max(1, cc[idx].qty - 1); save(cc); renderQuote(); });
      $('[data-p]', d).addEventListener('click', function () { var cc = load(); cc[idx].qty = Math.min(999, cc[idx].qty + 1); save(cc); renderQuote(); });
      $('[data-x]', d).addEventListener('click', function () { var cc = load(); cc.splice(idx, 1); save(cc); renderQuote(); });
      box.appendChild(d);
    });
    var warn = $('[data-q-warn]'); if (warn) warn.hidden = stored;
    var has = c.length > 0;
    $('[data-q-empty]', root).hidden = has; $('[data-q-tot]', root).hidden = !has; $('[data-q-note]', root).hidden = !has;
    $('[data-q-n]', root).textContent = count(c); $('[data-q-sum]', root).textContent = usd(sum); $('[data-q-lead]', root).textContent = has ? lead + ' weeks' : '–';
  }
  if (!$('[data-quote]')) { /* nothing */ } else { mem = load(); }
  updateCount(); renderQuote();
})();
