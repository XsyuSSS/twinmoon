/* 支線任務的小遊戲。SIDE_GAMES[game](body, game) 回傳 Promise，完成就 resolve */

const SIDE_GAMES = {

  /* B01 走失的雞：點擊找物 */
  chickens: (body) => new Promise(res => {
    const G = STORY.sideGames.chickens;
    const scene = sceneBox(G.bg);
    let n = 0;
    const cnt = el('div', { class: 'counter', text: `找到的雞：0 / ${G.spots.length}` });
    G.spots.forEach((p, i) => {
      const c = el('img', { src: A.ob('OB11'), style: { position: 'absolute', left: p.x + '%', top: p.y + '%', width: '9%', transform: `translate(-50%,-50%) scaleX(${i % 2 ? -1 : 1})`, cursor: 'pointer' } });
      c.onclick = () => { if (c.dataset.got) return; c.dataset.got = 1; SFX.pick(); c.classList.add('found'); n++; cnt.textContent = `找到的雞：${n} / ${G.spots.length}`; if (n === G.spots.length) setTimeout(res, 800); };
      scene.append(c);
    });
    body.append(cnt, scene);
  }),

  /* B02 土地公的拐杖：9 片拖曳拼圖 */
  jigsaw9: (body) => new Promise(res => {
    const src = 'assets/ob/OB12-sq.jpg', N = 3;
    const jig = el('div', { class: 'jig', style: { aspectRatio: '1', gridTemplateColumns: 'repeat(3,1fr)', gridTemplateRows: 'repeat(3,1fr)', width: 'min(80vw, 330px)' } });
    const tray = el('div', { class: 'tray' });
    const slots = [];
    for (let k = 0; k < 9; k++) { const s = el('div', { class: 'slot', style: { position: 'relative' } }); s.dataset.k = k; slots.push(s); jig.append(s); }
    let selected = null, placed = 0;
    [4, 7, 1, 8, 3, 0, 6, 2, 5].forEach(k => {
      const p = el('div', { class: 'piece', style: { width: 'calc(min(80vw, 330px) / 3 * .85)', backgroundImage: `url(${src})`, backgroundSize: '300% 300%', backgroundPosition: `${(k % 3) * 50}% ${Math.floor(k / 3) * 50}%` } });
      const place = slot => {
        if (!slot || slot.dataset.k != k || slot.dataset.filled) { SFX.bad(); toast('這片好像不是放這裡。', 1400); return false; }
        slot.dataset.filled = 1; p.remove(); p.className = 'piece placed';
        Object.assign(p.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' });
        slot.append(p); SFX.pick(); placed++;
        if (placed === 9) { SFX.ok(); jig.classList.add('okFlash'); setTimeout(res, 1000); }
        return true;
      };
      p._place = place;
      draggable(p, { targets: () => slots, onDrop: t => place(t), onTap: () => { if (selected) selected.classList.remove('sel'); selected = p; p.classList.add('sel'); } });
      tray.append(p);
    });
    slots.forEach(s => s.addEventListener('click', () => { if (selected && selected._place(s)) selected = null; }));
    body.append(el('div', { class: 'note', text: '把碎片拖進框框（或先點碎片、再點位置）' }), jig, tray);
  }),

  /* B03 稻草人的願望：記憶翻牌 */
  memory: (body) => new Promise(res => {
    const words = STORY.sideGames.memory;
    const deck = words.concat(words).map((w, i) => ({ w, i })).sort((a, b) => ((a.i * 37 + 11) % 17) - ((b.i * 37 + 11) % 17));
    const grid = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', width: 'min(92vw, 420px)' } });
    let open = [], matched = 0, lock = false;
    deck.forEach(c => {
      const card = el('button', { style: { aspectRatio: '.8', border: '2.5px solid var(--ink)', borderRadius: '8px', background: 'var(--red)', color: 'transparent', fontSize: 'clamp(16px,5vw,24px)', fontWeight: 700, fontFamily: 'var(--serif)', boxShadow: '2px 3px 0 rgba(0,0,0,.5)' }, text: c.w });
      const flip = on => { card.style.background = on ? 'var(--paper)' : 'var(--red)'; card.style.color = on ? 'var(--ink)' : 'transparent'; };
      card.onclick = () => {
        if (lock || card.dataset.done || open.includes(card)) return;
        flip(true); SFX.tick(); open.push(card); card._w = c.w;
        if (open.length === 2) {
          const [a, b] = open;
          if (a._w === b._w) { a.dataset.done = b.dataset.done = 1; a.style.borderColor = b.style.borderColor = '#3c8a3c'; SFX.pick(); open = []; matched++; if (matched === words.length) setTimeout(res, 700); }
          else { lock = true; setTimeout(() => { flip(false); a.style.background = 'var(--red)'; a.style.color = 'transparent'; b.style.background = 'var(--red)'; b.style.color = 'transparent'; open = []; lock = false; }, 900); }
        }
      };
      grid.append(card);
    });
    body.append(el('div', { class: 'note', text: '翻開兩張一樣的牌，就配成一對。' }), grid);
  }),

  /* B04 白馬的鬃毛：迷宮 */
  maze: (body) => new Promise(res => {
    const C = 7, R = 9;
    // 固定亂數，每次迷宮都一樣
    let seed = 20261225; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const walls = []; for (let i = 0; i < C * R; i++) walls.push({ n: 1, e: 1, s: 1, w: 1 });
    const seen = new Set([0]); const stack = [0];
    while (stack.length) {
      const c = stack[stack.length - 1], x = c % C, y = Math.floor(c / C);
      const nb = [];
      if (y > 0 && !seen.has(c - C)) nb.push(['n', c - C, 's']);
      if (x < C - 1 && !seen.has(c + 1)) nb.push(['e', c + 1, 'w']);
      if (y < R - 1 && !seen.has(c + C)) nb.push(['s', c + C, 'n']);
      if (x > 0 && !seen.has(c - 1)) nb.push(['w', c - 1, 'e']);
      if (!nb.length) { stack.pop(); continue; }
      const [d, n, o] = nb[Math.floor(rnd() * nb.length)];
      walls[c][d] = 0; walls[n][o] = 0; seen.add(n); stack.push(n);
    }
    const start = (R - 1) * C, goal = C - 1;
    const board = el('div', { style: { position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${C},1fr)`, width: 'min(88vw, 400px)', aspectRatio: `${C}/${R}`, background: '#a7c07a', border: '4px solid #5a3f1c', borderRadius: '6px', touchAction: 'none' } });
    const cells = walls.map((w, i) => {
      const b = '3px solid #5a3f1c';
      const d = el('div', { style: { borderTop: w.n ? b : '3px solid transparent', borderRight: w.e ? b : '3px solid transparent', borderBottom: w.s ? b : '3px solid transparent', borderLeft: w.w ? b : '3px solid transparent', background: i === goal ? 'rgba(155,42,30,.25)' : 'rgba(120,90,40,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', fontWeight: 700, color: '#9b2a1e' } });
      if (i === goal) d.textContent = '廟';
      board.append(d); return d;
    });
    const horse = el('img', { src: A.ch('CH06'), style: { position: 'absolute', width: `${100 / C}%`, transition: 'left .12s, top .12s', pointerEvents: 'none', filter: 'drop-shadow(0 0 6px #fff7c0)' } });
    board.append(horse);
    let cur = start, done = false;
    const draw = () => { horse.style.left = (cur % C) * 100 / C + '%'; horse.style.top = (Math.floor(cur / C) + .15) * 100 / R + '%'; };
    const tryMove = to => {
      if (done || to === cur) return;
      const dx = to % C - cur % C, dy = Math.floor(to / C) - Math.floor(cur / C);
      const d = dx === 1 && !dy ? 'e' : dx === -1 && !dy ? 'w' : dy === 1 && !dx ? 's' : dy === -1 && !dx ? 'n' : null;
      if (!d || walls[cur][d]) return;
      cur = to; draw(); SFX.tick();
      if (cur === goal) { done = true; SFX.ok(); setTimeout(res, 800); }
    };
    const cellAt = e => { const r = board.getBoundingClientRect(); const x = Math.floor((e.clientX - r.left) / r.width * C), y = Math.floor((e.clientY - r.top) / r.height * R); return x >= 0 && x < C && y >= 0 && y < R ? y * C + x : -1; };
    let drag = false;
    board.addEventListener('pointerdown', e => { drag = true; board.setPointerCapture(e.pointerId); const c = cellAt(e); if (c >= 0) tryMove(c); });
    board.addEventListener('pointermove', e => { if (!drag) return; const c = cellAt(e); if (c >= 0) tryMove(c); });
    board.addEventListener('pointerup', () => drag = false);
    draw();
    const arrows = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,56px)', gap: '6px' } });
    [['', 0], ['▲', -C], ['', 0], ['◀', -1], ['', 0], ['▶', 1], ['', 0], ['▼', C], ['', 0]].forEach(([t, d]) => arrows.append(t ? el('button', { class: 'btn small', text: t, onclick: () => tryMove(cur + d) }) : el('span')));
    body.append(el('div', { class: 'note', text: '用手指拖著白馬，沿著田埂走到「廟」。也可以按下面的方向鍵。' }), board, arrows);
  }),

  /* B05 放馬火的燈：記憶順序 */
  simon: (body) => new Promise(res => {
    const scene = sceneBox('BG14');
    const lamps = [];
    const pos = [[15, 70], [32, 62], [50, 70], [68, 62], [85, 70], [50, 50]];
    pos.forEach(([x, y], i) => {
      const l = el('button', { style: { position: 'absolute', left: x + '%', top: y + '%', width: '15%', aspectRatio: '1', transform: 'translate(-50%,-50%)', borderRadius: '50%', border: '3px solid #f6d58a', background: 'radial-gradient(circle,#6b4a1e,#2a1a08)', boxShadow: '0 0 6px rgba(0,0,0,.6)', transition: 'all .15s' } });
      l.dataset.i = i; lamps.push(l); scene.append(l);
    });
    const msg = el('div', { class: 'counter', text: '準備……' });
    const startBtn = el('button', { class: 'btn red small', text: '開始' });
    body.append(msg, scene, startBtn);
    const light = (i, on) => { const l = lamps[i]; l.style.background = on ? 'radial-gradient(circle,#fff6c8,#ffb43c 55%,#d2601a)' : 'radial-gradient(circle,#6b4a1e,#2a1a08)'; l.style.boxShadow = on ? '0 0 28px 10px #ffb43c' : '0 0 6px rgba(0,0,0,.6)'; };
    let round = 0, seq = [], input = [], accepting = false;
    let seed = 1225; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const play = async () => {
      accepting = false; input = [];
      msg.textContent = `第 ${round + 1} 輪：仔細看燈亮的順序`;
      await wait(700);
      for (const i of seq) { light(i, true); SFX.tone(400 + i * 90, .3, 'triangle', .12); await wait(550); light(i, false); await wait(220); }
      msg.textContent = `第 ${round + 1} 輪：照順序點燈（${seq.length} 盞）`; accepting = true;
    };
    const next = () => { while (seq.length < 3 + round) seq.push(Math.floor(rnd() * 6)); play(); };
    lamps.forEach(l => l.onclick = () => {
      if (!accepting) return;
      const i = +l.dataset.i; light(i, true); setTimeout(() => light(i, false), 250); SFX.tone(400 + i * 90, .25, 'triangle', .12);
      input.push(i);
      if (seq[input.length - 1] !== i) { accepting = false; SFX.bad(); msg.textContent = '順序不對，再看一次！'; setTimeout(play, 1200); return; }
      if (input.length === seq.length) { accepting = false; round++; SFX.ok(); if (round >= 3) { msg.textContent = '三輪都成功了！'; setTimeout(res, 900); } else { msg.textContent = '成功！下一輪多一盞燈'; setTimeout(next, 1200); } }
    });
    startBtn.onclick = () => { startBtn.remove(); next(); };
  }),

  /* B06 阿母的飯糰：找不同 */
  diff: (body) => new Promise(res => {
    const G = STORY.sideGames.diff;
    const a = sceneBox(G.a), b = sceneBox(G.b);
    [a, b].forEach(s => s.style.maxWidth = 'min(620px, 30vh)');
    let found = 0;
    const cnt = el('div', { class: 'counter', text: `找到的不同：0 / ${G.spots.length}` });
    const mark = (s, p) => s.append(el('div', { style: { position: 'absolute', left: p.x + '%', top: p.y + '%', width: p.r * 2 + '%', aspectRatio: '1', transform: 'translate(-50%,-50%)', border: '4px solid #d62a1a', borderRadius: '50%', pointerEvents: 'none' } }));
    const hit = (e, s) => {
      const r = s.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
      const p = G.spots.find(p => !p.got && Math.hypot(x - p.x, (y - p.y) * r.height / r.width) < p.r + 3);
      if (!p) { SFX.tick(); return; }
      p.got = true; found++; SFX.pick(); mark(a, p); mark(b, p); cnt.textContent = `找到的不同：${found} / ${G.spots.length}`;
      if (found === G.spots.length) setTimeout(() => { G.spots.forEach(p => p.got = false); res(); }, 900);
    };
    a.addEventListener('click', e => hit(e, a)); b.addEventListener('click', e => hit(e, b));
    body.append(cnt, el('div', { class: 'note', text: '上面是從前的飯桌，下面是現在。點出不一樣的地方。' }), a, b);
  }),

  /* B07 石敢當的臉：旋轉拼圖 */
  rotate: (body) => new Promise(res => {
    const rot = [1, 3, 2, 2, 1, 3, 3, 2, 1];
    const grid = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '3px', width: 'min(84vw, 360px)', aspectRatio: '1', background: '#3d2a18', padding: '3px', borderRadius: '6px' } });
    const check = () => { if (rot.every(r => r % 4 === 0)) { SFX.ok(); grid.classList.add('okFlash'); setTimeout(res, 1000); } };
    rot.forEach((r, k) => {
      const t = el('button', { style: { padding: 0, border: 0, backgroundImage: 'url(assets/ob/OB13-sq.jpg)', backgroundSize: '300% 300%', backgroundPosition: `${(k % 3) * 50}% ${Math.floor(k / 3) * 50}%`, transform: `rotate(${r * 90}deg)`, transition: 'transform .25s' } });
      t.onclick = () => { if (rot.every(r => r % 4 === 0)) return; rot[k]++; t.style.transform = `rotate(${rot[k] * 90}deg)`; SFX.tick(); check(); };
      grid.append(t);
    });
    body.append(el('div', { class: 'note', text: '點一下，那一塊就轉 90 度。把 9 塊都轉正。' }), grid);
  }),

  /* B08 黑狗烏仔：黑暗中找物 */
  dark: (body) => new Promise(res => {
    const G = STORY.sideGames.dark;
    const scene = sceneBox(G.bg);
    const dog = el('img', { src: A.ch('CH09'), style: { position: 'absolute', left: G.dog.x + '%', top: G.dog.y + '%', width: '16%', transform: 'translate(-50%,-50%)' } });
    const cv = el('canvas', { style: { position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' } });
    const eyes = el('div', { style: { position: 'absolute', left: G.dog.x + '%', top: (G.dog.y - 5) + '%', transform: 'translate(-50%,-50%)', display: 'flex', gap: '6px', pointerEvents: 'none', animation: 'blink 2.6s infinite' } },
      el('span', { style: { width: '5px', height: '5px', borderRadius: '50%', background: '#ffe36b', boxShadow: '0 0 6px #ffe36b' } }), el('span', { style: { width: '5px', height: '5px', borderRadius: '50%', background: '#ffe36b', boxShadow: '0 0 6px #ffe36b' } }));
    scene.append(dog, cv, eyes);
    body.append(el('div', { class: 'note', text: '畫面好黑……用手指在畫面上移動，當作手電筒照一照。找到烏仔就點牠。' }), scene);
    const draw = (px, py) => {
      const r = scene.getBoundingClientRect(); cv.width = r.width; cv.height = r.height;
      const g = cv.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.97)'; g.fillRect(0, 0, cv.width, cv.height);
      if (px != null) { g.globalCompositeOperation = 'destination-out'; const gr = g.createRadialGradient(px, py, 10, px, py, 70); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(px, py, 70, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; }
    };
    setTimeout(() => draw(), 50);
    const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r]; };
    cv.addEventListener('pointermove', e => { const [x, y] = pos(e); draw(x, y); });
    cv.addEventListener('pointerdown', e => {
      const [x, y, r] = pos(e); draw(x, y);
      const dx = x / r.width * 100 - G.dog.x, dy = (y / r.height * 100 - G.dog.y) * r.height / r.width;
      if (Math.hypot(dx, dy) < 9) { SFX.ok(); cv.remove(); eyes.remove(); setTimeout(res, 900); }
    });
  })
};
