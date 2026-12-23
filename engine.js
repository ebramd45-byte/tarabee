/* منطق لعبة ترابيع — بلا واجهة، حتى يُعاد استخدامه في نسخة الأونلاين */
(function (root) {
  const LETTERS = ['أ','ب','ج','د','هـ','و','ز','ح','ط','ي','ك','ل','م','ن','س','ع'];

  function boardSizeFor(teams) {
    if (teams <= 2) return 8;
    if (teams <= 4) return 10;
    if (teams <= 6) return 12;
    if (teams <= 8) return 14;
    return 16;
  }
  function newGame(cfg) {
    return {
      n: cfg.size, teams: cfg.teams, timer: cfg.timer, onWrong: cfg.onWrong,
      cats: cfg.cats, level: cfg.level,
      board: Array(cfg.size * cfg.size).fill(-1),
      turn: 0,        // صاحب الدور الأصلي
      answering: 0,   // من يجيب الآن (يختلف عند انتقال السؤال)
      phase: 'ready', // ready → question → pick → ready … over
      q: null, revealed: false, asked: 0, used: [], undo: []
    };
  }
  // المربع المختار مع جيرانه الأربعة، دون ما سبق حجزه
  function plus(g, i) {
    if (g.board[i] !== -1) return [];
    const n = g.n, r = Math.floor(i / n), c = i % n, out = [i];
    if (r > 0) out.push(i - n);
    if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1);
    if (c < n - 1) out.push(i + 1);
    return out.filter(k => g.board[k] === -1);
  }
  const scores = g => g.teams.map((_, t) => g.board.filter(x => x === t).length);
  const isFull = g => g.board.every(x => x !== -1);

  function snapshot(g) {
    g.undo.push({ board: g.board.slice(), turn: g.turn, asked: g.asked });
    if (g.undo.length > 40) g.undo.shift();
  }
  function ask(g, q) {
    if (g.phase !== 'ready') return false;
    snapshot(g);
    g.q = q; g.revealed = false; g.asked++; g.used.push(q.q);
    g.answering = g.turn; g.phase = 'question';
    return true;
  }
  function swapQuestion(g, q) {
    if (g.phase !== 'question') return false;
    g.q = q; g.revealed = false; g.used.push(q.q);
    return true;
  }
  function nextTurn(g) {
    g.turn = (g.turn + 1) % g.teams.length;
    g.answering = g.turn; g.q = null; g.revealed = false;
    g.phase = isFull(g) ? 'over' : 'ready';
  }
  function correct(g) {
    if (g.phase !== 'question') return false;
    g.phase = 'pick'; return true;
  }
  // يعيد 'steal' إذا انتقل السؤال، و'lost' إذا انتهى دون إجابة
  function wrong(g) {
    if (g.phase !== 'question') return false;
    if (g.onWrong === 'steal' && !g.revealed && g.answering === g.turn) {
      g.answering = (g.turn + 1) % g.teams.length;
      return 'steal';
    }
    g.phase = 'lost'; return 'lost';
  }
  function pick(g, i) {
    if (g.phase !== 'pick') return [];
    const cells = plus(g, i);
    if (!cells.length) return [];
    cells.forEach(k => g.board[k] = g.answering);
    nextTurn(g);
    return cells;
  }
  function undo(g) {
    const s = g.undo.pop();
    if (!s) return false;
    g.board = s.board; g.turn = g.answering = s.turn; g.asked = s.asked;
    g.q = null; g.revealed = false; g.phase = 'ready';
    return true;
  }
  function ranking(g) {
    const s = scores(g);
    return s.map((score, team) => ({ team, score, rank: 1 + s.filter(x => x > score).length }))
      .sort((a, b) => b.score - a.score);
  }
  const api = { LETTERS, boardSizeFor, newGame, plus, scores, isFull, ask, swapQuestion, nextTurn, correct, wrong, pick, undo, ranking };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
