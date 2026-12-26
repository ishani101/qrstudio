// QR Studio — builds QR codes with the bundled QR library (vendor/qrcode.min.js) and draws them on a canvas.
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const { QRCode, QRErrorCorrectLevel } = window.QRLib;

  const state = { type: 'url', shape: 'square', ec: 'M', fg: '#111111', bg: '#ffffff', size: 1024, logo: null, logoName: '', matrix: null, data: '' };
  const form = $('#contentForm');
  const canvas = $('#qr');
  const ctx = canvas.getContext('2d');

  // ---------- turn the form into the text stored in the QR ----------
  const wifiEscape = (s) => s.replace(/([\\;,:"])/g, '\\$1');
  function buildData() {
    const f = form.elements;
    switch (state.type) {
      case 'url': {
        let u = f.url.value.trim();
        if (u && !/^[a-z][a-z0-9+.-]*:/i.test(u)) u = `https://${u}`;
        return u;
      }
      case 'text': return f.text.value;
      case 'wifi': {
        if (!f.ssid.value.trim()) return '';
        const enc = f.enc.value;
        return `WIFI:T:${enc};S:${wifiEscape(f.ssid.value)};${enc === 'nopass' ? '' : `P:${wifiEscape(f.wpass.value)};`}${f.hidden.checked ? 'H:true;' : ''};`;
      }
      case 'email': {
        const to = f.email.value.trim();
        if (!to) return '';
        const q = new URLSearchParams();
        if (f.subject.value) q.set('subject', f.subject.value);
        if (f.body.value) q.set('body', f.body.value);
        const qs = q.toString().replace(/\+/g, '%20');
        return `mailto:${to}${qs ? `?${qs}` : ''}`;
      }
      case 'phone': {
        const p = f.phone.value.replace(/[^\d+]/g, '');
        return p ? `tel:${p}` : '';
      }
    }
    return '';
  }
  const captionFor = (data) => {
    if (state.type === 'wifi') return `Wi-Fi: ${form.elements.ssid.value}`;
    if (state.type === 'email') return `Email: ${form.elements.email.value}`;
    if (state.type === 'phone') return `Call: ${form.elements.phone.value}`;
    return data;
  };

  /** QR codes store bytes, so text is converted to UTF-8 first (Gujarati, Hindi and emoji work too) */
  const toUtf8Bytes = (s) => unescape(encodeURIComponent(s));

  function makeMatrix(data) {
    const level = state.logo && state.ec !== 'H' ? 'H' : state.ec; // a logo hides part of the code, so use the strongest level
    const qr = new QRCode(-1, QRErrorCorrectLevel[level]);
    qr.addData(toUtf8Bytes(data));
    qr.make();
    const n = qr.getModuleCount();
    const m = [];
    for (let r = 0; r < n; r++) { m.push([]); for (let c = 0; c < n; c++) m[r].push(qr.isDark(r, c)); }
    return { m, n, level, version: (n - 17) / 4 };
  }

  // ---------- drawing ----------
  const isFinder = (r, c, n) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function draw(g, size, mat) {
    const { m, n } = mat;
    const quiet = 4; // empty border the scanner needs
    const cell = size / (n + quiet * 2);
    const off = quiet * cell;
    g.clearRect(0, 0, size, size);
    g.fillStyle = state.bg;
    g.fillRect(0, 0, size, size);
    g.fillStyle = state.fg;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!m[r][c] || isFinder(r, c, n)) continue;
        const x = off + c * cell;
        const y = off + r * cell;
        if (state.shape === 'square') g.fillRect(x, y, cell + 0.5, cell + 0.5);
        else if (state.shape === 'dots') { g.beginPath(); g.arc(x + cell / 2, y + cell / 2, cell * 0.43, 0, Math.PI * 2); g.fill(); }
        else { roundRect(g, x + cell * 0.06, y + cell * 0.06, cell * 0.88, cell * 0.88, cell * 0.32); g.fill(); }
      }
    }
    // the three big corner "eyes"
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(([r, c]) => {
      const x = off + c * cell;
      const y = off + r * cell;
      const rad = state.shape === 'square' ? 0 : state.shape === 'dots' ? cell * 2.2 : cell * 1.6;
      g.fillStyle = state.fg;
      roundRect(g, x, y, cell * 7, cell * 7, rad); g.fill();
      g.fillStyle = state.bg;
      roundRect(g, x + cell, y + cell, cell * 5, cell * 5, rad * 0.7); g.fill();
      g.fillStyle = state.fg;
      roundRect(g, x + cell * 2, y + cell * 2, cell * 3, cell * 3, state.shape === 'square' ? 0 : rad * 0.55); g.fill();
    });
    // optional logo (covers ~20% of the width, on a background plate)
    if (state.logo) {
      const ls = size * 0.2;
      const lx = (size - ls) / 2;
      g.fillStyle = state.bg;
      roundRect(g, lx - cell * 0.8, lx - cell * 0.8, ls + cell * 1.6, ls + cell * 1.6, cell * 1.5); g.fill();
      const img = state.logo;
      const k = Math.min(ls / img.width, ls / img.height);
      g.drawImage(img, lx + (ls - img.width * k) / 2, lx + (ls - img.height * k) / 2, img.width * k, img.height * k);
    }
  }

  function svgString(mat) {
    const { m, n } = mat;
    const q = 4;
    const total = n + q * 2;
    const parts = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!m[r][c] || isFinder(r, c, n)) continue;
      const x = c + q, y = r + q;
      if (state.shape === 'dots') parts.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.43"/>`);
      else if (state.shape === 'rounded') parts.push(`<rect x="${x + 0.06}" y="${y + 0.06}" width="0.88" height="0.88" rx="0.32"/>`);
      else parts.push(`<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`);
    }
    const eye = (r, c) => {
      const x = c + q, y = r + q;
      const rad = state.shape === 'square' ? 0 : state.shape === 'dots' ? 2.2 : 1.6;
      return `<rect x="${x}" y="${y}" width="7" height="7" rx="${rad}"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" rx="${rad * 0.7}" fill="${state.bg}"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="${state.shape === 'square' ? 0 : rad * 0.55}"/>`;
    };
    let logo = '';
    if (state.logo) {
      const ls = total * 0.2, lx = (total - ls) / 2;
      const c2 = document.createElement('canvas');
      c2.width = state.logo.width; c2.height = state.logo.height;
      c2.getContext('2d').drawImage(state.logo, 0, 0);
      logo = `<rect x="${lx - 0.8}" y="${lx - 0.8}" width="${ls + 1.6}" height="${ls + 1.6}" rx="1.5" fill="${state.bg}"/><image href="${c2.toDataURL('image/png')}" x="${lx}" y="${lx}" width="${ls}" height="${ls}" preserveAspectRatio="xMidYMid meet"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${state.size}" height="${state.size}" shape-rendering="${state.shape === 'square' ? 'crispEdges' : 'geometricPrecision'}"><rect width="100%" height="100%" fill="${state.bg}"/><g fill="${state.fg}">${parts.join('')}${eye(0, 0)}${eye(0, n - 7)}${eye(n - 7, 0)}</g>${logo}</svg>`;
  }

  // ---------- contrast check (scanners need dark code on light background) ----------
  function luminance(hex) {
    const v = hex.replace('#', '').match(/../g).map((h) => parseInt(h, 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }

  // ---------- update ----------
  let lastRecent = '';
  function update() {
    const data = buildData();
    state.data = data;
    const warn = $('#warn');
    const card = $('#previewCard');
    card.classList.toggle('empty', !data);
    if (!data) {
      ctx.fillStyle = '#f1efe8';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      $('#caption').textContent = 'Fill in the details to create your QR code';
      $('#meta').textContent = '';
      warn.hidden = true;
      setButtons(false);
      return;
    }
    try {
      state.matrix = makeMatrix(data);
    } catch {
      state.matrix = null;
      warn.hidden = false;
      warn.textContent = 'This is too much text for one QR code. Please shorten it.';
      setButtons(false);
      return;
    }
    draw(ctx, canvas.width, state.matrix);
    $('#caption').textContent = captionFor(data);
    const bytes = toUtf8Bytes(data).length;
    $('#meta').textContent = `Version ${state.matrix.version} · ${state.matrix.n}×${state.matrix.n} modules · level ${state.matrix.level} · ${bytes} bytes`;
    const lf = luminance(state.fg), lb = luminance(state.bg);
    const ratio = (Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05);
    const problems = [];
    if (lf > lb) problems.push('Most scanners expect a dark code on a light background.');
    if (ratio < 3) problems.push('The two colours are too similar to scan reliably.');
    if (state.logo && state.ec !== 'H') problems.push('Level H is used automatically because of the logo.');
    warn.hidden = !problems.length;
    warn.textContent = problems.join(' ');
    setButtons(true);
    // little "rebuild" animation
    const frame = $('#frame');
    frame.classList.remove('pop');
    void frame.offsetWidth;
    frame.classList.add('pop');
  }
  function setButtons(on) { ['#dlPng', '#dlSvg', '#copyImg'].forEach((s) => ($(s).disabled = !on)); }

  let typingT = 0;
  form.addEventListener('input', () => {
    $('#textCount').textContent = form.elements.text.value.length;
    clearTimeout(typingT);
    typingT = setTimeout(update, 120);
  });
  form.addEventListener('submit', (e) => e.preventDefault());

  // content type tabs
  document.querySelectorAll('.type').forEach((b) => b.addEventListener('click', () => {
    state.type = b.dataset.type;
    document.querySelectorAll('.type').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    document.querySelectorAll('.form-part').forEach((p) => (p.hidden = p.dataset.for !== state.type));
    const first = form.querySelector(`.form-part[data-for="${state.type}"] input, .form-part[data-for="${state.type}"] textarea`);
    first?.focus();
    update();
  }));

  // style controls
  function segment(id, key) {
    $(id).addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      state[key] = b.dataset.v;
      $(id).querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      update();
    });
  }
  segment('#shapeSeg', 'shape');
  segment('#ecSeg', 'ec');
  $('#fg').addEventListener('input', (e) => { state.fg = e.target.value; update(); });
  $('#bg').addEventListener('input', (e) => { state.bg = e.target.value; update(); });
  $('#swatches').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state.fg = $('#fg').value = b.dataset.fg;
    state.bg = $('#bg').value = b.dataset.bg;
    update();
  });
  $('#size').addEventListener('input', (e) => { state.size = Number(e.target.value); $('#sizeLabel').textContent = `${state.size} px`; });
  $('#logoFile').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      state.logo = img;
      $('#logoName').textContent = f.name;
      $('#logoClear').hidden = false;
      update();
    };
    img.src = URL.createObjectURL(f);
  });
  $('#logoClear').addEventListener('click', () => {
    state.logo = null;
    $('#logoFile').value = '';
    $('#logoName').textContent = 'No logo';
    $('#logoClear').hidden = true;
    update();
  });

  // ---------- download / copy ----------
  const fileBase = () => {
    const base = (state.type === 'url' ? state.data.replace(/^https?:\/\//, '') : `${state.type}`).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40);
    return `qr-${base || 'code'}`;
  };
  function bigCanvas() {
    const c = document.createElement('canvas');
    c.width = c.height = state.size;
    draw(c.getContext('2d'), state.size, state.matrix);
    return c;
  }
  function download(href, name) {
    const a = document.createElement('a');
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  $('#dlPng').addEventListener('click', () => {
    bigCanvas().toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      download(url, `${fileBase()}.png`);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      saveRecent();
      toast(`Downloaded ${state.size}×${state.size} PNG`);
    }, 'image/png');
  });
  $('#dlSvg').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([svgString(state.matrix)], { type: 'image/svg+xml' }));
    download(url, `${fileBase()}.svg`);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    saveRecent();
    toast('Downloaded SVG (sharp at any size)');
  });
  $('#copyImg').addEventListener('click', () => {
    bigCanvas().toBlob(async (blob) => {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast('QR image copied');
      } catch {
        toast('Copy is not allowed here, use Download instead');
      }
    });
  });

  // ---------- recent (saved in localStorage) ----------
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }
  };
  let recent = store.get('qrs.recent', []);
  function saveRecent() {
    if (state.type === 'wifi' || state.data === lastRecent) return; // never store Wi-Fi passwords
    lastRecent = state.data;
    recent = [{ type: state.type, data: state.data, label: captionFor(state.data) }, ...recent.filter((r) => r.data !== state.data)].slice(0, 6);
    store.set('qrs.recent', recent);
    renderRecent();
  }
  function renderRecent() {
    const ul = $('#recent');
    ul.innerHTML = recent.length ? recent.map((r, i) => `<li><button data-i="${i}"><svg class="i"><use href="#i-${{ url: 'link', text: 'text', email: 'mail', phone: 'phone' }[r.type] || 'qr'}"/></svg><span>${r.label.replace(/[<>&]/g, '')}</span></button></li>`).join('') : '<li class="none">Codes you download show up here.</li>';
  }
  $('#recent').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (!b) return;
    const r = recent[Number(b.dataset.i)];
    document.querySelector(`.type[data-type="${r.type}"]`).click();
    const f = form.elements;
    if (r.type === 'url') f.url.value = r.data;
    if (r.type === 'text') f.text.value = r.data;
    if (r.type === 'phone') f.phone.value = r.data.replace(/^tel:/, '');
    if (r.type === 'email') {
      const [addr, qs] = r.data.replace(/^mailto:/, '').split('?');
      const q = new URLSearchParams(qs || '');
      f.email.value = addr; f.subject.value = q.get('subject') || ''; f.body.value = q.get('body') || '';
    }
    update();
  });

  let toastT = 0;
  function toast(t) {
    const el = $('#toast');
    el.textContent = t;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('show'), 2000);
  }

  renderRecent();
  update();
})();
