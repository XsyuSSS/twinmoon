/* 每一個謎題的互動。PUZZLES[id](ctx) 回傳 Promise，解開就 resolve。
   ctx = { body, head, game }  —— body 是謎題的內容區 */

function sceneBox(imgId, opts = {}) {
  const box = el('div', { class: 'scene' + (imgId === 'BG09' ? ' land' : '') });
  const img = el('img', { class: 'base' + (opts.tint ? ' tint' : ''), src: opts.src || A.bg(imgId), alt: '' });
  box.append(img);
  return box;
}

const PUZZLES = {

  /* ---------- Q01 石匠的家：找碎片 → 拼日記 ---------- */
  'Q01': async ({ body, game, setIntro }) => {
    const P = STORY.puzzles.Q01;
    const st = game.pz('Q01');                     // 存在 state 裡的進度
    st.found = st.found || [];
    const scene = sceneBox('BG02');
    const counter = el('div', { class: 'counter' });
    const upd = () => counter.textContent = `日記碎片：${st.found.length} / ${P.spots.length}`;
    P.spots.forEach((s, i) => {
      if (st.found.includes(s.id)) return;
      const shard = el('div', { class: 'shard', style: { left: s.x + '%', top: s.y + '%', '--r': (i * 37 % 50 - 25) + 'deg', '--d': (i * .7) + 's', backgroundPosition: `${(i % 3) * 50}% ${(i % 2) * 70}%` } });
      const hit = el('button', { class: 'spot', style: { left: s.x + '%', top: s.y + '%' }, 'aria-label': s.name });
      hit.onclick = () => { if (st.found.includes(s.id)) return; st.found.push(s.id); game.save(); SFX.pick(); shard.classList.add('found'); hit.remove(); toast(`在「${s.name}」找到一片日記碎片！`); upd(); check(); };
      scene.append(shard, hit);
    });
    // 小鏡子
    if (!game.hasItem('mirror') && !st.mirror) {
      const m = el('img', { class: 'mirrorImg', src: A.ob('OB04'), style: { left: P.mirror.x + '%', top: P.mirror.y + '%' } });
      const hit = el('button', { class: 'spot', style: { left: P.mirror.x + '%', top: P.mirror.y + '%', width: '10%' }, 'aria-label': '梳妝台' });
      hit.onclick = () => { st.mirror = true; game.addItem('mirror'); SFX.pick(); m.remove(); hit.remove(); toast('在梳妝台撿到「小鏡子」，放進道具欄了。'); };
      scene.append(m, hit);
    }
    upd();
    body.append(counter, scene);
    let done;
    const finished = new Promise(r => done = r);
    function check() { if (st.found.length >= P.spots.length) setTimeout(() => done(), 700); }
    check();
    await finished;

    // ---- 拼圖 ----
    body.innerHTML = '';
    setIntro('6 片碎片都找到了！把碎片拖進框框裡，拼回日記。（也可以點一片，再點框框的位置）');
    const img = await makeDiaryCover();
    const jig = el('div', { class: 'jig' });
    const tray = el('div', { class: 'tray' });
    const slots = [];
    for (let k = 0; k < 6; k++) { const s = el('div', { class: 'slot' }); s.dataset.k = k; slots.push(s); jig.append(s); }
    body.append(el('div', { class: 'note', text: '拼圖框' }), jig, el('div', { class: 'note', text: '碎片' }), tray);
    let selected = null, placed = 0;
    const order = [3, 0, 5, 1, 4, 2];
    let resolveJig; const jigDone = new Promise(r => resolveJig = r);
    order.forEach(k => {
      const p = el('div', { class: 'piece' });
      p.style.backgroundImage = `url(${img})`;
      p.style.backgroundSize = '200% 300%';
      p.style.backgroundPosition = `${(k % 2) * 100}% ${Math.floor(k / 2) * 50}%`;
      p.dataset.k = k;
      const place = (slot) => {
        if (!slot || slot.dataset.k != k || slot.dataset.filled) { SFX.bad(); toast('這片好像不是放這裡。', 1500); return false; }
        slot.dataset.filled = 1; p.remove(); p.className = 'piece placed';
        Object.assign(p.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' });
        slot.style.position = 'relative'; slot.append(p); SFX.pick(); placed++;
        if (placed === 6) { SFX.ok(); jig.classList.add('okFlash'); setTimeout(resolveJig, 1000); }
        return true;
      };
      p._place = place;
      draggable(p, {
        targets: () => slots,
        onDrop: (t) => place(t),
        onTap: () => { if (selected) selected.classList.remove('sel'); selected = p; p.classList.add('sel'); }
      });
      tray.append(p);
    });
    slots.forEach(s => s.addEventListener('click', () => { if (selected && selected._place(s)) selected = null; }));
    await jigDone;
  },

  /* ---------- Q01-2 日記的封印 ---------- */
  'Q01-2': async ({ body, game }) => {
    const P = STORY.puzzles['Q01-2'];
    const img = await makeDiaryCover();
    const seal = el('img', { class: 'seal', src: A.ob('Q01-2') });
    const box = el('div', { class: 'sealBox' }, el('img', { class: 'paper', src: img }), seal);
    body.append(box);
    await dialQuestion(body, 4, LETTERS, P.answer, '解開封印');
    seal.classList.add('gone'); SFX.bell();
    await wait(1300);
    await game.openDiary(true);
    game.addItem('diary');
  },

  /* ---------- Q01-3 雞鴨不見了幾天 ---------- */
  'Q01-3': async ({ body, game }) => {
    const P = STORY.puzzles['Q01-3'];
    body.append(el('div', { class: 'qText', style: { color: '#ffe7b0' }, text: P.question }));
    body.append(el('button', { class: 'btn small', text: '再翻一次日記', onclick: () => game.openDiary(false) }));
    await dialQuestion(body, 1, DIGITS, P.answer);
  },

  /* ---------- Q02 古戰場的記憶石 ---------- */
  'Q02': async ({ body, game }) => {
    const P = STORY.puzzles.Q02;
    const st = game.pz('Q02'); st.seen = st.seen || [];
    const scene = sceneBox('BG04', { tint: true });
    const got = el('div', { class: 'parts' });
    const draw = () => {
      got.innerHTML = '';
      [1, 2, 3, 4].forEach(n => {
        const s = P.stones.find(x => x.n === n);
        const c = el('div', { class: 'part', style: { flexDirection: 'column', width: '70px', height: '86px', fontSize: '16px' } });
        c.innerHTML = st.seen.includes(n) ? `<div style="height:48px">${pigpenSVG(s.letter, 48)}</div><b>${n}</b>` : `<div style="height:48px;font-size:30px;color:#aaa">？</div><b>${n}</b>`;
        got.append(c);
      });
    };
    P.stones.forEach(s => {
      const im = el('img', { class: 'stoneImg', src: A.ob('OB02'), style: { left: s.x + '%', top: s.y + '%' } });
      const hit = el('button', { class: 'spot', style: { left: s.x + '%', top: s.y + '%', width: '18%' } });
      hit.onclick = () => {
        SFX.pick();
        if (!st.seen.includes(s.n)) { st.seen.push(s.n); game.save(); draw(); }
        game.modal('記憶石', el('div', { style: { textAlign: 'center' } },
          el('div', { html: pigpenSVG(s.letter, 140) }),
          el('div', { style: { fontSize: '40px', fontWeight: 700 }, text: s.n }),
          el('p', { class: 'mono', text: '石頭上浮現了一個符號，和一個數字。' })));
      };
      scene.append(im, hit);
    });
    draw();
    body.append(scene, el('div', { class: 'note', text: '找到的符號（照數字排好）' }), got,
      el('button', { class: 'btn small', text: '打開豬圈密碼表', onclick: () => game.openClues('tables') }));
    await dialQuestion(body, 4, LETTERS, P.answer);
  },

  /* ---------- Q02-2 口袋裡的紙條（組字） ---------- */
  'Q02-2': async ({ body }) => {
    const P = STORY.puzzles['Q02-2'];
    return composeOne(body, P.riddle, P.parts, P.need, P.result);
  },

  /* ---------- Q03 稻草人的燈 ---------- */
  'Q03': async ({ body, game }) => {
    const P = STORY.puzzles.Q03;
    const scene = sceneBox('BG03');
    body.append(scene,
      el('div', { class: 'note', text: '燈籠上的密碼，由上往下讀是一組；一共有四組，由左到右排。' }),
      el('button', { class: 'btn small', text: '打開摩斯表', onclick: () => game.openClues('tables') }));
    await dialQuestion(body, 4, DIGITS, P.answer);
  },

  /* ---------- Q04 六十年前的花圃（疊圖滑桿） ---------- */
  'Q04': async ({ body, game }) => {
    const P = STORY.puzzles.Q04;
    const scene = el('div', { class: 'scene land' });
    const now = el('img', { class: 'base tint', src: 'assets/bg/PH06.jpg', alt: '' });
    now.onerror = () => { now.onerror = null; now.src = A.bg('BG09'); now.style.filter = 'grayscale(var(--gray)) brightness(1.35) saturate(.5) sepia(.25)'; scene.append(el('div', { class: 'ph-missing', text: 'PH06 照片待補' })); };
    const past = el('img', { class: 'overlay2 tint', src: A.bg('BG09'), style: { opacity: 0 } });
    scene.append(now, past);
    const prints = P.prints.map(p => { const e = el('div', { class: 'print', text: p.sym, style: { left: p.x + '%', top: p.y + '%', opacity: 0 } }); scene.append(e); return e; });
    const stone = el('button', { class: 'carved', style: { left: P.stone.x + '%', top: P.stone.y + '%', opacity: 0, pointerEvents: 'none' }, 'aria-label': '石頭' });
    stone.onclick = () => { SFX.pick(); game.modal('田埂邊的石頭', el('div', { style: { textAlign: 'center', fontSize: '26px', fontWeight: 700, whiteSpace: 'pre-line', lineHeight: 1.9, padding: '16px', background: 'radial-gradient(circle,#cfc8b8,#8d877a)', borderRadius: '40% 45% 38% 50%', color: '#2b241a' }, text: P.stone.text })); };
    scene.append(stone);
    const slider = el('input', { type: 'range', min: 0, max: 100, value: 0, class: 'slider' });
    slider.oninput = () => {
      const v = slider.value / 100;
      past.style.opacity = v;
      prints.forEach(e => e.style.opacity = Math.max(0, (v - .55) / .45));
      stone.style.opacity = Math.max(0, (v - .7) / .3);
      stone.style.pointerEvents = v > .7 ? 'auto' : 'none';
    };
    body.append(scene, slider, el('div', { class: 'sliderLbl' }, el('span', { text: '現在' }), el('span', { text: '六十年前' })),
      el('div', { class: 'note', text: '蹄印從入口往內走，照順序查卦名，再換成數字。' }),
      el('button', { class: 'btn small', text: '打開八卦表', onclick: () => game.openClues('tables') }));
    await dialQuestion(body, 4, DIGITS, P.answer);
  },

  /* ---------- Q05 被拆散的字 ---------- */
  'Q05': async ({ body, game, setIntro }) => {
    const P = STORY.puzzles.Q05;
    const scene = sceneBox('BG10');
    const hit = el('button', { class: 'spot', style: { left: '36%', top: '30%', width: '24%', boxShadow: '0 0 0 3px rgba(255,220,140,.9), 0 0 24px rgba(255,220,140,.9)', borderRadius: '6px', animation: 'pulseRing 1.8s infinite' } });
    scene.append(hit);
    body.append(scene, el('div', { class: 'note', text: '桌板上貼著一張紙條，點點看。' }));
    await new Promise(r => hit.onclick = r);
    SFX.pick();
    body.innerHTML = '';
    setIntro(P.intro);
    await composeTwo(body, game, P);
  },

  /* ---------- Q06 我答應過的事（注音） ---------- */
  'Q06': async ({ body, game }) => {
    const P = STORY.puzzles.Q06;
    const st = game.pz('Q06'); st.signs = st.signs || [];
    const scene = sceneBox('BG09', { tint: true });
    const cnt = el('div', { class: 'counter' });
    const upd = () => cnt.textContent = `找到的木牌：${st.signs.length} / ${P.signs.length}`;
    P.signs.forEach((s, i) => {
      const b = el('button', { class: 'sign', style: { left: s.x + '%', top: s.y + '%', '--r': (i ? 7 : -8) + 'deg' }, text: P.sign });
      b.onclick = () => {
        SFX.pick();
        if (!st.signs.includes(i)) { st.signs.push(i); game.save(); upd(); }
        game.modal('木牌', el('div', {}, el('div', { class: 'bigSign', text: P.sign }), el('p', { class: 'mono', text: '數字對照「線索本」的注音表。' })));
      };
      scene.append(b);
    });
    upd();
    body.append(cnt, scene, el('button', { class: 'btn small', text: '打開注音表', onclick: () => game.openClues('tables') }));
    // 拼字盤
    const out = el('div', { class: 'zyOut' });
    const sent = el('div', { class: 'sentence', style: { color: '#ffe7b0' } });
    const blank = el('span', { text: '＿＿', style: { color: '#fff', minWidth: '2.2em' } });
    sent.append(P.sentence.replace('＿＿', ''), blank);
    let seq = [];
    const render = () => out.textContent = seq.join('') || ' ';
    const pad = el('div', { class: 'zyPad' });
    ZHUYIN.forEach(z => pad.append(el('button', { text: z, onclick: () => { seq.push(z); SFX.tick(); render(); } })));
    ['ˊ', 'ˇ', 'ˋ', '˙'].forEach(z => pad.append(el('button', { class: 'tone', text: z, onclick: () => { seq.push(z); SFX.tick(); render(); } })));
    pad.append(el('button', { class: 'wide', text: '⌫ 刪除', onclick: () => { seq.pop(); render(); } }));
    pad.append(el('button', { class: 'wide', text: '清除', onclick: () => { seq = []; render(); } }));
    const msg = el('div', { class: 'result' });
    render();
    let ok; const solved = new Promise(r => ok = r);
    const okBtn = el('button', { class: 'btn red small', text: '確認', onclick: () => {
      if (norm(seq.join('')) === norm(P.answer)) { SFX.ok(); blank.textContent = P.result; blank.style.color = '#ffd27a'; msg.className = 'result good'; msg.textContent = '答對了！'; okBtn.disabled = true; setTimeout(ok, 1400); }
      else { SFX.bad(); out.classList.remove('shake'); void out.offsetWidth; out.classList.add('shake'); msg.className = 'result bad'; msg.textContent = '好像不對，再想想看。'; }
    } });
    body.append(sent, out, pad, okBtn, msg);
    await solved;
  },

  /* ---------- Q08 東邊的祭煞四寶 ---------- */
  'Q08': async ({ body, game, setIntro }) => {
    const P = STORY.puzzles.Q08;
    const mine = P.team[game.state.team];
    const st = game.pz('Q08'); st.done = st.done || [];
    let allDone;
    const finished = new Promise(r => allDone = r);
    const map = el('div', { class: 'mapBox' }, el('img', { src: 'assets/ui/oldmap.webp', alt: '祭煞四寶古地圖' }));
    const status = el('div', { class: 'counter' });
    const refresh = () => {
      status.textContent = `你們找到的寶物：${mine.filter(k => st.done.includes(k)).length} / 2`;
      map.querySelectorAll('.treasure').forEach(b => b.classList.toggle('done', st.done.includes(b.dataset.k)));
    };
    Object.entries(P.treasures).forEach(([k, t]) => {
      const isMine = mine.includes(k);
      const b = el('button', { class: 'treasure' + (isMine ? '' : ' other'), style: { left: t.x + '%', top: t.y + '%' } }, el('span', { class: 'lab', text: isMine ? t.name : `${t.name}（另一組）` }));
      b.dataset.k = k;
      b.onclick = () => isMine ? openT(k) : toast(`「${t.name}」是另一組要找的寶物。`);
      if (!isMine) b.querySelector('.lab').textContent = '另一組';
      map.append(b);
    });
    // 座標輸入
    const coord = el('input', { type: 'text', placeholder: '輸入紙本地圖上的座標，例如 A1', autocapitalize: 'characters', autocomplete: 'off' });
    const go = () => {
      const v = norm(coord.value);
      const hitK = Object.keys(P.treasures).find(k => P.treasures[k].code.some(c => norm(c) === v));
      if (!hitK) { SFX.bad(); toast('這個座標什麼都沒有……再看看地圖。'); return; }
      coord.value = '';
      if (!mine.includes(hitK)) { toast(`「${P.treasures[hitK].name}」是另一組要找的寶物。`); return; }
      openT(hitK);
    };
    coord.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    const scroller = el('div', { class: 'mapScroll' }, map);
    body.append(status, el('div', { class: 'note', text: '地圖可以左右滑動。發光的圈圈是你們要找的寶物。' }), scroller, el('div', { class: 'inRow' }, coord, el('button', { class: 'btn small', text: '查詢', onclick: go })));
    refresh();
    setTimeout(() => { scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2; }, 300);

    function openT(k) {
      const t = P.treasures[k];
      game.hintSource = { title: t.name, hints: t.hints };
      const box = el('div', {});
      box.append(el('img', { class: 'pzImg', src: A.ob(t.img) }), el('div', { class: 'qText', text: t.q }));
      if (st.done.includes(k)) {
        box.append(el('div', { class: 'hintBox', text: t.found }));
        game.modal(t.name, box);
        return;
      }
      const close = game.modal(t.name, box, () => { game.hintSource = null; });
      textQuestion(box, t.answer, '輸入答案').then(() => {
        st.done.push(k); game.addItem(k); game.save(); refresh(); SFX.bell();
        box.append(el('div', { class: 'hintBox', style: { fontSize: '19px', fontWeight: 700 }, text: t.found }));
        if (mine.every(m => st.done.includes(m))) setTimeout(() => { close(); allDone(); }, 2600);
      });
    }
    if (mine.every(m => st.done.includes(m))) allDone();
    await finished;
    game.hintSource = null;
    body.innerHTML = '';
    setIntro(P.wait);
    body.append(el('img', { class: 'pzImg', src: A.bg('BG06a'), style: { maxWidth: '360px' } }),
      el('div', { class: 'note', text: P.gate.text }));
    await textQuestion(body, P.gate.answers, '輸入那一句話', () => game.openTeacher());
  }
};

/* ---------- 日記封面：OB01 舊紙＋第一頁淡淡的字 ---------- */
let _cover;
function makeDiaryCover() {
  if (_cover) return Promise.resolve(_cover);
  return new Promise(res => {
    const im = new Image();
    im.onload = () => {
      const W = 600, H = 900, c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      g.drawImage(im, 0, 0, W, H);
      g.fillStyle = 'rgba(42,28,16,.85)';
      g.font = 'bold 54px "Noto Serif TC","Songti TC","PMingLiU",serif';
      g.textAlign = 'center'; g.fillText('日　記', W / 2, 130);
      g.font = '30px "Noto Serif TC","Songti TC","PMingLiU",serif'; g.textAlign = 'left';
      const lines = STORY.diary[0].join('').replace(/\*/g, '');
      let x = 60, y = 220, line = '';
      g.fillStyle = 'rgba(42,28,16,.55)';
      for (const ch of lines) {
        if (g.measureText(line + ch).width > W - 120) { g.fillText(line, x, y); y += 52; line = ''; if (y > H - 60) break; }
        line += ch;
      }
      if (y <= H - 60) g.fillText(line, x, y);
      _cover = c.toDataURL('image/jpeg', .85);
      res(_cover);
    };
    im.src = 'assets/ob/OB01-paper.jpg';
  });
}

/* ---------- 組一個字（Q02-2） ---------- */
function composeOne(body, riddle, parts, need, result) {
  return new Promise(res => {
    const frame = el('div', { class: 'frame big' });
    const tray = el('div', { class: 'parts' });
    const msg = el('div', { class: 'result' });
    const note = el('div', { class: 'paperNote' }, el('div', { class: 'riddle', text: riddle }), frame);
    let inFrame = [];
    const checkIt = () => {
      if (inFrame.length < need.length) { msg.textContent = ''; return; }
      const a = inFrame.map(p => p.dataset.p).sort().join(''), b = need.slice().sort().join('');
      if (a === b) {
        SFX.ok(); frame.innerHTML = ''; frame.append(el('div', { class: 'char', text: result }));
        msg.className = 'result good'; msg.textContent = `組出來了：「${result}」`; setTimeout(res, 1600);
      } else { SFX.bad(); frame.classList.remove('shake'); void frame.offsetWidth; frame.classList.add('shake'); msg.className = 'result bad'; msg.textContent = '好像不太對，點字框裡的部件可以拿出來。'; }
    };
    const toFrame = p => { if (inFrame.includes(p)) return; if (inFrame.length >= need.length) { toast('字框滿了，先拿出一個部件。', 1500); return; } p.classList.remove('sel'); frame.append(p); inFrame.push(p); SFX.tick(); checkIt(); };
    const toTray = p => { inFrame = inFrame.filter(x => x !== p); tray.append(p); msg.textContent = ''; };
    parts.forEach(t => {
      const p = el('div', { class: 'part', html: partHTML(t) }); p.dataset.p = t;
      draggable(p, { targets: () => [frame], onDrop: h => { if (h) toFrame(p); else if (inFrame.includes(p)) toTray(p); }, onTap: () => inFrame.includes(p) ? toTray(p) : toFrame(p) });
      tray.append(p);
    });
    body.append(note, el('div', { class: 'note', text: '把部件拖進字框（或點一下部件）' }), tray, msg);
  });
}

/* ---------- 組兩個字（Q05） ---------- */
function composeTwo(body, game, P) {
  return new Promise(res => {
    const boxes = P.boxes.map(() => el('div', { class: 'frame' }));
    const state = P.boxes.map(() => []);
    const done = P.boxes.map(() => false);
    const sentence = el('div', { class: 'sentence' }, boxes[0], P.sentence[1], boxes[1]);
    const note = el('div', { class: 'paperNote' }, sentence);
    const tray = el('div', { class: 'parts' });
    const msg = el('div', { class: 'result' });
    const all = {};
    const checkBox = (i) => {
      const need = P.boxes[i].need;
      if (state[i].length < need.length) return;
      const a = state[i].map(p => p.dataset.p).sort().join(''), b = need.slice().sort().join('');
      if (a === b) {
        done[i] = true; SFX.ok(); boxes[i].innerHTML = ''; boxes[i].classList.remove('mirror');
        boxes[i].append(el('div', { class: 'char', text: P.boxes[i].result }));
        if (done.every(Boolean)) { msg.className = 'result good'; msg.textContent = `「${P.boxes[0].result}${P.sentence[1]}${P.boxes[1].result}」`; setTimeout(res, 2200); }
      } else { SFX.bad(); boxes[i].classList.remove('shake'); void boxes[i].offsetWidth; boxes[i].classList.add('shake'); msg.className = 'result bad'; msg.textContent = '這個字好像組不起來，點字框裡的部件可以拿出來。'; }
    };
    const put = (p, i) => {
      if (done[i]) return;
      const from = state.findIndex(s => s.includes(p)); if (from === i) return;
      if (from >= 0) state[from] = state[from].filter(x => x !== p);
      if (state[i].length >= P.boxes[i].need.length) { toast('這個字框滿了，先拿出一個部件。', 1500); return; }
      p.classList.remove('sel'); p.classList.add('in'); boxes[i].append(p); state[i].push(p); SFX.tick(); msg.textContent = ''; checkBox(i);
    };
    const back = p => { const f = state.findIndex(s => s.includes(p)); if (f >= 0 && done[f]) return; if (f >= 0) state[f] = state[f].filter(x => x !== p); tray.append(p); };
    let selected = null;
    P.parts.forEach(t => {
      const p = el('div', { class: 'part', html: partHTML(t) }); p.dataset.p = t; all[t] = p;
      draggable(p, {
        targets: () => boxes,
        onDrop: h => { if (h) put(p, boxes.indexOf(h)); else back(p); },
        onTap: () => { if (state.some(s => s.includes(p))) { back(p); return; } if (selected) selected.classList.remove('sel'); selected = p; p.classList.add('sel'); }
      });
      tray.append(p);
    });
    boxes.forEach((b, i) => b.addEventListener('click', e => { if (selected && e.target === b) { put(selected, i); selected = null; } }));
    body.append(note, el('div', { class: 'note', text: '把部件拖進空格（或先點部件、再點空格）' }), tray, msg);
    if (game.hasItem('mirror')) {
      const mb = el('button', { class: 'btn small', text: '拿出「小鏡子」照照看', onclick: () => {
        mb.remove(); SFX.bell();
        ['⺌', '冖'].forEach(t => put(all[t], 1));
        boxes[1].classList.add('mirror');
        game.dropItem('mirror');
        toast('鏡子裡，「當」的上半部組好了！小鏡子用完了，從道具欄消失。', 3600);
      } });
      body.append(mb);
    }
  });
}
