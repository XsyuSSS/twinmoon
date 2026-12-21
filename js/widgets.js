/* 共用小工具：建立元素、音效、轉盤、拖曳、密碼表 */
const A = {
  bg: id => `assets/bg/${id}.jpg`,
  ch: id => `assets/ch/${id}.webp`,
  ob: id => {
    const jpg = ['OB01', 'OB01-paper', 'OB16', 'OB17', 'P-needle', 'P-brush', 'P-thread', 'P-dog'];
    if (id === 'Q01-2') return 'assets/ob/Q01-2.png';
    return `assets/ob/${id}.${jpg.includes(id) ? 'jpg' : 'webp'}`;
  },
  vid: id => `assets/vid/${id}.mp4`
};

function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 音效（網頁程式產生） ---------- */
const SFX = {
  ctx: null,
  ac() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } return this.ctx; },
  tone(freq, dur, type = 'sine', vol = .18, delay = 0) {
    const c = this.ac(); if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + .05);
  },
  ok() { this.tone(660, .18, 'triangle'); this.tone(880, .3, 'triangle', .18, .12); this.tone(1320, .4, 'sine', .1, .24); },
  bad() { this.tone(200, .25, 'sawtooth', .08); this.tone(150, .3, 'sawtooth', .08, .12); },
  pick() { this.tone(980, .12, 'sine', .14); this.tone(1480, .16, 'sine', .08, .06); },
  tick() { this.tone(1200, .03, 'square', .04); },
  swap() { for (let i = 0; i < 10; i++) this.tone(300 + Math.random() * 900, .08, 'square', .05, i * .09); this.tone(440, 1.2, 'sine', .15, 1); this.tone(660, 1.2, 'sine', .1, 1.1); },
  bell() { this.tone(1568, 1.4, 'sine', .14); this.tone(2093, 1.2, 'sine', .07, .02); }
};

/* ---------- 吐司 ---------- */
let toastTimer;
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

/* ---------- 答案比對 ---------- */
function norm(s) {
  return String(s || '').trim()
    .replace(/[\uff01-\uff5e]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ').replace(/[．。]/g, '.').replace(/\s+/g, '')
    .toUpperCase();
}
function matches(input, answers) { const n = norm(input); return answers.some(a => norm(a) === n); }

/* ---------- 轉盤（數字／字母） ---------- */
function makeDial(n, chars) {
  const vals = new Array(n).fill(0);
  const box = el('div', { class: 'dial' });
  const wheels = [];
  for (let i = 0; i < n; i++) {
    const v = el('div', { class: 'val', text: chars[0] });
    const set = d => { vals[i] = (vals[i] + d + chars.length) % chars.length; v.textContent = chars[vals[i]]; SFX.tick(); };
    const w = el('div', { class: 'wheel' },
      el('button', { text: '▲', onclick: () => set(-1), 'aria-label': '上' }), v,
      el('button', { text: '▼', onclick: () => set(1), 'aria-label': '下' }));
    // 上下滑動
    let sy = null, acc = 0;
    w.addEventListener('pointerdown', e => { if (e.target.tagName === 'BUTTON') return; sy = e.clientY; acc = 0; w.setPointerCapture(e.pointerId); });
    w.addEventListener('pointermove', e => { if (sy == null) return; acc += e.clientY - sy; sy = e.clientY; while (acc > 26) { set(-1); acc -= 26; } while (acc < -26) { set(1); acc += 26; } });
    w.addEventListener('pointerup', () => sy = null);
    w.addEventListener('pointercancel', () => sy = null);
    wheels.push(w); box.append(w);
  }
  return { el: box, value: () => vals.map(i => chars[i]).join('') };
}
const DIGITS = '0123456789'.split('');
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/* 轉盤＋確認按鈕，答對就 resolve */
function dialQuestion(container, n, chars, answers, label = '確認') {
  return new Promise(res => {
    const d = makeDial(n, chars);
    const msg = el('div', { class: 'result' });
    const b = el('button', { class: 'btn red small', text: label, onclick: () => {
      if (matches(d.value(), answers)) { SFX.ok(); d.el.classList.add('okFlash'); msg.className = 'result good'; msg.textContent = '答對了！'; b.disabled = true; setTimeout(res, 900); }
      else { SFX.bad(); d.el.classList.remove('shake'); void d.el.offsetWidth; d.el.classList.add('shake'); msg.className = 'result bad'; msg.textContent = '好像不對，再想想看。'; }
    } });
    container.append(el('div', { class: 'dialWrap' }, d.el, b, msg));
  });
}

/* 文字輸入＋確認 */
function textQuestion(container, answers, placeholder = '在這裡輸入答案', onTeacher) {
  return new Promise(res => {
    const inp = el('input', { type: 'text', placeholder, autocomplete: 'off', autocapitalize: 'characters' });
    const msg = el('div', { class: 'result' });
    const check = () => {
      if (onTeacher && norm(inp.value) === norm(STORY.teacherPassword)) { inp.value = ''; onTeacher(); return; }
      if (matches(inp.value, answers)) { SFX.ok(); msg.className = 'result good'; msg.textContent = '答對了！'; inp.blur(); b.disabled = true; setTimeout(res, 800); }
      else { SFX.bad(); inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); msg.className = 'result bad'; msg.textContent = '好像不對，再想想看。'; }
    };
    const b = el('button', { class: 'btn red small', text: '確認', onclick: check });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
    container.append(el('div', { class: 'inRow' }, inp, b), msg);
  });
}

/* ---------- 拖曳（也可以點一下選、再點目標） ---------- */
function draggable(node, opts) {
  // opts: { targets: () => [elements], onDrop(target), onTap() }
  let start = null, clone = null, moved = false;
  node.addEventListener('pointerdown', e => {
    e.preventDefault();
    start = { x: e.clientX, y: e.clientY }; moved = false;
    node.setPointerCapture(e.pointerId);
  });
  node.addEventListener('pointermove', e => {
    if (!start) return;
    if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return;
    if (!moved) {
      moved = true;
      const r = node.getBoundingClientRect();
      clone = node.cloneNode(true); clone.classList.add('dragging');
      Object.assign(clone.style, { width: r.width + 'px', height: r.height + 'px', left: r.left + 'px', top: r.top + 'px', margin: 0 });
      clone._dx = e.clientX - r.left; clone._dy = e.clientY - r.top;
      document.body.append(clone); node.style.opacity = .3;
    }
    clone.style.left = e.clientX - clone._dx + 'px'; clone.style.top = e.clientY - clone._dy + 'px';
  });
  const finish = e => {
    if (!start) return;
    start = null;
    if (!moved) { opts.onTap && opts.onTap(); return; }
    node.style.opacity = '';
    const cr = clone.getBoundingClientRect(); clone.remove(); clone = null;
    const cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
    let hit = null;
    for (const t of opts.targets()) { const r = t.getBoundingClientRect(); if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) { hit = t; break; } }
    opts.onDrop && opts.onDrop(hit, cx, cy);
  };
  node.addEventListener('pointerup', finish);
  node.addEventListener('pointercancel', () => { start = null; if (clone) { clone.remove(); clone = null; node.style.opacity = ''; } });
}

/* ---------- 豬圈密碼 ---------- */
function pigpenSVG(letter, size = 60) {
  const L = letter.toUpperCase();
  const i = L.charCodeAt(0) - 65;
  const s = size, p = s * .14, q = s - p;
  let d = '', dot = false;
  if (i < 18) {
    const k = i % 9; dot = i >= 9;
    const r = Math.floor(k / 3), c = k % 3;
    if (r > 0) d += `M${p} ${p}H${q}`;
    if (r < 2) d += `M${p} ${q}H${q}`;
    if (c > 0) d += `M${p} ${p}V${q}`;
    if (c < 2) d += `M${q} ${p}V${q}`;
  } else {
    const k = (i - 18) % 4; dot = i >= 22;
    const m = s / 2;
    if (k === 0) d = `M${p} ${p}L${m} ${q}L${q} ${p}`;       // S：V
    if (k === 1) d = `M${p} ${p}L${q} ${m}L${p} ${q}`;       // T：>
    if (k === 2) d = `M${q} ${p}L${p} ${m}L${q} ${q}`;       // U：<
    if (k === 3) d = `M${p} ${q}L${m} ${p}L${q} ${q}`;       // V：^
  }
  const dotEl = dot ? `<circle cx="${s / 2}" cy="${i < 18 ? s / 2 : (((i - 18) % 4) === 0 ? s * .38 : ((i - 18) % 4) === 3 ? s * .64 : s / 2)}" r="${s * .07}" fill="#2a1c12"/>` : '';
  return `<svg viewBox="0 0 ${s} ${s}" width="${s}" height="${s}"><path d="${d}" stroke="#2a1c12" stroke-width="${s * .07}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${dotEl}</svg>`;
}
function pigpenTable() {
  const grid = (letters, dots) => {
    const s = 130, a = s / 3;
    let g = `<svg viewBox="0 0 ${s} ${s}"><path d="M${a} 6V${s - 6}M${2 * a} 6V${s - 6}M6 ${a}H${s - 6}M6 ${2 * a}H${s - 6}" stroke="#2a1c12" stroke-width="4" stroke-linecap="round"/>`;
    letters.forEach((L, k) => { const r = Math.floor(k / 3), c = k % 3; const x = c * a + a / 2, y = r * a + a / 2; g += `<text x="${x}" y="${y + (dots ? -4 : 7)}" font-size="20" text-anchor="middle" font-family="sans-serif" fill="#9b2a1e" font-weight="700">${L}</text>`; if (dots) g += `<circle cx="${x}" cy="${y + 10}" r="4" fill="#2a1c12"/>`; });
    return g + '</svg>';
  };
  const xg = (letters, dots) => {
    const s = 130;
    let g = `<svg viewBox="0 0 ${s} ${s}"><path d="M14 14L${s - 14} ${s - 14}M${s - 14} 14L14 ${s - 14}" stroke="#2a1c12" stroke-width="4" stroke-linecap="round"/>`;
    const pos = [[65, 30], [28, 70], [102, 70], [65, 108]];
    letters.forEach((L, k) => { const [x, y] = pos[k]; g += `<text x="${x}" y="${y + (dots ? -4 : 6)}" font-size="20" text-anchor="middle" font-family="sans-serif" fill="#9b2a1e" font-weight="700">${L}</text>`; if (dots) g += `<circle cx="${x}" cy="${y + 10}" r="4" fill="#2a1c12"/>`; });
    return g + '</svg>';
  };
  return `<div class="pigpen">${grid('ABCDEFGHI'.split(''), false)}${grid('JKLMNOPQR'.split(''), true)}${xg('STUV'.split(''), false)}${xg('WXYZ'.split(''), true)}</div>
  <p class="mono">每個字母的符號，就是它在圖裡「周圍的線」（有點的就加上點）。例如 E 在正中間，四邊都有線，符號就是「□」。</p>`;
}

/* ---------- 摩斯、八卦、注音表 ---------- */
const MORSE = { 1: '·————', 2: '··———', 3: '···——', 4: '····—', 5: '·····', 6: '—····', 7: '——···', 8: '———··', 9: '————·', 0: '—————' };
function morseTable() {
  return `<table class="morse"><tr><th>數字</th><th>摩斯密碼</th></tr>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<tr><td>${n}</td><td>${MORSE[n]}</td></tr>`).join('')}</table>
  <p class="mono">「·」是短、「—」是長。</p>`;
}
const BAGUA = [['☰', '乾', 1], ['☱', '兌', 2], ['☲', '離', 3], ['☳', '震', 4], ['☴', '巽', 5], ['☵', '坎', 6], ['☶', '艮', 7], ['☷', '坤', 8]];
function baguaTable(withNum) {
  return `<table class="bagua"><tr><th>符號</th><th>卦名</th>${withNum ? '<th>數字</th>' : ''}</tr>${BAGUA.map(b => `<tr><td>${b[0]}</td><td>${b[1]}</td>${withNum ? `<td>${b[2]}</td>` : ''}</tr>`).join('')}</table>`;
}
const ZHUYIN = 'ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙㄧㄨㄩㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦ'.split('');
function zhuyinTable() {
  return `<div class="zy">${ZHUYIN.map((z, i) => `<div>${z}<small>${i + 1}</small></div>`).join('')}</div>
  <p class="mono">聲調：ˉ 一聲（不寫）、ˊ 二聲、ˇ 三聲、ˋ 四聲、˙ 輕聲</p>`;
}

/* 隹的右半（主多一橫） */
const GLYPH_ZHUI = '<svg viewBox="0 0 100 100"><path d="M50 10V90M22 30H82M26 50H78M26 70H78M18 90H86"/></svg>';
function partHTML(p) { return p === '隹' ? GLYPH_ZHUI : p; }
