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

// Escenario: envido envido querido -> cada uno canta sus puntos
let st = T.newGame({ target: 15, flor: false }, ['A', 'B'], Math.random);
st.h.cards = [[C(7, 'oro'), C(6, 'oro'), C(4, 'copa')], [C(1, 'espada'), C(5, 'basto'), C(4, 'basto')]];
const m = st.h.mano, o = 1 - m;
assert(T.apply(st, m, { type: 'env_e' }));
assert(T.apply(st, o, { type: 'env_e' }));
assert(T.apply(st, m, { type: 'quiero' }));
assert.strictEqual(st.score[0] + st.score[1], 0); // todavia no se anoto nada
assert.deepStrictEqual(T.actions(st, m).map(a => a.id), ['say']); // el que canta primero no puede decir "son buenas"
assert(!T.apply(st, m, { type: 'buenas' }));
assert.strictEqual(T.actions(st, o).length, 0);
assert(!T.apply(st, o, { type: 'say' })); // no es su turno de cantar
assert(!T.apply(st, m, { type: 'play', idx: 0 })); // no se puede jugar mientras se cantan puntos
assert(T.apply(st, m, { type: 'say' }));
// el otro responde solo: A tiene 33 y B 29
assert.strictEqual(st.score[0], 4);
assert(st.h.shown[0] && st.h.shown[0].cards.length === 2);
assert.strictEqual(T.view(st, 1).shown.opp.cards.length, 0); // las cartas no se ven hasta que termina la mano
assert.strictEqual(T.view(st, 1).shown.opp.label, '33');
assert.strictEqual(st.h.env.decl, null);
// truco, no quiero
assert(T.apply(st, m, { type: 'truco' }));
assert(!T.apply(st, m, { type: 'quiero' }));
assert(T.apply(st, o, { type: 'truco' })); // retruco
assert(T.apply(st, m, { type: 'noquiero' }));
assert.strictEqual(st.score[o] + st.score[m] - 4, 2);
assert.strictEqual(st.phase, 'handOver');
assert.strictEqual(T.actions(st, 0).length, 0); // la siguiente mano es automatica
assert(T.apply(st, 0, { type: 'next' }));

// Escenario: el mano tiene menos puntos y canta; el pie lo supera y canta los suyos
st = T.newGame({ target: 15, flor: false }, ['A', 'B']);
let mm = st.h.mano;
st.h.cards[mm] = [C(7, 'oro'), C(6, 'copa'), C(4, 'basto')];  // 7
st.h.cards[1 - mm] = [C(7, 'copa'), C(6, 'copa'), C(4, 'oro')]; // 33
assert(T.apply(st, mm, { type: 'env_r' }));
assert(T.apply(st, 1 - mm, { type: 'quiero' }));
assert(T.apply(st, mm, { type: 'say' }));
assert.strictEqual(st.score[1 - mm], 3);
assert(st.h.shown[1 - mm]);
// el pie no supera al mano: dice "son buenas" solo y no muestra nada
st = T.newGame({ target: 15, flor: false }, ['A', 'B']);
st.h.cards = [[C(7, 'oro'), C(6, 'oro'), C(4, 'copa')], [C(1, 'espada'), C(5, 'basto'), C(4, 'basto')]];
mm = st.h.mano;
st.h.cards[mm] = [C(7, 'oro'), C(6, 'oro'), C(4, 'copa')];
st.h.cards[1 - mm] = [C(1, 'espada'), C(5, 'basto'), C(4, 'basto')];
assert(T.apply(st, mm, { type: 'env_e' }));
assert(T.apply(st, 1 - mm, { type: 'quiero' }));
assert(T.apply(st, mm, { type: 'say' }));
assert.strictEqual(st.score[mm], 2);
assert.strictEqual(st.h.shown[1 - mm], null);
assert.strictEqual(st.h.env.decl, null);
// empate de tanto: gana el mano
st = T.newGame({ target: 15, flor: false }, ['A', 'B']);
st.h.cards = [[C(7, 'oro'), C(6, 'oro'), C(4, 'copa')], [C(7, 'copa'), C(6, 'copa'), C(4, 'basto')]];
mm = st.h.mano;
assert(T.apply(st, mm, { type: 'env_e' })); assert(T.apply(st, 1 - mm, { type: 'quiero' }));
assert(T.apply(st, mm, { type: 'say' }));
assert.strictEqual(st.score[mm], 2); // empate: gana el mano
// eventos
assert(st.ev.some(e => e.k === 'pts'));
assert(T.view(st, 0).ev.length > 0);

// Escenario: flor vs flor, contraflor querido
st = T.newGame({ target: 30, flor: true }, ['A', 'B']);
st.h.cards = [[C(7, 'oro'), C(6, 'oro'), C(5, 'oro')], [C(1, 'copa'), C(2, 'copa'), C(3, 'copa')]];
mm = st.h.mano;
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

// --- mazo: el mano que se va al mazo antes de que se cante envido pierde 2 (ASART 8.4)
{
  const T = require('./engine.js');
  const st = T.newGame({ target: 30, flor: false }, ['A', 'B']);
  const mano = st.h.mano, pie = 1 - mano;
  const before = st.score.slice();
  const ok = T.apply(st, mano, { type: 'mazo' });
  if (!ok || st.score[pie] - before[pie] !== 2) throw new Error('mazo del mano debería dar 2 puntos, dio ' + (st.score[pie] - before[pie]));
  // pie se va al mazo después de que el mano jugó su carta: solo 1
  const s2 = T.newGame({ target: 30, flor: false }, ['A', 'B']);
  const m2 = s2.h.mano;
  T.apply(s2, m2, { type: 'play', idx: 0, down: false });
  const b2 = s2.score.slice();
  T.apply(s2, 1 - m2, { type: 'mazo' });
  if (s2.score[m2] - b2[m2] !== 1) throw new Error('mazo del pie tras la carta del mano debería dar 1');
  // falta envido: ambos en malas a 30 vale 30
  const s3 = T.newGame({ target: 30, flor: false }, ['A', 'B']); s3.score = [10, 7];
  console.log('mazo OK');
}

// Chinchón
const CH = require('./chinchon.js');
assert.deepStrictEqual(CH.estado([[100, 5]], 2).fuera, [false, false]); // 100 justo sigue
assert.strictEqual(CH.estado([[101, 5]], 2).ganador, 1);
assert.strictEqual(CH.estado([[30, -10]], 2).tot[1], -10);
assert.strictEqual(CH.estado([[101, 5, 7]], 3).terminado, false);
assert.strictEqual(CH.estado([[101, 5, 7], [null, 100, 0]], 3).ganador, 2);
assert.strictEqual(CH.estado([[105, 120]], 2).ganador, 0);
assert.strictEqual(CH.estado([[105, 105]], 2).terminado, true);
assert.strictEqual(CH.quienReparte([], 4, 0), 0);
assert.strictEqual(CH.quienReparte([[0, 101, 0]], 3, 0), 2); // saltea al eliminado
console.log('chinchón OK');

// Flor: se compara como el envido (20 + las dos cartas más altas; las figuras valen 0)
assert.strictEqual(T.florPts([C(7, 'oro'), C(6, 'oro'), C(4, 'oro')]), 33);
assert.strictEqual(T.florPts([C(12, 'copa'), C(11, 'copa'), C(10, 'copa')]), 20);
assert.strictEqual(T.florPts([C(5, 'basto'), C(12, 'basto'), C(1, 'basto')]), 26);
console.log('flor OK');
require('./test-chinchon.js');
