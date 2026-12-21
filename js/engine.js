/* 雙子月圓夜｜遊戲引擎 */
const SAVE_KEY = 'twinmoon-save-v1';
const APP_VERSION = '第 6 版（12/21 晚上）';

const Game = {
  state: null,
  waitScan: null,          // 正在等哪一個 QR 代碼
  activePuzzle: null,      // 目前打開的謎題編號
  hintSource: null,        // Q08 裡的寶物提示
  runToken: 0,

  /* ---------- 存檔 ---------- */
  fresh() { return { team: null, page: '共-00', step: 0, clues: [], items: [], gray: 0, swapped: false, puzzles: {}, hintsSeen: {}, bg: null, sprite: null, side: { done: {}, intel: {}, adj: 0, seen: 0 } }; },
  load() {
    try { this.state = Object.assign(this.fresh(), JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); }
    catch (e) { this.state = this.fresh(); }
    this.state.side = Object.assign({ done: {}, intel: {}, adj: 0, seen: 0 }, this.state.side || {});
  },
  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.state)); } catch (e) { } },
  pz(id) { return this.state.puzzles[id] = this.state.puzzles[id] || {}; },

  /* ---------- 開始 ---------- */
  init() {
    this.load();
    document.querySelectorAll('#nav button').forEach(b => b.onclick = () => this.nav(b.dataset.nav));
    // 右上角頁碼點 5 下 → 老師後台
    this.tapTeacher($('#pageCode'));
    window.addEventListener('hashchange', () => this.checkHash());
    this.applyLook();
    this.run();
    setTimeout(() => this.checkHash(), 500);
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      // 有新版時，自動換成新版並重新整理一次
      const hadController = !!navigator.serviceWorker.controller;
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { });
    }
  },

  /* 連點 5 下打開老師後台 */
  tapTeacher(node) {
    let taps = 0, tt;
    node.addEventListener('click', () => { taps++; clearTimeout(tt); tt = setTimeout(() => taps = 0, 2500); if (taps >= 5) { taps = 0; this.askTeacher(); } });
  },

  /* 用手機相機掃 QR 會開啟 …#qr=5101 */
  checkHash() {
    const m = location.hash.match(/qr=(\d{4})/);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    this.handleCode(m[1]);
  },

  applyLook() {
    const s = this.state;
    document.documentElement.style.setProperty('--gray', s.team === 'yin' ? s.gray : 0);
    const tag = $('#teamTag');
    if (s.team) {
      const T = STORY.teams[s.team];
      tag.className = s.team;
      tag.innerHTML = `${T.name}｜<span class="role">${s.swapped ? T.roleAfter : T.role}</span>`;
    } else tag.className = 'hidden';
    if (s.bg) this.setBg(s.bg, true);
    this.setSprite(s.sprite, true);
  },

  setBg(id, instant) {
    this.state.bg = id;
    const img = $('#bg');
    if (img.dataset.id === id) return;
    img.dataset.id = id;
    if (instant) { img.src = A.bg(id); return; }
    img.style.opacity = 0;
    setTimeout(() => { img.src = A.bg(id); img.onload = () => img.style.opacity = 1; setTimeout(() => img.style.opacity = 1, 400); }, 250);
  },
  setSprite(id) {
    this.state.sprite = id;
    const sp = $('#sprite');
    if (!id) { sp.style.opacity = 0; sp.dataset.id = ''; return; }
    if (sp.dataset.id === id) { sp.style.opacity = 1; return; }
    sp.dataset.id = id;
    sp.classList.toggle('ghost', id.startsWith('CH04'));
    sp.style.opacity = 0;
    sp.onload = () => sp.style.opacity = 1;
    sp.onerror = () => { sp.style.opacity = 0; };
    sp.src = A.ch(id);
  },

  /* ---------- 執行劇本 ---------- */
  async run() {
    const token = ++this.runToken;
    while (token === this.runToken) {
      const s = this.state;
      const page = STORY.pages[s.page];
      if (!page) { toast('找不到頁面 ' + s.page); return; }
      $('#pageCode').textContent = s.page;
      if (s.step >= page.steps.length) { s.step = page.steps.length - 1; }
      if (s.step === 0) this.checkNewSide();
      const step = page.steps[s.step];
      const jumped = await this.exec(step, token);
      if (token !== this.runToken) return;
      if (!jumped) s.step++;
      this.save();
    }
  },

  goto(page) {
    this.state.page = page; this.state.step = 0; this.save();
  },

  clearUI() {
    $('#dialog').className = 'empty'; $('#dialog').innerHTML = '';
    $('#choices').innerHTML = ''; $('#choices').className = '';
    document.querySelectorAll('.titleScreen,.endScreen').forEach(e => e.remove());
  },

  /* 回傳 true 代表已經跳頁 */
  async exec(st, token) {
    switch (st.t) {
      case 'bg': this.setBg(st.id); return;
      case 'ch': this.setSprite(st.id); return;
      case 'color': this.state.gray = st.v; this.applyLook(); return;
      case 'go': this.goto(st.page); return true;
      case 'clue': this.addClue(st.n); await wait(300); return;
      case 'item': this.addItem(st.id); return;
      case 'drop': this.dropItem(st.id); return;
      case 'say': case 'narr': case 'you': case 'they': case 'all':
        if (st.sprite) this.setSprite(st.sprite);
        return this.dialog(st, token);
      case 'btn': await this.buttons([[st.label]]); return;
      case 'choice': {
        const r = await this.buttons(st.opts);
        if (r && r[1]) { this.goto(r[1]); return true; }
        return;
      }
      case 'title': return this.titleScreen();
      case 'team': {
        this.clearUI();
        const r = await this.buttons([[STORY.teams.yang.tag, 'yang', 'red'], [STORY.teams.yin.tag, 'yin', 'blue']]);
        this.state.team = r[1];
        this.state.gray = r[1] === 'yin' ? 1 : 0;
        this.applyLook();
        this.goto(STORY.teams[r[1]].start);
        return true;
      }
      case 'video': return this.playVideo(st.id, st.caption);
      case 'scan': return this.scanStep(st);
      case 'puzzle': return this.runPuzzle(st.id);
      case 'select': return this.runSelect(st.id);
      case 'final': return this.runFinal();
      case 'show': return this.showImage(st.id, st.caption);
      case 'gate': {
        this.clearUI();
        const c = $('#choices'); c.className = 'over';
        const card = el('div', { class: 'goCard' }, el('div', { class: 'where', text: st.text }));
        c.append(card);
        await textQuestion(card, st.answers, '輸入答案', () => this.openTeacher());
        c.innerHTML = ''; c.className = '';
        return;
      }
      case 'end': return this.endScreen();
    }
  },

  /* ---------- 對話 ---------- */
  dialog(st, token) {
    return new Promise(res => {
      this.clearUI();
      const d = $('#dialog');
      let name = '', sub = '', text = st.text;
      if (st.t === 'say') name = st.who;
      if (st.t === 'you') { name = '你們說'; sub = '請大聲念給另一組聽'; }
      if (st.t === 'they') { name = '他們說'; sub = '請仔細聽另一組說的話'; text = (st.text && st.text !== '他們' ? st.text + '：' : '') + '■■■■■■■■■■'; }
      if (st.t === 'all') { name = '所有人一起說'; sub = '兩組一起大聲說'; }
      d.className = st.t;
      if (name) d.append(el('div', { class: 'name', text: name }));
      if (sub) d.append(el('span', { class: 'sub', text: sub }));
      const tx = el('div', { class: 'text' + (st.t === 'they' ? ' blocks' : '') });
      d.append(tx, el('span', { class: 'more', text: '▼' }));
      d.scrollTop = 0;
      // 逐字出現
      let i = 0, done = false;
      const full = text;
      const speed = st.t === 'they' ? 60 : 38;
      const timer = setInterval(() => {
        if (token !== this.runToken) { clearInterval(timer); return; }
        i += 1; tx.textContent = full.slice(0, i);
        if (i >= full.length) { clearInterval(timer); done = true; }
      }, speed);
      d.onclick = () => {
        if (!done) { clearInterval(timer); tx.textContent = full; done = true; return; }
        d.onclick = null; res();
      };
    });
  },

  buttons(opts) {
    return new Promise(res => {
      const c = $('#choices'); c.innerHTML = '';
      const hasDialog = !$('#dialog').classList.contains('empty');
      if (hasDialog) {
        // 按鈕放在對話框上面
        const dh = $('#dialog').offsetHeight;
        c.style.bottom = (dh + 22) + 'px';
      } else c.style.bottom = '0px';
      $('#dialog').onclick = null;
      $('#dialog .more') && $('#dialog .more').remove();
      opts.forEach(o => c.append(el('button', { class: 'btn ' + (o[2] || ''), text: o[0], onclick: () => { SFX.tick(); c.innerHTML = ''; c.style.bottom = '0px'; res(o); } })));
    });
  },

  titleScreen() {
    return new Promise(res => {
      this.clearUI(); this.setSprite(null);
      const t = el('div', { class: 'titleScreen' },
        el('h1', { text: STORY.title }),
        el('p', { text: '2026．聖誕實境解謎' }),
        el('p', { style: { fontSize: '13px', opacity: .8, position: 'absolute', bottom: '4%' }, text: APP_VERSION }),
        el('button', { class: 'btn gold', text: '開始', onclick: () => { SFX.bell(); t.remove(); res(); } }));
      $('#stage').append(t);
    });
  },

  endScreen() {
    return new Promise(() => {
      this.clearUI();
      $('#stage').append(el('div', { class: 'endScreen' },
        el('h1', { text: '完' }),
        el('p', { text: '雙子月圓夜，永成傳說。' }),
        el('p', { style: { fontSize: '24px', fontWeight: 700 }, text: `${this.state.team ? STORY.teams[this.state.team].name : ''}支線分數：${this.score()} 分` }),
        el('p', { text: '請回到教室，準備「紅線牽禮物」。' })));
    });
  },

  /* ---------- 影片 ---------- */
  playVideo(id, caption) {
    return new Promise(res => {
      this.clearUI();
      const start = { VID02: 'VID02-start', VID03: 'VID03-start', VID04a: 'VID04a-start', VID05: 'VID05-start' }[id];
      const L = el('div', { class: 'layer vidLayer' });
      if (start) L.append(el('div', { class: 'blur', style: { backgroundImage: `url(${A.bg(start)})` } }));
      const v = el('video', { src: A.vid(id), playsinline: '', 'webkit-playsinline': '', preload: 'auto' });
      const next = el('button', { class: 'btn gold', text: '下一步', onclick: () => { v.pause(); L.remove(); res(); } });
      next.style.visibility = 'hidden';
      v.onended = () => { next.style.visibility = 'visible'; next.textContent = '下一步'; };
      v.onerror = () => {
        // 沒有影片：顯示開頭畫面圖＋字幕
        v.remove();
        L.insertBefore(el('img', { class: 'noVid', src: start ? A.bg(start) : A.bg('BG01') }), L.querySelector('.cap'));
        next.style.visibility = 'visible';
      };
      L.append(v, el('div', { class: 'cap', text: caption || '' }), next);
      document.body.append(L);
      setTimeout(() => { next.style.visibility = 'visible'; if (!v.ended) next.textContent = '略過'; }, 4000);
      const p = v.play(); if (p) p.catch(() => {
        // 自動播放被擋：顯示播放鍵
        const pb = el('button', { class: 'btn red', text: '▶ 播放影片', onclick: () => { pb.remove(); v.play(); } });
        L.insertBefore(pb, next);
      });
    });
  },

  /* ---------- 特寫圖 ---------- */
  showImage(id, caption) {
    return new Promise(res => {
      this.clearUI();
      const L = el('div', { class: 'layer' }, el('div', { class: 'showImg' },
        el('img', { src: A.ob(id), alt: caption || '' }),
        el('div', { class: 'cap', text: caption || '' }),
        el('button', { class: 'btn small gold', text: '繼續', onclick: () => { L.remove(); res(); } })));
      document.body.append(L);
    });
  },

  /* ---------- 掃描 ---------- */
  scanStep(st) {
    return new Promise(res => {
      this.clearUI();
      this.waitScan = { code: st.code, text: st.text, res };
      const c = $('#choices'); c.className = 'over';
      c.append(el('div', { class: 'goCard' },
        el('div', { class: 'lbl', text: '下一步' }),
        el('div', { class: 'where', text: st.text }),
        el('button', { class: 'btn red', text: '打開掃描', onclick: () => this.openScanner() })));
      $('#nav [data-nav=scan]').classList.add('ping');
    });
  },
  handleCode(code) {
    code = String(code).replace(/\D/g, '').slice(-4);
    if (this.waitScan && this.waitScan.code === code) {
      const w = this.waitScan; this.waitScan = null;
      $('#nav [data-nav=scan]').classList.remove('ping');
      document.querySelectorAll('.layer.scanL').forEach(l => l.close ? l.close() : l.remove());
      SFX.ok(); toast('掃描成功！');
      w.res();
      return true;
    }
    const sideId = Object.keys(STORY.side).find(k => STORY.side[k].code === code);
    if (sideId) {
      const st = this.sideStatus(sideId);
      if (st === 'done') { toast('這個任務你們已經完成了。'); return true; }
      if (st === 'locked') { SFX.bad(); toast(STORY.qrEarly, 3000); return false; }
      if (st === 'closed') { SFX.bad(); toast(STORY.sideClosed, 3000); return false; }
      document.querySelectorAll('.layer.scanL').forEach(l => l.close ? l.close() : l.remove());
      SFX.ok(); this.runSide(sideId); return true;
    }
    if (STORY.qr[code]) { SFX.bad(); toast(STORY.qrEarly, 3000); return false; }
    SFX.bad(); toast('找不到這個代碼，再試一次。'); return false;
  },
  openScanner() {
    const msg = el('div', { class: 'scanMsg', text: '把 QR code 對準框框' });
    const video = el('video', { playsinline: '', muted: '', autoplay: '' });
    const box = el('div', { class: 'scanBox' }, video, el('div', { class: 'aim' }));
    const code = el('input', { type: 'tel', maxlength: 4, placeholder: '四位數代碼', inputmode: 'numeric', style: { textAlign: 'center', letterSpacing: '6px' } });
    const send = () => {
      const v = code.value.trim();
      if (norm(v) === norm(STORY.teacherPassword)) { close(); this.askTeacher(true); return; }
      if (this.handleCode(v)) close(); else code.value = '';
    };
    code.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
    const body = el('div', {}, box, msg,
      el('div', { class: 'mono', text: '掃不到的時候，輸入 QR 海報下方的四位數代碼：' }),
      el('div', { class: 'inRow' }, code, el('button', { class: 'btn small', text: '送出', onclick: send })));
    if (this.waitScan) body.prepend(el('div', { class: 'hintBox', text: '現在要去：' + this.waitScan.text }));
    let stream = null, alive = true;
    const close = this.modal('掃描', body, () => { alive = false; if (stream) stream.getTracks().forEach(t => t.stop()); });
    const L = body.closest('.layer'); L.classList.add('scanL'); L.close = close;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg.textContent = '這台設備不能開相機，請輸入四位數代碼。'; return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(s => {
      stream = s; if (!alive) { s.getTracks().forEach(t => t.stop()); return; }
      video.srcObject = s; video.play();
      const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
      const tick = () => {
        if (!alive) return;
        if (video.readyState >= 2) {
          const w = 480, h = Math.round(480 * video.videoHeight / video.videoWidth) || 480;
          cv.width = w; cv.height = h; g.drawImage(video, 0, 0, w, h);
          const r = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
          if (r && r.data) {
            const m = r.data.match(/(\d{4})(?!.*\d)/);
            if (m) { if (this.handleCode(m[1])) { close(); return; } else { msg.textContent = '掃到了，但現在不是這裡哦。'; setTimeout(() => alive && requestAnimationFrame(tick), 1800); return; } }
          }
        }
        setTimeout(() => requestAnimationFrame(tick), 180);
      };
      tick();
    }).catch(() => { msg.textContent = '相機打不開（可能沒有允許使用相機），請輸入四位數代碼。'; });
  },

  /* ---------- 謎題 ---------- */
  runPuzzle(id) {
    return new Promise(res => {
      this.clearUI();
      const P = STORY.puzzles[id];
      this.activePuzzle = id;
      const intro = el('p', { text: P.intro || P.question || '' });
      const h2 = el('h2', { text: P.title }); this.tapTeacher(h2);
      const head = el('div', { class: 'pzHead' }, h2, intro,
        el('button', { class: 'btn small gold hintBtn', text: '提示', onclick: () => this.showHints() }));
      const body = el('div', { class: 'pzBody' });
      const L = el('div', { class: 'layer puzzle' }, el('div', { class: 'pz' }, head, body));
      document.body.append(L);
      const finish = () => { if (!L.isConnected) return; L.remove(); this.activePuzzle = null; this.hintSource = null; res(); };
      this._skipPuzzle = finish;
      PUZZLES[id]({ body, head, game: this, setIntro: t => intro.textContent = t }).then(finish);
    });
  },

  /* ---------- 選台詞 ---------- */
  runSelect(id) {
    return new Promise(res => {
      const S = STORY.selects[id];
      const order = S.a.map((_, i) => i).sort((a, b) => ((a * 7 + id.charCodeAt(2)) % 5) - ((b * 7 + id.charCodeAt(2)) % 5));
      const result = el('div', { class: 'result' });
      const opts = el('div', { class: 'opts' });
      const box = el('div', {}, el('div', { class: 'mono', text: '選出你們聽到的' }), el('div', { class: 'qText', text: S.q }), opts, result);
      order.forEach(i => opts.append(el('button', { class: 'btn', text: S.a[i], onclick: e => {
        if (i === S.right) { SFX.ok(); e.target.classList.add('gold'); result.className = 'result good'; result.textContent = '沒錯！'; setTimeout(() => { L.remove(); res(); }, 900); }
        else { SFX.bad(); result.className = 'result bad'; result.textContent = STORY.selectWrong; }
      } })));
      const L = el('div', { class: 'layer' }, el('div', { class: 'sheet' }, el('h2', { text: '選台詞 ' + id }), box));
      document.body.append(L);
      this._skipPuzzle = () => { L.remove(); res(); };
    });
  },

  /* ---------- 最終推理 ---------- */
  runFinal() {
    return new Promise(res => {
      this.clearUI();
      let qi = 0;
      const sheet = el('div', { class: 'sheet' });
      const L = el('div', { class: 'layer' }, sheet);
      const show = () => {
        sheet.innerHTML = '';
        const F = STORY.finals[qi];
        const box = el('div', {});
        textQuestion(box, F.answers, '在這裡寫答案', () => this.openTeacher()).then(() => {
          qi++; if (qi < STORY.finals.length) show(); else { L.remove(); this.nameSwap().then(res); }
        });
        sheet.append(el('h2', { text: `最終推理（${qi + 1} / ${STORY.finals.length}）` }), el('div', { class: 'mono', text: '兩組一起討論，把答案寫進空格。' }), el('div', { class: 'qText', text: F.q }), box);
      };
      show();
      document.body.append(L);
      this._skipPuzzle = () => { L.remove(); this.nameSwap().then(res); };
    });
  },
  nameSwap() {
    return new Promise(res => {
      const Y = STORY.teams.yang, N = STORY.teams.yin;
      const a = el('div', { class: 'nm flick', text: Y.role }), b = el('div', { class: 'nm flick', text: N.role });
      const L = el('div', { class: 'swap' },
        el('div', { class: 'pair' }, el('span', { text: '陽' }), a),
        el('div', { class: 'arrow', text: '⇅' }),
        el('div', { class: 'pair' }, el('span', { text: '陰' }), b));
      document.body.append(L);
      SFX.swap();
      setTimeout(() => { a.textContent = Y.roleAfter; b.textContent = N.roleAfter; }, 1300);
      setTimeout(() => {
        a.classList.remove('flick'); b.classList.remove('flick');
        this.state.swapped = true; if (this.state.team === 'yin') this.state.gray = 0; this.save(); this.applyLook();
        L.append(el('p', { style: { textAlign: 'center', padding: '0 24px', fontSize: '20px' }, text: '原來，阿敢公是弟弟阿當；迷路的小孩，是哥哥阿敢。' }),
          el('button', { class: 'btn gold', text: '繼續', onclick: () => { L.remove(); res(); } }));
      }, 2600);
    });
  },

  /* ---------- 支線任務 ---------- */
  chapter() { const p = STORY.pages[this.state.page]; return (p && p.ch) || 0; },
  sideStatus(id) {
    const q = STORY.side[id];
    if (this.state.side.done[id]) return 'done';
    if (!this.state.team) return 'locked';
    const c = this.chapter();
    if (c >= 5) return 'closed';
    return c >= q.open ? 'open' : 'locked';
  },
  score() {
    const sd = this.state.side;
    let n = sd.adj || 0;
    Object.keys(sd.done).forEach(k => n += STORY.side[k].stars * 10);
    n += Object.keys(sd.intel).length * STORY.sideIntelBonus;
    return n;
  },
  checkNewSide() {
    if (!this.state.team) return;
    const open = Object.keys(STORY.side).filter(k => this.sideStatus(k) === 'open');
    const n = Object.keys(STORY.side).filter(k => STORY.side[k].open <= this.chapter() && this.chapter() < 5).length;
    if (n > (this.state.side.seen || 0)) {
      const fresh = Object.keys(STORY.side).filter(k => STORY.side[k].open === this.chapter());
      this.state.side.seen = n; this.save();
      if (fresh.length) setTimeout(() => {
        toast(`【支線】任務板新增 ${fresh.join('、')}`, 3200);
        const b = $('#nav [data-nav=board]'); b.classList.add('ping'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
      }, 600);
    }
    if (this.chapter() >= 5 && !this.state.side.closedNote) { this.state.side.closedNote = 1; this.save(); setTimeout(() => toast(`【支線】全部關閉。本組支線分數：${this.score()} 分`, 4000), 600); }
  },
  openBoard() {
    $('#nav [data-nav=board]').classList.remove('ping');
    const team = this.state.team;
    const box = el('div', {});
    if (!team) { box.append(el('p', { class: 'empty', text: '選好組別之後，任務板就會出現。' })); this.modal('任務板', box); return; }
    const other = team === 'yang' ? 'yin' : 'yang';
    box.append(el('div', { class: 'counter', style: { color: 'var(--red)', textAlign: 'center' }, text: `本組支線分數：${this.score()} 分` }));
    Object.entries(STORY.side).forEach(([id, q]) => {
      const st = this.sideStatus(id);
      const card = el('div', { class: 'clueCard', style: { opacity: st === 'locked' ? .55 : 1 } },
        el('b', { text: `${id} ${q.title}　${'★'.repeat(q.stars)}（${q.stars * 10} 分）` }));
      if (st === 'locked') card.append(el('div', { class: 'mono', text: `第 ${q.open} 章開放` }));
      else {
        card.append(el('div', { text: q.card }));
        if (st === 'open') card.append(el('div', { class: 'mono', text: `地點：${q.where}，掃 ${q.qr}` }));
        if (st === 'closed') card.append(el('div', { class: 'mono', text: '已關閉' }));
        if (st === 'done') card.append(el('div', { class: 'hintBox', text: q[team].text }), el('div', { class: 'mono', html: `本組情報碼：<b style="font-size:20px;letter-spacing:3px">${q[team].intel}</b>　把它告訴另一組，他們輸入後可以加分。` }));
        if (this.state.side.intel[id]) card.append(el('div', { class: 'hintBox', style: { borderColor: 'var(--blue)' }, text: '另一組的版本：' + q[other].text }));
      }
      box.append(card);
    });
    // 情報碼輸入
    const inp = el('input', { type: 'tel', maxlength: 4, placeholder: '另一組的情報碼', inputmode: 'numeric' });
    const send = () => {
      const v = inp.value.trim(); inp.value = '';
      if (norm(v) === norm(STORY.teacherPassword)) { close(); this.openTeacher(); return; }
      if (this.chapter() >= 5) { SFX.bad(); toast(STORY.sideClosed); return; }
      const id = Object.keys(STORY.side).find(k => STORY.side[k][other].intel === v);
      if (!id) { SFX.bad(); toast(Object.keys(STORY.side).some(k => STORY.side[k][team].intel === v) ? '這是你們自己的情報碼，要輸入另一組的。' : '沒有這個情報碼。'); return; }
      if (this.state.side.intel[id]) { toast('這個情報碼已經輸入過了。'); return; }
      this.state.side.intel[id] = true; this.save(); SFX.bell();
      toast(`情報交換成功！＋${STORY.sideIntelBonus} 分`, 2600);
      close(); this.openBoard();
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
    box.append(el('h3', { text: '情報交換' }), el('div', { class: 'mono', text: '輸入另一組完成任務後拿到的情報碼，就能讀到他們那一版的內容，本組＋10 分。' }),
      el('div', { class: 'inRow' }, inp, el('button', { class: 'btn small red', text: '送出', onclick: send })));
    const close = this.modal(STORY.sideBoardName[team], box);
  },
  runSide(id) {
    const q = STORY.side[id];
    const h2 = el('h2', { text: `${id} ${q.title}　${'★'.repeat(q.stars)}` }); this.tapTeacher(h2);
    const body = el('div', { class: 'pzBody' });
    const L = el('div', { class: 'layer puzzle', style: { zIndex: 45 } }, el('div', { class: 'pz' },
      el('div', { class: 'pzHead' }, h2, el('p', { text: q.card }),
        el('button', { class: 'btn small hintBtn', text: '離開', onclick: () => L.remove() })), body));
    document.body.append(L);
    SIDE_GAMES[q.game](body, this).then(() => {
      if (!L.isConnected) return;
      this.state.side.done[id] = true; this.save(); SFX.bell();
      const team = this.state.team;
      body.innerHTML = '';
      body.append(el('div', { class: 'sheet', style: { margin: '10px auto' } },
        el('h2', { text: `完成！＋${q.stars * 10} 分` }),
        el('div', { class: 'hintBox', style: { fontSize: '19px' }, text: q[team].text }),
        el('p', { class: 'mono', html: `本組情報碼：<b style="font-size:26px;letter-spacing:4px;color:#9b2a1e">${q[team].intel}</b><br>回到廟（4 教室）時，把情報碼告訴另一組。` }),
        el('button', { class: 'btn gold', text: '回到遊戲', onclick: () => L.remove() })));
    });
  },

  /* ---------- 線索、道具 ---------- */
  addClue(n) {
    if (!this.state.clues.includes(n)) this.state.clues.push(n);
    const c = STORY.clues[this.state.team] && STORY.clues[this.state.team][n];
    SFX.bell(); toast(`線索本新增【${c ? c.title : '線索 ' + n}】`, 3200);
    const b = $('#nav [data-nav=clues]'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
    this.save();
  },
  hasItem(id) { return this.state.items.includes(id); },
  addItem(id) {
    if (!this.hasItem(id)) this.state.items.push(id);
    const b = $('#nav [data-nav=items]'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
    this.save();
  },
  dropItem(id) { this.state.items = this.state.items.filter(i => i !== id); this.save(); },

  /* ---------- 彈出視窗 ---------- */
  modal(title, content, onClose) {
    const L = el('div', { class: 'layer' });
    const close = () => { if (!L.isConnected) return; L.remove(); onClose && onClose(); };
    const sheet = el('div', { class: 'sheet' }, el('button', { class: 'xbtn', text: '×', onclick: close, 'aria-label': '關閉' }));
    if (title) sheet.append(el('h2', { text: title }));
    sheet.append(content);
    L.append(sheet);
    L.addEventListener('click', e => { if (e.target === L) close(); });
    document.body.append(L);
    return close;
  },

  nav(k) {
    if (k === 'scan') this.openScanner();
    if (k === 'items') this.openItems();
    if (k === 'clues') this.openClues();
    if (k === 'board') this.openBoard();
    if (k === 'hint') this.showHints();
  },

  openItems() {
    const box = el('div', {});
    if (!this.state.items.length) box.append(el('p', { class: 'empty', text: '道具欄是空的。' }));
    else {
      const g = el('div', { class: 'itemGrid' });
      this.state.items.forEach(id => {
        const it = STORY.items[id]; if (!it) return;
        g.append(el('div', { class: 'itemCell', onclick: () => {
          if (it.open === 'diary') { close(); this.openDiary(false); }
          else toast(it.desc, 3000);
        } }, el('img', { src: A.ob(it.img) }), el('div', { text: it.name })));
      });
      box.append(g, el('p', { class: 'mono', text: '點道具可以看說明。' }));
    }
    const close = this.modal('道具', box);
  },

  openClues(tab = 'clues') {
    const team = this.state.team || 'yang';
    const tabs = el('div', { class: 'tabs' });
    const content = el('div', {});
    const pages = { clues: '線索', tables: '密碼表', map: '地圖' };
    const render = k => {
      tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
      content.innerHTML = '';
      if (k === 'clues') {
        const cl = STORY.clues[team] || {};
        if (!this.state.clues.length) content.append(el('p', { class: 'empty', text: '還沒有線索。' }));
        this.state.clues.slice().sort().forEach(n => { const c = cl[n]; if (c) content.append(el('div', { class: 'clueCard' }, el('b', { text: c.title }), c.text)); });
      }
      if (k === 'tables') {
        const list = STORY.tables[team] || [];
        if (!list.length) content.append(el('p', { class: 'empty', text: '沒有密碼表。' }));
        list.forEach(t => {
          if (t === 'morse') content.append(el('h3', { text: '摩斯密碼表' }), el('div', { class: 'tableWrap', html: morseTable() }));
          if (t === 'pigpen') content.append(el('h3', { text: '豬圈密碼表' }), el('div', { class: 'tableWrap', html: pigpenTable() }));
          if (t === 'bagua') content.append(el('h3', { text: '八卦表' }), el('div', { class: 'tableWrap', html: baguaTable(!!this.state.hintsSeen['Q04-2']) }));
          if (t === 'zhuyin') content.append(el('h3', { text: '注音表' }), el('div', { class: 'tableWrap', html: zhuyinTable() }));
        });
      }
      if (k === 'map') content.append(el('img', { src: 'assets/ui/oldmap.webp', style: { width: '100%', borderRadius: '6px' } }), el('p', { class: 'mono', text: '地圖上方是東邊。4 號是廟（基地）。' }));
    };
    Object.entries(pages).forEach(([k, n]) => { const b = el('button', { text: n, onclick: () => render(k) }); b.dataset.k = k; tabs.append(b); });
    render(tab);
    this.modal('線索本', el('div', {}, tabs, content));
  },

  showHints() {
    const src = this.hintSource || (this.activePuzzle && { id: this.activePuzzle, title: STORY.puzzles[this.activePuzzle].title, hints: STORY.puzzles[this.activePuzzle].hints });
    const box = el('div', {});
    if (!src) {
      if (this.waitScan) box.append(el('div', { class: 'hintBox', text: '現在要去：' + this.waitScan.text }), el('p', { class: 'mono', text: '到了之後，按下方「掃描」掃 QR code。' }));
      else box.append(el('p', { text: '現在沒有謎題，繼續看故事吧。' }));
      this.modal('提示', box); return;
    }
    const key = src.id || src.title;
    const seen = this.state.hintsSeen;
    const renderH = () => {
      box.innerHTML = '';
      box.append(el('p', { class: 'mono', text: src.title }));
      src.hints.forEach((h, i) => {
        const k = key + '-' + (i + 1);
        if (seen[k]) {
          if (h === 'show-bagua-numbers') box.append(el('div', { class: 'hintBox' }, el('b', { text: `提示 ${i + 1}：完整的八卦表` }), el('div', { class: 'tableWrap', html: baguaTable(true) })));
          else box.append(el('div', { class: 'hintBox', text: `提示 ${i + 1}：${h}` }));
        } else if (i === 0 || seen[key + '-' + i]) {
          box.append(el('button', { class: 'btn small', text: `看提示 ${i + 1}`, onclick: () => { seen[k] = true; this.save(); renderH(); } }));
        }
      });
    };
    renderH();
    this.modal('提示', box);
  },

  /* ---------- 日記閱讀器 ---------- */
  openDiary(first) {
    return new Promise(res => {
      const pages = STORY.diary;
      let p = 0, reachedEnd = false, timers = [];
      const lines = el('div', { class: 'lines' });
      const num = el('div', { class: 'num' });
      const doneBtn = el('button', { class: 'btn small gold doneBtn hidden', text: first ? '看完了，回答問題' : '看完了', onclick: () => close() });
      const page = el('div', { class: 'diaryPage' },
        el('button', { class: 'xbtn', text: '×', onclick: () => close() }),
        el('div', { class: 'zone l', onclick: () => turn(-1) }), el('div', { class: 'zone r', onclick: () => turn(1) }),
        lines, el('span', { class: 'arr', style: { left: '14px' }, text: '‹' }), el('span', { class: 'arr', style: { right: '14px' }, text: '›' }), num, doneBtn);
      const D = el('div', { class: 'diary' }, page);
      const fmt = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*([^*]+)\*/g, '<span class="red">$1</span>');
      const draw = () => {
        timers.forEach(clearTimeout); timers = [];
        lines.classList.add('out');
        timers.push(setTimeout(() => {
          lines.classList.remove('out'); lines.innerHTML = '';
          pages[p].forEach((s, i) => { const e = el('p', { html: fmt(s) }); lines.append(e); timers.push(setTimeout(() => e.classList.add('on'), 250 + i * 900)); });
          num.textContent = `${p + 1}／${pages.length}`;
          if (p === pages.length - 1) { timers.push(setTimeout(() => { reachedEnd = true; doneBtn.classList.remove('hidden'); }, 250 + pages[p].length * 900)); }
          else doneBtn.classList.add('hidden');
        }, lines.innerHTML ? 300 : 0));
      };
      const turn = d => { const n = p + d; if (n < 0 || n >= pages.length) return; p = n; SFX.tick(); draw(); };
      // 滑動翻頁
      let sx = null;
      page.addEventListener('pointerdown', e => sx = e.clientX);
      page.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) { e.stopPropagation(); turn(dx < 0 ? 1 : -1); } }, true);
      const close = () => { timers.forEach(clearTimeout); D.remove(); res(); };
      document.body.append(D);
      draw();
    });
  },

  /* ---------- 老師後台 ---------- */
  askTeacher(direct) {
    if (direct) { this.openTeacher(); return; }
    const inp = el('input', { class: 'txtIn', type: 'password', placeholder: '老師密碼' });
    const ok = () => { if (norm(inp.value) === norm(STORY.teacherPassword)) { close(); this.openTeacher(); } else { SFX.bad(); inp.value = ''; } };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    const close = this.modal('老師', el('div', { class: 'inRow' }, inp, el('button', { class: 'btn small', text: '進入', onclick: ok })));
    setTimeout(() => inp.focus(), 100);
  },
  openTeacher() {
    const s = this.state;
    const sel = el('select', {});
    Object.keys(STORY.pages).forEach(k => { const o = el('option', { value: k, text: `${k}｜${STORY.pages[k].title}` }); if (k === s.page) o.selected = true; sel.append(o); });
    const info = el('div', { class: 'mono', html: `網頁版本：${APP_VERSION}<br>組別：${s.team ? STORY.teams[s.team].name : '未選'}　頁碼：${s.page}（第 ${s.step + 1} 步）<br>線索：${s.clues.join('、') || '無'}　道具：${s.items.map(i => STORY.items[i] ? STORY.items[i].name : i).join('、') || '無'}<br>支線分數：<b>${this.score()}</b> 分（完成：${Object.keys(s.side.done).join('、') || '無'}）` });
    const closeAll = () => document.querySelectorAll('.layer,.diary,.swap').forEach(l => l.remove());
    const jump = (page) => {
      closeAll(); this.activePuzzle = null; this.waitScan = null; this.hintSource = null;
      $('#nav [data-nav=scan]').classList.remove('ping');
      if (page.startsWith('陽')) s.team = 'yang';
      if (page.startsWith('陰')) s.team = 'yin';
      // 跳頁時，補上應該已經拿到的線索與顏色
      const order = Object.keys(STORY.pages).filter(k => k.startsWith(page[0]));
      const idx = order.indexOf(page);
      if (s.team && idx >= 0) {
        s.clues = []; let gray = s.team === 'yin' ? 1 : 0; let swapped = false;
        order.slice(0, idx).forEach(k => STORY.pages[k].steps.forEach(x => { if (x.t === 'clue' && !s.clues.includes(x.n)) s.clues.push(x.n); if (x.t === 'color') gray = x.v; if (x.t === 'final') swapped = true; }));
        s.gray = gray; s.swapped = swapped;
      }
      this.goto(page); this.applyLook(); this.run();
    };
    const box = el('div', { class: 'teacher' }, info,
      el('h3', { text: '跳到某一頁' }), sel,
      el('div', { class: 'row' }, el('button', { class: 'btn small red', text: '跳過去', onclick: () => jump(sel.value) })),
      el('h3', { text: '卡關處理' }),
      el('div', { class: 'row' },
        el('button', { class: 'btn small', text: '讓目前這一關直接過關', onclick: () => {
          close();
          if (this.waitScan) { this.handleCode(this.waitScan.code); return; }
          if (this._skipPuzzle) { const f = this._skipPuzzle; this._skipPuzzle = null; document.querySelectorAll('.layer:not(.puzzle),.diary').forEach(l => l.remove()); f(); return; }
          toast('目前沒有要過關的東西。');
        } }),
        el('button', { class: 'btn small', text: '補給小鏡子', onclick: () => { this.addItem('mirror'); toast('已補給小鏡子'); } })),
      el('h3', { text: '支線分數' }),
      el('div', { class: 'row' },
        el('button', { class: 'btn small', text: '＋10 分', onclick: () => { s.side.adj += 10; this.save(); toast('目前 ' + this.score() + ' 分'); } }),
        el('button', { class: 'btn small', text: '－10 分', onclick: () => { s.side.adj -= 10; this.save(); toast('目前 ' + this.score() + ' 分'); } })),
      el('h3', { text: '重新開始' }),
      el('div', { class: 'row' },
        el('button', { class: 'btn small', text: '回到選組（共-03）', onclick: () => { const t = this.fresh(); t.page = '共-03'; this.state = t; closeAll(); this.save(); this.applyLook(); this.run(); } }),
        el('button', { class: 'btn small red', text: '全部重設（共-00）', onclick: () => { if (!confirm('確定要清除這台設備的進度，回到標題嗎？')) return; this.state = this.fresh(); closeAll(); this.save(); $('#bg').dataset.id = ''; this.applyLook(); this.run(); } })),
      el('p', { class: 'mono', text: '進入方式：連點右上角頁碼 5 下（謎題畫面連點標題 5 下），或在掃描的代碼欄輸入老師密碼。' }));
    const close = this.modal('老師後台', box);
  }
};

window.addEventListener('load', () => Game.init());
