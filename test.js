const T = require('./engine.js');
const assert = require('assert');
const C = (n, s) => ({ n, s });

// Rankings
assert(T.rank(C(1, 'espada')) > T.rank(C(1, 'basto')));
assert(T.rank(C(7, 'oro')) > T.rank(C(3, 'copa')));
assert(T.rank(C(1, 'copa')) === T.rank(C(1, 'oro')));
assert(T.rank(C(4, 'copa')) < T.rank(C(5, 'copa')));
// Tanto
assert.strictEqual(T.tanto([C(7, 'oro'), C(6, 'oro'), C(1, 'copa')]).pts, 33);
assert.strictEqual(T.tanto([C(12, 'oro'), C(11, 'oro'), C(1, 'copa')]).pts, 20);
assert.strictEqual(T.tanto([C(12, 'oro'), C(5, 'basto'), C(7, 'copa')]).pts, 7);
assert(T.hasFlor([C(1, 'oro'), C(2, 'oro'), C(3, 'oro')]));
assert.strictEqual(T.florPts([C(1, 'oro'), C(2, 'oro'), C(12, 'oro')]), 23);
// handWinner
const hw = (ws, mano = 0) => T.handWinner({ mano, rounds: ws.map(w => ({ w })) });
assert.strictEqual(hw([0, 0]), 0);
assert.strictEqual(hw(['tie', 1]), 1);
assert.strictEqual(hw([1, 'tie']), 1);
assert.strictEqual(hw([0, 1, 'tie']), 0);
assert.strictEqual(hw([0, 1, 1]), 1);
assert.strictEqual(hw(['tie', 'tie', 'tie'], 1), 1);
assert.strictEqual(hw(['tie', 'tie', 0], 1), 0);
assert.strictEqual(hw([0, 1]), null);

// Escenario: envido envido querido
let rngSeq = [0.1]; let k = 0;
const rng = () => rngSeq[k++ % rngSeq.length];
let st = T.newGame({ target: 15, flor: false }, ['A', 'B'], Math.random);
st.h.cards = [[C(7, 'oro'), C(6, 'oro'), C(4, 'copa')], [C(1, 'espada'), C(5, 'basto'), C(4, 'basto')]];
const m = st.h.mano, o = 1 - m;
assert(T.apply(st, m, { type: 'env_e' }));
assert(T.apply(st, o, { type: 'env_e' }));
assert(T.apply(st, m, { type: 'quiero' }));
assert.strictEqual(st.score[0], 4); // A tiene 33
// truco, no quiero
assert(T.apply(st, m, { type: 'truco' }));
assert(!T.apply(st, m, { type: 'quiero' }));
assert(T.apply(st, o, { type: 'truco' })); // retruco
assert(T.apply(st, m, { type: 'noquiero' }));
assert.strictEqual(st.score[o], 2);
assert.strictEqual(st.phase, 'handOver');
assert.strictEqual(st.h.reveal.length, 1);

// Escenario: flor vs flor, contraflor querido
st = T.newGame({ target: 30, flor: true }, ['A', 'B']);
st.h.cards = [[C(7, 'oro'), C(6, 'oro'), C(5, 'oro')], [C(1, 'copa'), C(2, 'copa'), C(3, 'copa')]];
let mm = st.h.mano;
assert(T.actions(st, mm).some(a => a.id === 'flor'));
assert(!T.actions(st, mm).some(a => a.id === 'env_e'));
assert(T.apply(st, mm, { type: 'flor' }));
assert(T.apply(st, 1 - mm, { type: 'contraflor' }));
assert(T.apply(st, mm, { type: 'quiero' }));
assert.strictEqual(st.score[0], 6);

// Escenario: envido está primero
st = T.newGame({ target: 15, flor: false }, ['A', 'B']);
mm = st.h.mano;
assert(T.apply(st, mm, { type: 'truco' }));
assert(T.apply(st, 1 - mm, { type: 'env_r' }));
assert(T.apply(st, mm, { type: 'noquiero' }));
assert.strictEqual(st.score[1 - mm], 1);
assert(T.actions(st, 1 - mm).some(a => a.id === 'quiero')); // vuelve el truco
assert(T.apply(st, 1 - mm, { type: 'quiero' }));
assert(T.apply(st, mm, { type: 'play', idx: 0 }));
assert(!T.apply(st, 1 - mm, { type: 'env_e' })); // ya no

// Fuzz: partidas aleatorias completas
for (let g = 0; g < 3000; g++) {
  const s = T.newGame({ target: Math.random() < .5 ? 15 : 30, flor: Math.random() < .5 }, ['A', 'B']);
  let steps = 0;
  while (s.phase !== 'gameOver') {
    if (++steps > 5000) throw new Error('no termina');
    if (s.phase === 'handOver') { assert(T.apply(s, Math.random() < .5 ? 0 : 1, { type: 'next' })); continue; }
    const opts = [];
    for (const p of [0, 1]) {
      for (const a of T.actions(s, p)) opts.push([p, { type: a.id }]);
      const v = T.view(s, p);
      if (v.canPlay) for (const c of v.hand) opts.push([p, { type: 'play', idx: c.i, down: Math.random() < .2 }]);
    }
    assert(opts.length > 0, 'sin acciones');
    // menos mazo para que avance
    let pick = opts[Math.floor(Math.random() * opts.length)];
    if (pick[1].type === 'mazo' && Math.random() < .8) continue;
    assert(T.apply(s, pick[0], pick[1]), 'acción rechazada ' + JSON.stringify(pick));
    JSON.stringify(T.view(s, 0)); JSON.stringify(T.view(s, 1));
  }
  assert(s.score.some(x => x === s.cfg.target));
}
console.log('OK');
