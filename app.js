/* واجهة ترابيع */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const LEVELS = { 1: 'سهل', 2: 'متوسط', 3: 'صعب' };
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('tarabee.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('tarabee.' + k, JSON.stringify(v)); } catch { toast('تعذّر الحفظ على هذا الجهاز'); } }
};

// لون ورمز لكل فريق، فيبقى التمييز ممكناً لمن لا يفرّق بين الألوان
const S = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const STYLES = [
  { c: '#58b81c', name: 'الأخضر', p: 'M12 2 22 12 12 22 2 12Z' },
  { c: '#ee8208', name: 'البرتقالي', p: 'M12 3 23 21H1Z' },
  { c: '#1478cf', name: 'الأزرق', p: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z' },
  { c: '#b9bdc3', name: 'الفضي', p: 'M8.5 2h7v6.5H22v7h-6.5V22h-7v-6.5H2v-7h6.5Z', dark: 1 },
  { c: '#f7d716', name: 'الأصفر', p: 'm12 1 3.2 7.3 7.8.8-5.900 5.2 1.8 7.700L12 18l-6.900 4 1.8-7.700L1 9.100l7.8-.8Z', dark: 1 },
  { c: '#dc2f2f', name: 'الأحمر', p: 'M3 3h18v18H3Z' },
  { c: '#7c4fe0', name: 'البنفسجي', p: 'M16 2a10.5 10.5 0 1 0 6 15A9 9 0 0 1 16 2Z' },
  { c: '#12b5a4', name: 'الفيروزي', p: 'M7 2h10l6 10-6 10H7L1 12Z' },
  { c: '#ff86c3', name: 'الوردي', p: 'M12 1c5 6.5 8 10 8 14a8 8 0 0 1-16 0c0-4 3-7.5 8-14Z', dark: 1 },
  { c: '#2b2f45', name: 'الكحلي', p: 'm6 2 6 6 6-6 4 4-6 6 6 6-4 4-6-6-6 6-4-4 6-6-6-6Z' }
];
const tile = (i, inner, cls = '') => `<span class="tile ${STYLES[i].dark ? 'dark-mark' : ''} ${cls}" style="--c:${STYLES[i].c}">${inner ?? S(STYLES[i].p)}</span>`;
const LOGO = `<div class="logo" aria-hidden="true">${[2, 0, 4, 1, 5].map(i => tile(i, '')).join('')}</div>`;

/* ——— بنك الأسئلة ——— */
const builtIn = parseTarabeeBank(TARABEE_BANK_TEXT + TARABEE_BANK_TEXT_2);
let custom = store.get('custom', []);
let hidden = new Set(store.get('hidden', []));
let seen = new Set(store.get('seen', []));
const allQuestions = () => custom.map(q => ({ ...q, mine: true })).concat(builtIn);
const categories = () => [...new Set(allQuestions().map(q => q.cat))];
const poolFor = (cats, level) => allQuestions().filter(q => !hidden.has(q.q) && cats.includes(q.cat) && (!level || q.level === level));

function drawQuestion(g) {
  const pool = poolFor(g.cats, g.level), used = new Set(g.used);
  let left = pool.filter(q => !used.has(q.q));
  if (!left.length) {
    if (!pool.length) return null;
    left = pool; g.used = [];
    toast('انتهت أسئلة هذا الاختيار، فبدأنا بإعادتها');
  }
  // نقدّم ما لم يظهر في المسابقات السابقة
  const fresh = left.filter(q => !seen.has(q.q));
  const from = fresh.length ? fresh : left;
  const q = from[Math.floor(Math.random() * from.length)];
  seen.add(q.q); store.set('seen', [...seen]);
  return { q: q.q, a: q.a, cat: q.cat, level: q.level };
}
function addCustom(list) {
  const have = new Set(allQuestions().map(q => q.q));
  const fresh = list.filter(q => !have.has(q.q) && have.add(q.q));
  // تصنيف جديد يدخل المسابقة تلقائياً
  const old = new Set(categories());
  custom.push(...fresh); store.set('custom', custom);
  for (const c of categories()) if (!old.has(c)) cfg.cats.push(c);
  saveCfg();
  return fresh.length;
}

/* ——— الصوت ——— */
let sound = store.get('sound', true), actx;
function beep(freq, at = 0, dur = .14, type = 'triangle', vol = .18) {
  if (!sound) return;
  try {
    actx = actx || new AudioContext();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), v = actx.createGain(), t = actx.currentTime + at;
    o.type = type; o.frequency.value = freq;
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(v).connect(actx.destination); o.start(t); o.stop(t + dur);
  } catch { /* الصوت تحسين فقط */ }
}
const SFX = {
  place: n => { for (let i = 0; i < n; i++) beep(392 * 1.189 ** i, i * .08, .22); },
  good: () => [523, 659, 784].forEach((f, i) => beep(f, i * .09, .2)),
  bad: () => { beep(196, 0, .25, 'sawtooth', .1); beep(147, .18, .35, 'sawtooth', .1); },
  tick: () => beep(880, 0, .05, 'square', .06),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => beep(f, i * .15, .35))
};

/* ——— الإعداد ——— */
const DEFAULTS = {
  count: 4, teams: STYLES.map(() => ({ name: '', players: '' })),
  size: 0, timer: 30, onWrong: 'pass', level: 0, cats: categories()
};
let cfg = { ...DEFAULTS, ...store.get('cfg', {}) };
// الفئات التي وصلت مع تحديث البنك تُفعّل تلقائياً، دون المساس بما أوقفه المستخدم
const knownCats = store.get('knownCats', parseTarabeeBank(TARABEE_BANK_TEXT).map(q => q.cat));
cfg.cats = [...new Set([...cfg.cats, ...builtIn.map(q => q.cat).filter(c => !knownCats.includes(c))])].filter(c => categories().includes(c));
store.set('knownCats', [...new Set(builtIn.map(q => q.cat))]);
const saveCfg = () => store.set('cfg', cfg);
let g = store.get('game', null);
const saveGame = () => store.set('game', g);

let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 3200); }
const opts = (list, val) => list.map(([v, t]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${t}</option>`).join('');
const teamsWord = n => n === 2 ? 'فريقان' : `${ar(n)} فرق`;

function renderSetup() {
  stopClock(); closeModal();
  const auto = Engine.boardSizeFor(cfg.count), avail = poolFor(cfg.cats, cfg.level).length;
  const resume = g && g.phase !== 'over';
  $('#app').innerHTML = `<div class="setup">
    <div class="hero">${LOGO}<div><h1 class="word">ترابيع</h1>
      <p>أجب، ثم اختر مربعاً فتأخذه مع جيرانه الأربعة. الفائز من يملك أكبر مساحة من اللوحة.</p></div></div>
    ${resume ? `<div class="block"><header><h2>لديك مسابقة لم تكتمل</h2><button class="btn main" data-a="resume">أكملها</button></header></div>` : ''}
    <section class="block"><header><h2>الفرق</h2>
      <div class="stepper"><button class="btn" data-a="less" aria-label="إنقاص الفرق" ${cfg.count <= 2 ? 'disabled' : ''}>−</button>
      <output>${teamsWord(cfg.count)}</output>
      <button class="btn" data-a="more" aria-label="زيادة الفرق" ${cfg.count >= 10 ? 'disabled' : ''}>+</button></div></header>
      <div class="teams-edit">${cfg.teams.slice(0, cfg.count).map((t, i) => `<div class="team-card">${tile(i)}
        <div class="fields"><input class="field" data-team="${i}" data-k="name" maxlength="30" value="${esc(t.name)}" placeholder="اسم الفريق (${STYLES[i].name})" aria-label="اسم الفريق ${ar(i + 1)}">
        <input class="field small" data-team="${i}" data-k="players" maxlength="200" value="${esc(t.players)}" placeholder="اللاعبون: سعد، خالد، فهد" aria-label="لاعبو الفريق ${ar(i + 1)}"></div></div>`).join('')}</div>
    </section>
    <section class="block"><h2>المسابقة</h2><div class="options">
      <label>مقاس اللوحة<select data-c="size">${opts([[0, `تلقائي (${ar(auto)}×${ar(auto)})`], ...[6, 8, 10, 12, 14, 16].map(n => [n, `${ar(n)}×${ar(n)}`])], cfg.size)}</select></label>
      <label>وقت الإجابة<select data-c="timer">${opts([[0, 'بلا مؤقت'], ...[10, 15, 20, 30, 45, 60, 90].map(n => [n, `${ar(n)} ثانية`])], cfg.timer)}</select></label>
      <label>عند الإجابة الخاطئة<select data-c="onWrong">${opts([['pass', 'ينتقل الدور'], ['steal', 'يُتاح السؤال للفريق التالي']], cfg.onWrong)}</select></label>
      <label>مستوى الأسئلة<select data-c="level">${opts([[0, 'منوّع'], [1, 'سهل'], [2, 'متوسط'], [3, 'صعب']], cfg.level)}</select></label></div>
    </section>
    <section class="block"><header><h2>الأسئلة</h2><div class="actions"><span>${ar(avail)} سؤال متاح</span><button class="btn" data-a="bank">بنك الأسئلة</button></div></header>
      <div class="chips"><button class="chip" data-a="allcats">${cfg.cats.length === categories().length ? 'إلغاء الكل' : 'تحديد الكل'}</button>
      ${categories().map(c => `<button class="chip" data-cat="${esc(c)}" aria-pressed="${cfg.cats.includes(c)}">${esc(c)}</button>`).join('')}</div>
    </section>
    <div class="actions"><button class="btn main big" data-a="start" ${avail ? '' : 'disabled'}>ابدأ المسابقة</button>
      ${avail ? '' : '<span>اختر تصنيفاً واحداً فيه أسئلة على الأقل.</span>'}</div>
  </div>`;
}
function start() {
  if (g && g.phase !== 'over' && g.asked && !confirm('لديك مسابقة لم تكتمل. هل تبدأ مسابقة جديدة بدلاً منها؟')) return;
  g = Engine.newGame({
    size: cfg.size || Engine.boardSizeFor(cfg.count), timer: cfg.timer, onWrong: cfg.onWrong, level: cfg.level, cats: cfg.cats.slice(),
    teams: cfg.teams.slice(0, cfg.count).map((t, i) => ({
      name: t.name.trim() || `الفريق ${STYLES[i].name}`, players: t.players.split(/[،,\n]/).map(s => s.trim()).filter(Boolean)
    }))
  });
  saveGame(); renderPlay();
}

/* ——— شاشة اللعب ——— */
const label = i => Engine.LETTERS[Math.floor(i / g.n)] + ar(i % g.n + 1);
function renderPlay() {
  let cells = '<span></span>';
  for (let c = 1; c <= g.n; c++) cells += `<span class="head">${ar(c)}</span>`;
  for (let r = 0; r < g.n; r++) {
    cells += `<span class="head">${Engine.LETTERS[r]}</span>`;
    for (let c = 0; c < g.n; c++) cells += `<button class="tile cell" data-i="${r * g.n + c}"></button>`;
  }
  $('#app').innerHTML = `<div class="play">
    <div class="board-wrap"><div class="board" style="--n:${g.n}">${cells}</div></div>
    <aside class="side"><div class="top"><h1 class="word">ترابيع</h1><div class="tools">
      <button class="btn quiet" data-a="undo">تراجع</button>
      <button class="btn quiet" data-a="sound"></button>
      <button class="btn quiet" data-a="full">ملء الشاشة</button>
      <button class="btn quiet" data-a="finish">إنهاء</button>
      <button class="btn quiet" data-a="home">الرئيسية</button></div></div>
      <ul class="teams ${g.teams.length > 6 ? 'many' : ''}" style="--count:${g.teams.length}"></ul>
      <div class="turn-box" aria-live="polite"></div></aside></div>`;
  update();
}
function update(fresh = []) {
  if (!$('.board')) return;
  document.querySelectorAll('.cell').forEach(el => {
    const i = +el.dataset.i, t = g.board[i];
    el.className = 'tile cell ' + (t < 0 ? 'free' : STYLES[t].dark ? 'dark-mark' : '');
    if (t < 0) { el.style.removeProperty('--c'); el.textContent = label(i); }
    else { el.style.setProperty('--c', STYLES[t].c); el.innerHTML = S(STYLES[t].p); }
    el.setAttribute('aria-label', `${label(i)}، ${t < 0 ? 'فارغ' : g.teams[t].name}`);
    const k = fresh.indexOf(i);
    if (k >= 0) { el.style.setProperty('--d', k ? '.18s' : '0s'); el.classList.add('pop'); }
    el.tabIndex = g.phase === 'pick' && t < 0 ? 0 : -1;
  });
  $('.board').classList.toggle('picking', g.phase === 'pick');
  $('.board').style.setProperty('--t', STYLES[g.answering].c);
  const sc = Engine.scores(g);
  $('.teams').innerHTML = g.teams.map((t, i) => `<li class="team ${i === g.answering && g.phase !== 'over' ? 'now' : ''}" style="--c:${STYLES[i].c}">
    ${tile(i, `<span class="score">${ar(sc[i])}</span>`)}<div class="who"><div class="name">${esc(t.name)}</div>${t.players.length ? `<div class="players" title="${esc(t.players.join('، '))}">${esc(t.players.join('، '))}</div>` : ''}</div>
    <span class="mark">${S(STYLES[i].p)}</span></li>`).join('');
  const name = `<strong>${esc(g.teams[g.answering].name)}</strong>`;
  $('.turn-box').innerHTML =
    g.phase === 'ready' ? `<p>الدور على ${name}</p><button class="btn main big" data-a="ask">اسحب سؤالاً</button>` :
    g.phase === 'pick' ? `<p>إجابة صحيحة! ${name}، اختر مربعاً فارغاً من اللوحة</p>` :
    g.phase === 'over' ? `<button class="btn main big" data-a="results">عرض النتيجة</button>` : '';
  $('[data-a=undo]').disabled = !g.undo.length;
  $('[data-a=sound]').textContent = sound ? 'كتم الصوت' : 'تشغيل الصوت';
}
function hint(i) {
  document.querySelectorAll('.hint,.center').forEach(e => e.classList.remove('hint', 'center'));
  if (!g || g.phase !== 'pick' || i == null) return;
  Engine.plus(g, i).forEach((k, n) => { const e = $(`.cell[data-i="${k}"]`); e.classList.add('hint'); if (!n) e.classList.add('center'); });
}
function place(i) {
  const team = g.answering, cells = Engine.pick(g, i);
  if (!cells.length) return;
  saveGame(); update(cells); SFX.place(cells.length);
  const b = $(`.cell[data-i="${i}"]`).getBoundingClientRect(), f = document.createElement('div');
  f.className = 'float'; f.textContent = '+' + ar(cells.length);
  f.style.cssText = `right:${document.documentElement.clientWidth - b.left - b.width / 2}px;top:${b.top + b.height / 2}px;-webkit-text-stroke:1px ${STYLES[team].c}`;
  document.body.append(f); setTimeout(() => f.remove(), 1400);
  if (g.phase === 'over') setTimeout(() => g && g.phase === 'over' && showResults(), 1500);
}

/* ——— السؤال ——— */
let clock, left = 0;
function stopClock() { clearInterval(clock); clock = null; }
function startClock() {
  stopClock();
  if (!g.timer) return;
  left = g.timer; paintClock();
  clock = setInterval(() => {
    left--; paintClock();
    if (left > 0 && left <= 5) SFX.tick();
    if (left <= 0) { stopClock(); SFX.bad(); }
  }, 1000);
}
function paintClock() { const c = $('.clock'); if (c) { c.textContent = left > 0 ? ar(left) : 'انتهى الوقت'; c.classList.toggle('low', left <= 5); } }

function showQuestion() {
  const lost = g.phase === 'lost', t = g.answering, stolen = t !== g.turn;
  openModal(`<div class="sheet q" style="--t:${STYLES[t].c}" role="dialog" aria-modal="true" aria-label="السؤال">
    <div class="q-top"><div class="q-team">${tile(t)}<span>${esc(g.teams[t].name)}</span></div>
      <span class="q-meta">${esc(g.q.cat)}، ${LEVELS[g.q.level]}</span>${g.timer && !lost && !g.revealed ? '<span class="clock" role="timer"></span>' : ''}</div>
    ${stolen && !lost ? `<p class="notice">انتقل السؤال إلى ${esc(g.teams[t].name)}</p>` : ''}
    <p class="q-text">${esc(g.q.q)}</p>
    ${g.revealed || lost ? `<p class="q-answer">${esc(g.q.a)}</p>` : ''}
    <div class="actions">${lost ? '<button class="btn main big" data-a="next">الدور التالي</button>' : `
      ${g.revealed ? '' : '<button class="btn main" data-a="reveal">اكشف الإجابة</button>'}
      <button class="btn yes" data-a="yes">إجابة صحيحة</button><button class="btn no" data-a="no">إجابة خاطئة</button>
      ${stolen || g.revealed ? '' : '<button class="btn quiet" data-a="swap">غيّر السؤال</button>'}`}</div></div>`);
  if (clock) paintClock();
}
function ask() {
  if (g.phase !== 'ready') return;
  const q = drawQuestion(g);
  if (!q) return toast('لا توجد أسئلة متاحة. أضف أسئلة من بنك الأسئلة.');
  Engine.ask(g, q); saveGame(); update(); startClock(); showQuestion();
}
function answer(ok) {
  stopClock();
  if (ok) { Engine.correct(g); SFX.good(); closeModal(); }
  else { const r = Engine.wrong(g); SFX.bad(); if (r === 'steal') startClock(); showQuestion(); }
  saveGame(); update();
}

/* ——— النتيجة ——— */
function showResults() {
  const r = Engine.ranking(g), top = r.filter(x => x.rank === 1), w = STYLES[top[0].team];
  openModal(`<div class="sheet win" role="dialog" aria-modal="true" aria-label="النتيجة"><div class="champ">${tile(top[0].team)}</div>
    <h2>${top.length > 1 ? 'تعادل على الصدارة: ' + top.map(x => esc(g.teams[x.team].name)).join('، ') : 'الفائز ' + esc(g.teams[top[0].team].name)}</h2>
    <ol class="ranks">${r.map(x => `<li class="${x.rank === 1 ? 'first' : ''}"><span>${ar(x.rank)}</span>${tile(x.team)}<span>${esc(g.teams[x.team].name)}</span><span>${ar(x.score)} مربع</span></li>`).join('')}</ol>
    <div class="actions"><button class="btn main" data-a="again">مسابقة جديدة بالفرق نفسها</button><button class="btn" data-a="close">عرض اللوحة</button><button class="btn quiet" data-a="home">الرئيسية</button></div></div>`);
  SFX.win();
  for (let i = 0; i < 46; i++) {
    const e = document.createElement('span'); e.className = 'tile confetti';
    e.style.cssText = `--c:${i % 3 ? w.c : '#ffc861'};left:${Math.random() * 100}vw;--d:${Math.random() * 1.5}s;--t2:${2.5 + Math.random() * 2}s;--r:${Math.random() * 720 - 360}deg`;
    document.body.append(e); setTimeout(() => e.remove(), 6500);
  }
}

/* ——— شاشة بنك الأسئلة ——— */
let bf = { s: '', cat: '', level: '' };
function openBank() {
  bf = { s: '', cat: '', level: '' };
  openModal(`<div class="sheet" role="dialog" aria-modal="true" aria-label="بنك الأسئلة"><div class="q-top"><h2>بنك الأسئلة</h2><button class="btn" data-a="closebank">إغلاق</button></div>
    <div class="bank-tools"><input class="field" data-b="s" placeholder="ابحث في الأسئلة والإجابات" aria-label="بحث">
      <select data-b="cat" aria-label="التصنيف"></select><select data-b="level" aria-label="المستوى">${opts([['', 'كل المستويات'], [1, 'سهل'], [2, 'متوسط'], [3, 'صعب']], '')}</select></div>
    <p id="bcount"></p><div class="qlist"></div>
    <h3>أضف سؤالاً</h3>
    <form class="addq" id="addq"><input class="field" name="q" required placeholder="السؤال" aria-label="السؤال"><input class="field" name="a" required placeholder="الإجابة" aria-label="الإجابة">
      <input class="field" name="cat" list="cats" placeholder="التصنيف" aria-label="التصنيف"><select name="level" aria-label="المستوى">${opts([[1, 'سهل'], [2, 'متوسط'], [3, 'صعب']], 2)}</select><button class="btn main">أضف</button><datalist id="cats"></datalist></form>
    <h3>استورد من Excel</h3>
    <p class="q-meta">أربعة أعمدة بالترتيب: السؤال، الإجابة، التصنيف، المستوى. العمودان الأخيران اختياريان.</p>
    <div class="actions"><button class="btn" data-a="file">اختر ملف Excel أو CSV</button><button class="btn quiet" data-a="template">نزّل نموذجاً جاهزاً</button><button class="btn quiet" data-a="paste">الصق من Excel</button>
      <input type="file" id="qfile" accept=".xlsx,.csv,.txt,.xls" class="hidden"></div>
    <div id="pastebox" class="hidden"><textarea rows="5" placeholder="انسخ الخلايا من Excel والصقها هنا" aria-label="أسئلة ملصوقة"></textarea><button class="btn main" data-a="dopaste">استورد الملصوق</button></div></div>`);
  renderBank();
}
function renderBank() {
  $('[data-b=cat]').innerHTML = `<option value="">كل التصنيفات</option>` + categories().map(c => `<option ${c === bf.cat ? 'selected' : ''} value="${esc(c)}">${esc(c)}</option>`).join('');
  $('#cats').innerHTML = categories().map(c => `<option value="${esc(c)}">`).join('');
  const list = allQuestions().filter(q => (!bf.cat || q.cat === bf.cat) && (!bf.level || q.level === +bf.level) && (!bf.s || (q.q + ' ' + q.a).includes(bf.s)));
  $('#bcount').textContent = `${ar(list.length)} سؤال معروض من ${ar(allQuestions().length)}، منها ${ar(custom.length)} من إضافتك`;
  $('.qlist').innerHTML = list.map(q => `<div class="qrow ${hidden.has(q.q) ? 'off' : ''}"><span>${esc(q.q)}</span><small><b>${esc(q.a)}</b>، ${esc(q.cat)}، ${LEVELS[q.level]}</small>
    <button class="btn" data-q="${esc(q.q)}" data-do="${q.mine ? 'del' : 'hide'}">${q.mine ? 'حذف' : hidden.has(q.q) ? 'إظهار' : 'إخفاء'}</button></div>`).join('') || '<div class="qrow">لا يوجد سؤال مطابق. غيّر البحث أو أضف سؤالك أدناه.</div>';
}
function imported({ good, skipped }) {
  const n = addCustom(good), dup = good.length - n;
  toast(good.length || skipped ? `أُضيف ${ar(n)} سؤال` + (dup ? `، وتُرك ${ar(dup)} مكرر` : '') + (skipped ? `، و${ar(skipped)} ناقص` : '') : 'لم نجد أسئلة في الملف. تأكد من ترتيب الأعمدة.');
  renderBank();
}
function template() {
  const csv = '\uFEFFالسؤال,الإجابة,التصنيف,المستوى\r\nما عاصمة عُمان؟,مسقط,الجغرافيا والدول,سهل\r\n';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'نموذج أسئلة ترابيع.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function openModal(html) {
  $('#modal').innerHTML = `<div class="veil">${html}</div>`; $('#app').inert = true;
  $('#modal .btn.main, #modal .btn')?.focus({ preventScroll: true });
}
function closeModal() { document.querySelectorAll('.confetti').forEach(e => e.remove()); $('#modal').innerHTML = ''; $('#app').inert = false; }

/* ——— الأحداث ——— */
const ACT = {
  less() { cfg.count--; saveCfg(); renderSetup(); }, more() { cfg.count++; saveCfg(); renderSetup(); },
  allcats() { cfg.cats = cfg.cats.length === categories().length ? [] : categories(); saveCfg(); renderSetup(); },
  start, resume() { renderPlay(); if (g.phase === 'question' || g.phase === 'lost') { if (g.phase === 'question' && !g.revealed) startClock(); showQuestion(); } },
  bank: openBank, closebank() { renderSetup(); }, close: closeModal, template,
  file() { $('#qfile').click(); }, paste() { $('#pastebox').classList.toggle('hidden'); },
  dopaste() { const t = $('#pastebox textarea'); imported(Importer.text(t.value)); t.value = ''; },
  ask, reveal() { stopClock(); g.revealed = true; saveGame(); showQuestion(); },
  yes() { answer(true); }, no() { answer(false); },
  swap() { const q = drawQuestion(g); if (q) { Engine.swapQuestion(g, q); saveGame(); startClock(); showQuestion(); } },
  next() { Engine.nextTurn(g); saveGame(); closeModal(); update(); },
  undo() { if (Engine.undo(g)) { saveGame(); update(); toast('تراجعنا خطوة واحدة'); } },
  sound() { sound = !sound; store.set('sound', sound); update(); },
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); },
  finish() { if (g.phase === 'over' || confirm('هل تنهي المسابقة وتعلن النتيجة الآن؟')) { g.phase = 'over'; saveGame(); update(); showResults(); } },
  results: showResults, home: renderSetup,
  again() { const { teams, n, timer, onWrong, level, cats } = g; g = Engine.newGame({ teams, size: n, timer, onWrong, level, cats }); saveGame(); closeModal(); renderPlay(); }
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-a]'); if (a) return ACT[a.dataset.a]();
  const cell = e.target.closest('.cell'); if (cell) return g.phase === 'pick' && place(+cell.dataset.i);
  const chip = e.target.closest('[data-cat]');
  if (chip) { const c = chip.dataset.cat; cfg.cats = cfg.cats.includes(c) ? cfg.cats.filter(x => x !== c) : [...cfg.cats, c]; saveCfg(); return renderSetup(); }
  const qb = e.target.closest('[data-do]');
  if (qb) {
    const q = qb.dataset.q, top = $('.qlist').scrollTop;
    if (qb.dataset.do === 'del') { if (!confirm('هل تحذف هذا السؤال نهائياً؟')) return; custom = custom.filter(x => x.q !== q); store.set('custom', custom); cfg.cats = cfg.cats.filter(c => categories().includes(c)); saveCfg(); }
    else { hidden.has(q) ? hidden.delete(q) : hidden.add(q); store.set('hidden', [...hidden]); }
    renderBank(); $('.qlist').scrollTop = top;
  }
});
document.addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.team) { cfg.teams[d.team][d.k] = e.target.value; saveCfg(); }
  else if (d.b) { bf[d.b] = e.target.value; renderBank(); }
});
document.addEventListener('change', async e => {
  const c = e.target.dataset.c;
  if (c) { cfg[c] = c === 'onWrong' ? e.target.value : +e.target.value; saveCfg(); renderSetup(); }
  if (e.target.id === 'qfile' && e.target.files[0]) {
    try { imported(await Importer.file(e.target.files[0])); } catch (err) { console.error(err); toast('تعذّرت قراءة الملف: ' + err.message); }
    e.target.value = '';
  }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, v = k => f.elements[k].value.trim();
  if (!v('q') || !v('a')) return toast('اكتب السؤال والإجابة معاً');
  const n = addCustom([{ q: v('q'), a: v('a'), cat: v('cat') || 'أسئلتي', level: +v('level') }]);
  toast(n ? 'أُضيف السؤال' : 'هذا السؤال موجود من قبل'); if (n) { f.elements.q.value = f.elements.a.value = ''; } renderBank();
});
for (const ev of ['mouseover', 'focusin']) document.addEventListener(ev, e => { const c = e.target.closest?.('.cell'); hint(c ? +c.dataset.i : null); });

renderSetup();
