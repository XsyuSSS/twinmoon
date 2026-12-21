/* 支線任務的小遊戲。SIDE_GAMES[game](body, game) 回傳 Promise，完成就 resolve */

function seeded(seed) { let s = seed; return () => (s = (s * 48271) % 2147483647) / 2147483647; }

const SIDE_GAMES = {

  /* ---------- B01 走失的雞：找找看（可以用小鏡子） ---------- */
  chickens: (body, game) => new Promise(res => {
    const G = STORY.sideGames.chickens;
    const scene = el('div', { style: { position: 'relative', width: '100%' } });
    const img = el('img', { src: A.bg(G.bg), style: { width: '100%', display: 'block' } });
    img.onerror = () => { img.onerror = null; img.src = A.bg(G.fallback); };
    scene.append(img);
    const spots = G.add.map(c => {
      scene.append(el('img', { src: A.ob('OB11'), style: { position: 'absolute', left: c.x + '%', top: c.y + '%', width: c.size + '%', transform: `translate(-50%,-50%)${c.flip ? ' scaleX(-1)' : ''}`, pointerEvents: 'none' } }));
      return { x: c.x, y: c.y, r: c.size * 1.1 };
    });
    const view = el('div', { style: { width: '100%', maxWidth: '620px', maxHeight: '66vh', overflow: 'auto', borderRadius: '6px', border: '3px solid #5a3f1c', WebkitOverflowScrolling: 'touch' } }, scene);
    const got = new Set();
    const cnt = el('div', { class: 'counter', text: `找到的雞：0 / ${G.need}` });
    const mark = p => scene.append(el('div', { style: { position: 'absolute', left: p.x + '%', top: p.y + '%', width: (p.r * 2.6) + '%', aspectRatio: '1', transform: 'translate(-50%,-50%)', border: '3px solid #e8261a', borderRadius: '50%', pointerEvents: 'none' } }));
    scene.addEventListener('click', e => {
      const r = scene.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
      const k = spots.findIndex((p, i) => !got.has(i) && Math.hypot(x - p.x, (y - p.y) * r.height / r.width) < p.r);
      if (k < 0) { SFX.tick(); return; }
      got.add(k); SFX.pick(); mark(spots[k]); cnt.textContent = `找到的雞：${got.size} / ${G.need}`;
      if (got.size === G.need) setTimeout(res, 900);
    });
    body.append(cnt, el('div', { class: 'note', text: '畫面可以上下滑動。看到雞就點牠。' }), view);
    if (game.hasItem('mirror')) {
      const mb = el('button', { class: 'btn small', text: '用小鏡子照一照（用一次就會消失）', onclick: () => {
        const k = spots.findIndex((p, i) => !got.has(i));
        if (k < 0) return;
        const p = spots[k];
        const ring = el('div', { style: { position: 'absolute', left: p.x + '%', top: p.y + '%', width: (p.r * 4) + '%', aspectRatio: '1', transform: 'translate(-50%,-50%)', borderRadius: '50%', border: '4px solid #fff3b0', boxShadow: '0 0 20px #fff3b0, inset 0 0 20px #fff3b0', pointerEvents: 'none', animation: 'blink .6s 8' } });
        scene.append(ring); setTimeout(() => ring.remove(), 5000);
        view.scrollTop = p.y / 100 * scene.offsetHeight - view.clientHeight / 2;
        SFX.bell(); game.dropItem('mirror'); mb.remove();
        toast('鏡子反射的光，照出了一隻雞的位置！小鏡子用完了。', 3200);
      } });
      body.append(mb);
    }
  }),

  /* ---------- B02 土地公的拐杖：滑動拼圖（數字華容道） ---------- */
  slide: (body) => new Promise(res => {
    const G = STORY.sideGames.slide, N = G.n;
    // 從排好的樣子隨機滑 G.moves 步，一定解得開
    let tiles = [...Array(N * N).keys()];               // tiles[位置] = 哪一片；N*N-1 是空格
    const rnd = seeded(25122026);
    let empty = N * N - 1, last = -1;
    const nbs = p => [p - N, p + N, p % N ? p - 1 : -1, p % N < N - 1 ? p + 1 : -1].filter(q => q >= 0 && q < N * N);
    for (let i = 0; i < G.moves; i++) {
      const opts = nbs(empty).filter(q => q !== last);
      const q = opts[Math.floor(rnd() * opts.length)];
      [tiles[empty], tiles[q]] = [tiles[q], tiles[empty]]; last = empty; empty = q;
    }
    const W = 'min(86vw, 360px)';
    const board = el('div', { style: { position: 'relative', width: W, aspectRatio: '1', background: '#2a1c12', border: '4px solid #5a3f1c', borderRadius: '6px' } });
    const nodes = {};
    for (let k = 0; k < N * N - 1; k++) {
      const t = el('button', { style: { position: 'absolute', width: `${100 / N}%`, height: `${100 / N}%`, padding: 0, border: '1px solid rgba(40,25,10,.7)', backgroundImage: `url(${G.img})`, backgroundSize: `${N * 100}% ${N * 100}%`, backgroundPosition: `${(k % N) * 100 / (N - 1)}% ${Math.floor(k / N) * 100 / (N - 1)}%`, transition: 'left .15s, top .15s' } });
      t.onclick = () => move(k);
      nodes[k] = t; board.append(t);
    }
    const draw = () => tiles.forEach((k, p) => { if (nodes[k]) { nodes[k].style.left = (p % N) * 100 / N + '%'; nodes[k].style.top = Math.floor(p / N) * 100 / N + '%'; } });
    let steps = 0;
    const stepTxt = el('div', { class: 'counter', text: '移動次數：0' });
    const move = k => {
      const p = tiles.indexOf(k);
      if (!nbs(p).includes(empty)) { SFX.tick(); return; }
      [tiles[p], tiles[empty]] = [tiles[empty], tiles[p]]; empty = p; steps++; stepTxt.textContent = `移動次數：${steps}`; SFX.tick(); draw();
      if (tiles.every((k, i) => k === i)) { SFX.ok(); board.classList.add('okFlash'); setTimeout(res, 1100); }
    };
    draw();
    body.append(el('div', { class: 'note', text: '點空格旁邊的圖片，它就會滑進空格。' }), stepTxt, board);
  }),

  /* ---------- B03 稻草人的願望：記憶翻牌（10 種） ---------- */
  memory: (body) => new Promise(res => {
    const words = STORY.sideGames.memory;
    const rnd = seeded(1203);
    const deck = words.concat(words).map(w => ({ w, r: rnd() })).sort((a, b) => a.r - b.r);
    const cols = words.length > 8 ? 4 : 4;
    const grid = el('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: '7px', width: 'min(92vw, 400px)' } });
    let open = [], matched = 0, lock = false, tries = 0;
    const cnt = el('div', { class: 'counter', text: `配對：0 / ${words.length}` });
    deck.forEach(c => {
      const card = el('button', { style: { aspectRatio: '.95', border: '2.5px solid var(--ink)', borderRadius: '8px', background: 'var(--red)', color: 'transparent', fontSize: 'clamp(16px,5vw,22px)', fontWeight: 700, fontFamily: 'var(--serif)', boxShadow: '2px 3px 0 rgba(0,0,0,.5)' }, text: c.w });
      const flip = (cd, on) => { cd.style.background = on ? 'var(--paper)' : 'var(--red)'; cd.style.color = on ? 'var(--ink)' : 'transparent'; };
      card._w = c.w;
      card.onclick = () => {
        if (lock || card.dataset.done || open.includes(card)) return;
        flip(card, true); SFX.tick(); open.push(card);
        if (open.length === 2) {
          tries++;
          const [a, b] = open;
          if (a._w === b._w) { a.dataset.done = b.dataset.done = 1; a.style.borderColor = b.style.borderColor = '#3c8a3c'; SFX.pick(); open = []; matched++; cnt.textContent = `配對：${matched} / ${words.length}`; if (matched === words.length) setTimeout(res, 700); }
          else { lock = true; setTimeout(() => { flip(a, false); flip(b, false); open = []; lock = false; }, 900); }
        }
      };
      grid.append(card);
    });
    body.append(el('div', { class: 'note', text: '翻開兩張一樣的牌，就配成一對。' }), cnt, grid);
  }),

  /* ---------- B04 白馬的鬃毛：迷宮找亡靈（走出出口才判定，錯了換一張迷宮重來） ---------- */
  ghostMaze: (body, game) => new Promise(res => {
    const C = 10, R = 13;
    const SEEDS = [20261225, 1225, 7788];
    const T = [
      { hair: 1, skin: 0, eye: 0, mouth: 0, mark: 0 },
      { hair: 3, skin: 1, eye: 1, mouth: 1, mark: 0 },
      { hair: 2, skin: 2, eye: 0, mouth: 2, mark: 1 },
      { hair: 0, skin: 1, eye: 2, mouth: 0, mark: 2 },
      { hair: 4, skin: 0, eye: 1, mouth: 1, mark: 1 }
    ];
    const D = [
      Object.assign({}, T[0], { mark: 2 }), Object.assign({}, T[1], { skin: 2 }), Object.assign({}, T[2], { hair: 1 }),
      Object.assign({}, T[3], { eye: 1 }), Object.assign({}, T[4], { mouth: 2 }), Object.assign({}, T[0], { hair: 4 }),
      Object.assign({}, T[3], { skin: 0 })
    ];
    let attempt = 0;
    const portrait = () => game.modal('神明給的畫像', el('div', {},
      el('p', { class: 'mono', text: '要帶回來的就是這 5 位。看清楚他們的頭髮、膚色、眼睛、嘴巴和臉上的記號。' }),
      el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' } }, T.map(f => el('div', { style: { background: '#fbf3df', border: '2px solid var(--ink2)', borderRadius: '8px', padding: '4px' }, html: ghostFace(f, 100) })))));

    const build = () => {
      body.innerHTML = '';
      const rnd = seeded(SEEDS[attempt % SEEDS.length]);
      const walls = []; for (let i = 0; i < C * R; i++) walls.push({ n: 1, e: 1, s: 1, w: 1 });
      const link = (c, d) => { const o = { n: 's', s: 'n', e: 'w', w: 'e' }[d]; const t = { n: c - C, s: c + C, e: c + 1, w: c - 1 }[d]; walls[c][d] = 0; walls[t][o] = 0; };
      const seen = new Set([0]); const stack = [0];
      while (stack.length) {
        const c = stack[stack.length - 1], x = c % C, y = Math.floor(c / C), nb = [];
        if (y > 0 && !seen.has(c - C)) nb.push(['n', c - C]);
        if (x < C - 1 && !seen.has(c + 1)) nb.push(['e', c + 1]);
        if (y < R - 1 && !seen.has(c + C)) nb.push(['s', c + C]);
        if (x > 0 && !seen.has(c - 1)) nb.push(['w', c - 1]);
        if (!nb.length) { stack.pop(); continue; }
        const [d, n] = nb[Math.floor(rnd() * nb.length)];
        link(c, d); seen.add(n); stack.push(n);
      }
      for (let i = 0; i < 22; i++) { const c = Math.floor(rnd() * C * R); const x = c % C; if (x < C - 1) link(c, 'e'); else if (c >= C) link(c, 'n'); }
      const start = (R - 1) * C, exit = C - 1;
      // 亡靈分散放：彼此至少隔 3 格
      const ghosts = T.map((f, i) => ({ f, target: true })).concat(D.map(f => ({ f, target: false })));
      const used = [];
      ghosts.forEach(g => {
        for (let tries = 0; tries < 500; tries++) {
          const c = Math.floor(rnd() * C * R);
          const ok = c !== start && c !== exit && Math.abs(c % C - start % C) + Math.abs(Math.floor(c / C) - Math.floor(start / C)) > 2 &&
            used.every(u => Math.abs(u % C - c % C) + Math.abs(Math.floor(u / C) - Math.floor(c / C)) >= 3);
          if (ok || tries === 499) { g.cell = c; used.push(c); break; }
        }
      });
      const board = el('div', { style: { position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${C},1fr)`, width: 'min(94vw, 480px)', aspectRatio: `${C}/${R}`, background: '#1d2a3a', border: '4px solid #0d1520', borderRadius: '6px', touchAction: 'none' } });
      walls.forEach((w, i) => {
        const b = '3px solid #c8d8ea';
        const d = el('div', { style: { borderTop: w.n ? b : '3px solid transparent', borderRight: w.e ? b : '3px solid transparent', borderBottom: w.s ? b : '3px solid transparent', borderLeft: w.w ? b : '3px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700, color: '#ffd27a', fontFamily: 'var(--sans)' } });
        if (i === exit) { d.textContent = '出口'; d.style.background = 'rgba(255,210,122,.2)'; }
        board.append(d);
      });
      ghosts.forEach(g => {
        g.el = el('div', { html: ghostFace(g.f, 64), style: { position: 'absolute', width: `${100 / C}%`, height: `${100 / R}%`, left: (g.cell % C) * 100 / C + '%', top: Math.floor(g.cell / C) * 100 / R + '%', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' } });
        g.el.firstChild.style.width = '96%'; g.el.firstChild.style.height = '96%';
        board.append(g.el);
      });
      const horse = el('img', { src: A.ch('CH06'), style: { position: 'absolute', width: `${100 / C}%`, transition: 'left .12s, top .12s', pointerEvents: 'none', filter: 'drop-shadow(0 0 6px #fff7c0)', zIndex: 2 } });
      board.append(horse);
      const bar = el('div', { style: { display: 'flex', gap: '4px', minHeight: '46px', alignItems: 'center' } });
      const cnt = el('div', { class: 'counter' });
      let cur = start, got = [], done = false;
      const pickBtn = el('button', { class: 'btn small red', text: '帶走這位亡靈', style: { visibility: 'hidden' } });
      const here = () => ghosts.find(g => g.cell === cur && !got.includes(g));
      const upd = () => {
        cnt.textContent = `白馬帶著的亡靈：${got.length} / 5（點下面的亡靈可以放回去）`;
        bar.innerHTML = '';
        got.forEach(g => bar.append(el('button', { style: { padding: 0, border: 0, background: 'none' }, html: ghostFace(g.f, 42), onclick: () => {
          got = got.filter(x => x !== g); board.append(g.el); SFX.tick(); toast('這位亡靈回到原本的地方了。', 1400); upd();
        } })));
        pickBtn.style.visibility = here() && !done ? 'visible' : 'hidden';
      };
      pickBtn.onclick = () => {
        const g = here(); if (!g) return;
        if (got.length >= 5) { toast('白馬一次只能帶 5 位，先放回一位。', 1800); return; }
        got.push(g); g.el.remove(); SFX.pick(); upd();
      };
      const draw = () => { horse.style.left = (cur % C) * 100 / C + '%'; horse.style.top = (Math.floor(cur / C) + .1) * 100 / R + '%'; };
      const enter = () => {
        upd();
        if (cur === exit) {
          if (got.length < 5) { toast(`白馬要帶著 5 位亡靈，才能離開迷宮。（現在 ${got.length} 位）`, 2200); return; }
          done = true; upd();
          if (got.every(g => g.target)) { SFX.ok(); toast('神明說：就是他們！', 1800); setTimeout(res, 1200); }
          else {
            SFX.bad();
            const wrong = got.filter(g => !g.target).length;
            game.modal('神明搖搖頭', el('div', {},
              el('p', { text: `帶回來的亡靈裡，有 ${wrong} 位不是畫像上的人。` }),
              el('p', { class: 'mono', text: '迷宮變了。再看一次畫像，重新找一次吧！' }),
              el('button', { class: 'btn red', text: '再來一次', onclick: e => { e.target.closest('.layer').remove(); attempt++; build(); } })));
          }
        }
      };
      const tryMove = to => {
        if (done || to === cur) return;
        const dx = to % C - cur % C, dy = Math.floor(to / C) - Math.floor(cur / C);
        const d = dx === 1 && !dy ? 'e' : dx === -1 && !dy ? 'w' : dy === 1 && !dx ? 's' : dy === -1 && !dx ? 'n' : null;
        if (!d || walls[cur][d]) return;
        cur = to; draw(); SFX.tick(); enter();
      };
      const cellAt = e => { const r = board.getBoundingClientRect(); const x = Math.floor((e.clientX - r.left) / r.width * C), y = Math.floor((e.clientY - r.top) / r.height * R); return x >= 0 && x < C && y >= 0 && y < R ? y * C + x : -1; };
      let drag = false;
      board.addEventListener('pointerdown', e => { drag = true; board.setPointerCapture(e.pointerId); const c = cellAt(e); if (c >= 0) tryMove(c); });
      board.addEventListener('pointermove', e => { if (!drag) return; const c = cellAt(e); if (c >= 0) tryMove(c); });
      board.addEventListener('pointerup', () => drag = false);
      draw(); upd();
      const arrows = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,54px)', gap: '6px' } });
      [['', 0], ['▲', -C], ['', 0], ['◀', -1], ['', 0], ['▶', 1], ['', 0], ['▼', C], ['', 0]].forEach(([t, d]) => arrows.append(t ? el('button', { class: 'btn small', text: t, onclick: () => tryMove(cur + d) }) : el('span')));
      body.append(el('button', { class: 'btn small gold', text: '看神明給的畫像', onclick: portrait }),
        el('div', { class: 'note', text: '拖著白馬在迷宮裡走。走到亡靈身上，按「帶走這位亡靈」才會帶走他（一次最多 5 位）。帶滿 5 位後，從「出口」離開，神明才會告訴你對不對。' }),
        cnt, bar, board, pickBtn, arrows);
    };
    build();
    setTimeout(portrait, 300);
  }),

  /* ---------- B05 放馬火的燈：記住亮的順序（每輪順序都不同） ---------- */
  simon: (body) => new Promise(res => {
    const lens = STORY.sideGames.simon.rounds;
    const scene = sceneBox('BG14');
    const lamps = [];
    const pos = [[15, 70], [32, 62], [50, 70], [68, 62], [85, 70], [50, 50]];
    pos.forEach(([x, y], i) => {
      const l = el('button', { style: { position: 'absolute', left: x + '%', top: y + '%', width: '15%', aspectRatio: '1', transform: 'translate(-50%,-50%)', borderRadius: '50%', border: '3px solid #f6d58a', background: 'radial-gradient(circle,#6b4a1e,#2a1a08)', boxShadow: '0 0 6px rgba(0,0,0,.6)', transition: 'all .15s', padding: 0 } });
      l.dataset.i = i; lamps.push(l); scene.append(l);
    });
    const msg = el('div', { class: 'counter', text: '準備好了就按「開始」' });
    const startBtn = el('button', { class: 'btn red small', text: '開始' });
    body.append(msg, scene, startBtn);
    const light = (i, on) => { const l = lamps[i]; l.style.background = on ? 'radial-gradient(circle,#fff6c8,#ffb43c 55%,#d2601a)' : 'radial-gradient(circle,#6b4a1e,#2a1a08)'; l.style.boxShadow = on ? '0 0 28px 10px #ffb43c' : '0 0 6px rgba(0,0,0,.6)'; };
    // 每一輪各自產生一組順序，三輪都不一樣
    const rnd = seeded(1225);
    const seqs = lens.map(n => { const q = []; while (q.length < n) { const v = Math.floor(rnd() * 6); if (q[q.length - 1] !== v) q.push(v); } return q; });
    let round = 0, input = [], accepting = false;
    const play = async () => {
      accepting = false; input = [];
      msg.textContent = `第 ${round + 1} 輪：仔細看燈亮的順序`;
      await wait(800);
      for (const i of seqs[round]) { light(i, true); SFX.tone(400 + i * 90, .3, 'triangle', .12); await wait(600); light(i, false); await wait(250); }
      msg.textContent = `第 ${round + 1} 輪：照順序點燈（${seqs[round].length} 盞）`; accepting = true;
    };
    lamps.forEach(l => l.onclick = () => {
      if (!accepting) return;
      const i = +l.dataset.i; light(i, true); setTimeout(() => light(i, false), 250); SFX.tone(400 + i * 90, .25, 'triangle', .12);
      input.push(i);
      if (seqs[round][input.length - 1] !== i) { accepting = false; SFX.bad(); msg.textContent = '順序不對，再看一次！'; setTimeout(play, 1300); return; }
      if (input.length === seqs[round].length) {
        accepting = false; round++; SFX.ok();
        if (round >= seqs.length) { msg.textContent = `${seqs.length} 輪都成功了！`; setTimeout(res, 900); }
        else { msg.textContent = '成功！下一輪的順序不一樣了'; setTimeout(play, 1400); }
      }
    });
    startBtn.onclick = () => { startBtn.remove(); play(); };
  }),

  /* ---------- B06 阿母的飯糰：找不同（好幾張） ---------- */
  diff: (body) => new Promise(res => {
    const rounds = STORY.sideGames.diff;
    let ri = 0;
    const play = () => {
      body.innerHTML = '';
      const G = rounds[ri];
      const a = sceneBox(G.a), b = sceneBox(G.b);
      [a, b].forEach(s => s.style.maxWidth = 'min(620px, 32vh)');
      const got = new Set();
      const cnt = el('div', { class: 'counter', text: `第 ${ri + 1} / ${rounds.length} 張　找到：0 / ${G.spots.length}` });
      const mark = (s, p) => s.append(el('div', { style: { position: 'absolute', left: p.x + '%', top: p.y + '%', width: p.r * 2 + '%', aspectRatio: '1', transform: 'translate(-50%,-50%)', border: '4px solid #d62a1a', borderRadius: '50%', pointerEvents: 'none' } }));
      const hit = (e, s) => {
        const r = s.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
        const near = p => p && Math.hypot(x - p.x, (y - p.y) * r.height / r.width) < p.r + 3;
        const k = G.spots.findIndex((p, i) => !got.has(i) && (near(p) || near(p.alt)));
        if (k < 0) { SFX.tick(); return; }
        got.add(k); SFX.pick(); [G.spots[k], G.spots[k].alt].forEach(p => { if (p) { mark(a, p); mark(b, p); } });
        cnt.textContent = `第 ${ri + 1} / ${rounds.length} 張　找到：${got.size} / ${G.spots.length}`;
        if (got.size === G.spots.length) setTimeout(() => { ri++; if (ri >= rounds.length) res(); else { SFX.bell(); play(); } }, 1000);
      };
      a.addEventListener('click', e => hit(e, a)); b.addEventListener('click', e => hit(e, b));
      body.append(cnt, el('div', { class: 'note', text: `一共 ${rounds.length} 張，這張找完 5 個，就會自動換下一張。上面是從前，下面是現在。` }), a, b);
    };
    play();
  }),

  /* ---------- B07 石敢當的臉：旋轉拼圖（三題） ---------- */
  rotate: (body) => new Promise(res => {
    const imgs = STORY.sideGames.rotate;
    const rnd = seeded(888);
    let ri = 0;
    const play = () => {
      body.innerHTML = '';
      const src = imgs[ri];
      const grid = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '3px', width: 'min(86vw, 380px)', aspectRatio: '1', background: '#3d2a18', padding: '3px', borderRadius: '6px' } });
      const rot = [];
      for (let k = 0; k < 9; k++) {
        rot.push(1 + Math.floor(rnd() * 3));
        const t = el('button', { style: { padding: 0, border: 0, backgroundImage: `url(${src})`, backgroundSize: '300% 300%', backgroundPosition: `${(k % 3) * 50}% ${Math.floor(k / 3) * 50}%`, transform: `rotate(${rot[k] * 90}deg)`, transition: 'transform .25s' } });
        t.onclick = () => {
          if (rot.every(r => r % 4 === 0)) return;
          rot[k]++; t.style.transform = `rotate(${rot[k] * 90}deg)`; SFX.tick();
          if (rot.every(r => r % 4 === 0)) { SFX.ok(); grid.classList.add('okFlash'); setTimeout(() => { ri++; if (ri >= imgs.length) res(); else { SFX.bell(); play(); } }, 1200); }
        };
        grid.append(t);
      }
      body.append(el('div', { class: 'counter', text: `第 ${ri + 1} / ${imgs.length} 題` }), grid);
    };
    play();
  }),

  /* ---------- B08 黑狗烏仔：黑暗中跟著腳印走 ---------- */
  tracks: (body) => new Promise(res => {
    const rnd = seeded(4086);
    const scene = sceneBox('BG03');
    scene.style.maxWidth = 'min(620px, 60vh)';
    const prints = el('canvas', { style: { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' } });
    const dark = el('canvas', { style: { position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' } });
    scene.append(prints);
    // 5 串腳印：起點在下方，終點是上方 5 叢草
    const N = 5;
    const sx = [12, 31, 50, 69, 88], ex = [10, 30, 50, 70, 90];
    const perm = [3, 0, 4, 1, 2];        // 第 i 個起點走到第 perm[i] 叢草
    const dogStart = 1;                   // 烏仔的狗屋在第 2 個起點
    const bushes = ex.map((x, i) => {
      const b = el('button', { style: { position: 'absolute', left: x + '%', top: '9%', width: '15%', aspectRatio: '1.3', transform: 'translate(-50%,-50%)', borderRadius: '50% 50% 40% 40%', background: 'radial-gradient(circle at 50% 70%, #2f4a22, #18290f)', border: '2px solid #4c6b33', zIndex: 3, padding: 0 } });
      b.onclick = () => pick(i); scene.append(b); return b;
    });
    const house = el('div', { text: '烏仔的狗屋', style: { position: 'absolute', left: sx[dogStart] + '%', top: '95%', transform: 'translate(-50%,-50%)', background: '#6d4525', color: '#f6e3bd', fontSize: '12px', padding: '2px 6px', borderRadius: '4px', zIndex: 3, fontFamily: 'var(--sans)', whiteSpace: 'nowrap' } });
    scene.append(dark, house);
    const paths = [];
    for (let i = 0; i < N; i++) {
      const c1 = 15 + rnd() * 70, c2 = 15 + rnd() * 70;
      paths.push([[sx[i], 92], [c1, 70], [c2, 35], [ex[perm[i]], 16]]);
    }
    const bez = (p, t) => { const u = 1 - t; return [0, 1].map(k => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); };
    let light = null;
    const drawAll = () => {
      const r = scene.getBoundingClientRect(); if (!r.width) return;
      [prints, dark].forEach(c => { c.width = r.width; c.height = r.height; });
      const g = prints.getContext('2d');
      const W = r.width, H = r.height;
      paths.forEach(p => {
        let prev = bez(p, 0), side = 1;
        for (let t = .02; t <= 1; t += .0035) {
          const q = bez(p, t);
          const dx = (q[0] - prev[0]) * W / 100, dy = (q[1] - prev[1]) * H / 100;
          if (Math.hypot(dx, dy) < W * .045) continue;
          const ang = Math.atan2(dy, dx);
          const ox = -Math.sin(ang) * side * W * .012, oy = Math.cos(ang) * side * W * .012; side = -side;
          paw(g, q[0] * W / 100 + ox, q[1] * H / 100 + oy, ang, W * .011);
          prev = q;
        }
      });
      const d = dark.getContext('2d');
      d.fillStyle = 'rgba(2,3,8,.975)'; d.fillRect(0, 0, W, H);
      if (light) {
        d.globalCompositeOperation = 'destination-out';
        const gr = d.createRadialGradient(light[0], light[1], 8, light[0], light[1], W * .13);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.7, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = gr; d.beginPath(); d.arc(light[0], light[1], W * .13, 0, 7); d.fill();
        d.globalCompositeOperation = 'source-over';
      }
    };
    function paw(g, x, y, ang, s) {
      g.save(); g.translate(x, y); g.rotate(ang + Math.PI / 2); g.fillStyle = 'rgba(232,212,168,.92)'; g.strokeStyle = 'rgba(40,25,10,.8)'; g.lineWidth = 1;
      g.beginPath(); g.ellipse(0, s * .3, s * .75, s * .6, 0, 0, 7); g.fill();
      [[-.75, -.55], [-.27, -1], [.27, -1], [.75, -.55]].forEach(([a, b]) => { g.beginPath(); g.ellipse(a * s, b * s, s * .27, s * .33, 0, 0, 7); g.fill(); });
      g.restore();
    }
    const at = e => { const r = dark.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    dark.addEventListener('pointerdown', e => { dark.setPointerCapture(e.pointerId); light = at(e); drawAll(); });
    dark.addEventListener('pointermove', e => { light = at(e); drawAll(); });
    let solved = false;
    const pick = i => {
      if (solved) return;
      if (i === perm[dogStart]) {
        solved = true; SFX.ok();
        const dog = el('img', { src: A.ch('CH09'), style: { position: 'absolute', left: ex[i] + '%', top: '13%', width: '18%', transform: 'translate(-50%,-50%)', zIndex: 4 } });
        scene.append(dog); dark.style.transition = 'opacity 1s'; dark.style.opacity = .25;
        setTimeout(res, 1600);
      } else {
        SFX.bad();
        const who = ['一隻野貓', '一隻刺蝟', '隔壁的老黃狗', '一隻青蛙', '空空的，什麼都沒有'][i];
        toast(`草叢裡是${who}……不是烏仔。`, 2000);
      }
    };
    body.append(el('div', { class: 'note', text: '用手指在畫面上移動，就像拿著手電筒。從「烏仔的狗屋」開始，跟著牠的腳印走，再點牠躲的那一叢草。' }), scene);
    setTimeout(drawAll, 60);
    window.addEventListener('resize', drawAll);
  })
};

/* ---------- 亡靈的臉（程式畫） ---------- */
function ghostFace(f, size) {
  const skin = ['#f6e2cc', '#d8a06c', '#8a5634'][f.skin];
  const hairC = '#2a1c12';
  let hair = '', top = '';
  if (f.hair === 1) hair = `<path d="M24 46 Q24 18 50 18 Q76 18 76 46 L70 40 Q50 30 30 40 Z" fill="${hairC}"/>`;                     // 西瓜皮
  if (f.hair === 2) hair = `<circle cx="50" cy="14" r="9" fill="${hairC}"/><path d="M26 42 Q28 20 50 20 Q72 20 74 42 Q60 30 26 42Z" fill="${hairC}"/>`; // 綁髻
  if (f.hair === 3) top = `<path d="M8 34 L50 6 L92 34 Q50 40 8 34Z" fill="#c9a24e" stroke="#6b4c18" stroke-width="2"/>`;        // 斗笠
  if (f.hair === 4) hair = `<path d="M26 42 Q28 20 50 20 Q72 20 74 42 Q60 30 26 42Z" fill="${hairC}"/><path d="M24 44 Q16 62 22 76" stroke="${hairC}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M76 44 Q84 62 78 76" stroke="${hairC}" stroke-width="6" fill="none" stroke-linecap="round"/>`; // 兩條辮子
  const eyes = [
    `<circle cx="40" cy="50" r="3.5" fill="#1a1a1a"/><circle cx="60" cy="50" r="3.5" fill="#1a1a1a"/>`,
    `<path d="M35 51 Q40 46 45 51 M55 51 Q60 46 65 51" stroke="#1a1a1a" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
    `<circle cx="40" cy="50" r="6.5" fill="#fff" stroke="#1a1a1a" stroke-width="2"/><circle cx="40" cy="51" r="3" fill="#1a1a1a"/><circle cx="60" cy="50" r="6.5" fill="#fff" stroke="#1a1a1a" stroke-width="2"/><circle cx="60" cy="51" r="3" fill="#1a1a1a"/>`
  ][f.eye];
  const mouth = [
    `<path d="M42 64 Q50 71 58 64" stroke="#5a1a10" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
    `<path d="M43 66 L57 66" stroke="#5a1a10" stroke-width="2.6" stroke-linecap="round"/>`,
    `<ellipse cx="50" cy="66" rx="4.5" ry="5.5" fill="#5a1a10"/>`
  ][f.mouth];
  const mark = [
    '',
    `<circle cx="32" cy="60" r="5" fill="#e0606a" opacity=".7"/><circle cx="68" cy="60" r="5" fill="#e0606a" opacity=".7"/>`,
    `<circle cx="64" cy="60" r="2.6" fill="#1a1a1a"/>`
  ][f.mark];
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}">
    <path d="M28 60 Q22 96 34 92 Q42 98 50 92 Q58 98 66 92 Q78 96 72 60Z" fill="rgba(200,225,255,.85)" stroke="#8fb3d9" stroke-width="2"/>
    <circle cx="50" cy="48" r="25" fill="${skin}" stroke="#3a2a1a" stroke-width="2.2"/>
    ${hair}${top}${eyes}${mouth}${mark}</svg>`;
}
