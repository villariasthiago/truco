const X = require('./chinchon-engine.js');
const assert = require('assert');
let nid = 100;
const K = (n, s) => ({ id: nid++, n, s });
const J = () => ({ id: nid++, n: 0, s: 'comodin' });

// mazo
const mz = X.mazoNuevo();
assert.strictEqual(mz.length, 50);
assert.strictEqual(mz.filter(c => c.n === 0).length, 2);

// armado
let r = X.resolver([K(7, 'oro'), K(7, 'copa'), K(7, 'espada'), K(1, 'basto'), K(2, 'oro'), K(3, 'oro'), K(4, 'oro')]);
assert.strictEqual(r.points, 1);
// ancho solo al principio: 12-1 no es escalera
r = X.resolver([K(11, 'oro'), K(12, 'oro'), K(1, 'oro')]);
assert.strictEqual(r.points, 24);
r = X.resolver([K(1, 'oro'), K(2, 'oro'), K(3, 'oro')]);
assert.strictEqual(r.points, 0);
// comodín en escalera y grupo
r = X.resolver([K(5, 'copa'), J(), K(7, 'copa')]);
assert.strictEqual(r.points, 0);
r = X.resolver([K(5, 'copa'), K(5, 'oro'), J()]);
assert.strictEqual(r.points, 0);
// grupo con 2 comodines no vale; escalera con 2 sí
r = X.resolver([K(5, 'copa'), J(), J()]);
assert.strictEqual(r.points, 5 + 100);
r = X.resolver([K(5, 'copa'), K(8, 'copa'), J(), J()]);
assert.strictEqual(r.points, 0);
// comodín suelto 50
assert.strictEqual(X.resolver([K(12, 'oro'), J()]).points, 62);

// corte
// se corta con la octava carta: quedan 7 en la mano
let h = [K(1, 'oro'), K(2, 'oro'), K(3, 'oro'), K(9, 'copa'), K(9, 'oro'), K(9, 'espada'), K(5, 'basto'), K(12, 'basto')];
let op = X.opcionDeCorte(h);
assert(op && op.kind === 'resto' && op.points === 5 && op.discard.n === 12, JSON.stringify(op && [op.kind, op.points]));
h = [K(1, 'oro'), K(2, 'oro'), K(3, 'oro'), K(6, 'basto'), K(7, 'copa'), K(12, 'copa'), K(11, 'espada'), K(4, 'basto')];
assert.strictEqual(X.opcionDeCorte(h), null); // sobran demasiados puntos aunque descarte uno
// las 7 en juegos y la octava descartada = -10
h = [K(1, 'oro'), K(2, 'oro'), K(3, 'oro'), K(9, 'copa'), K(9, 'oro'), K(9, 'espada'), K(9, 'basto'), K(12, 'basto')];
op = X.opcionDeCorte(h);
assert.strictEqual(op.kind, 'menosDiez'); assert.strictEqual(op.points, -10); assert.strictEqual(op.discard.n, 12);
// las 8 en juegos: también se corta con una de ellas, quedan 7 en juegos
h = [K(1, 'oro'), K(2, 'oro'), K(3, 'oro'), K(9, 'copa'), K(9, 'oro'), K(9, 'espada'), K(9, 'basto'), K(4, 'oro')];
op = X.opcionDeCorte(h);
assert.strictEqual(op.kind, 'menosDiez'); assert(op.discard && op.melds.reduce((n, m) => n + m.cards.length, 0) === 7);
// chinchón
h = [1, 2, 3, 4, 5, 6, 7].map(n => K(n, 'copa')).concat([K(12, 'oro')]);
op = X.opcionDeCorte(h);
assert.strictEqual(op.kind, 'chinchon');
h = [1, 2, 3, 4, 5, 6].map(n => K(n, 'copa')).concat([J(), K(12, 'oro')]);
op = X.opcionDeCorte(h);
assert.strictEqual(op.kind, 'chinchonComodin'); assert.strictEqual(op.points, -10);
// no se corta con comodín suelto
h = [K(1, 'oro'), K(2, 'oro'), K(3, 'oro'), K(9, 'copa'), K(9, 'oro'), K(9, 'espada'), K(9, 'basto'), J()];
op = X.opcionDeCorte(h);
assert.strictEqual(op.kind, 'menosDiez'); // el comodín completa la escalera 1-2-3-4 y se descarta una
// pegar
const g = { type: 'group', num: 7, cards: [K(7, 'oro'), K(7, 'copa'), K(7, 'espada')], as: [{ n: 7, s: 'oro' }, { n: 7, s: 'copa' }, { n: 7, s: 'espada' }] };
assert(X.puedePegar(g, K(7, 'basto')));
assert(!X.puedePegar(g, K(8, 'basto')));
const run = { type: 'run', suit: 'oro', lo: 3, hi: 5, cards: [], as: [] };
assert(X.puedePegar(run, K(6, 'oro')) && X.puedePegar(run, K(2, 'oro')) && !X.puedePegar(run, K(7, 'oro')));
assert(!X.puedePegar({ type: 'run', suit: 'oro', lo: 1, hi: 5, cards: [], as: [] }, K(12, 'oro')));

// partidas completas al azar
function robot(st, p) {
  const v = X.view(st, p);
  if (v.puedeRobar) return { type: 'robar', de: v.pozoN && Math.random() < 0.3 ? 'pozo' : 'mazo' };
  if (v.puedeDescartar) {
    if (v.corte && Math.random() < 0.9) return { type: 'cortar' };
    const ok = v.hand.map(x => x.c).filter(c => c.n !== 0 && c.id !== v.noDescartar);
    const loose = v.hand.filter(x => x.g < 0).map(x => x.c).filter(c => ok.some(o => o.id === c.id));
    const pool = loose.length ? loose : ok;
    return { type: 'descartar', id: pool[0].id };
  }
  return null;
}
let cortes = 0, chin = 0, mazos = 0, partidas = 0;
// armar a mano
assert(X.armarJuego([K(4, 'oro'), K(5, 'oro'), K(6, 'oro')]));
assert(X.armarJuego([K(7, 'oro'), K(7, 'copa'), K(7, 'basto'), K(7, 'espada')]));
assert(X.armarJuego([K(7, 'oro'), K(7, 'copa'), J()]));
assert(!X.armarJuego([K(7, 'oro'), K(7, 'copa')]));
assert(!X.armarJuego([K(4, 'oro'), K(5, 'copa'), K(6, 'oro')]));
assert(!X.armarJuego([K(7, 'oro'), J(), J()]));

for (let g = 0; g < 400; g++) {
  const n = 2 + (g % 3);
  const st = X.newGame(Array.from({ length: n }, (_, i) => ({ name: 'J' + i, id: 'j' + i })));
  let pasos = 0;
  while (st.phase !== 'gameOver') {
    if (++pasos > 20000) throw new Error('no termina');
    if (st.phase === 'bajando') {
      const q = st.baja.orden[st.baja.i];
      assert(!st.out[q]);
      if (Math.random() < 0.4) { assert(X.apply(st, q, { type: 'auto' })); continue; }
      // a mano: baja lo que arma el resolvedor, pega lo que pueda, prueba deshacer y termina
      const r = X.resolver(st.hands[q]);
      for (const m of r.melds) assert(X.apply(st, q, { type: 'bajarJuego', ids: m.cards.map(c => c.id) }), 'bajarJuego');
      if (Math.random() < 0.3 && st.baja.undo.length) { const n = st.hands[q].length; assert(X.apply(st, q, { type: 'deshacer' })); assert(st.hands[q].length > n); continue; }
      for (let again = true; again;) {
        again = false;
        for (const c of st.hands[q].slice()) {
          const j = st.baja.mesa.findIndex(m => X.puedePegar(m, c));
          if (j >= 0) { assert(X.apply(st, q, { type: 'pegar', id: c.id, juego: j })); again = true; break; }
        }
      }
      assert(!X.apply(st, (q + 1) % n, { type: 'bajado' }) || n === 1); // fuera de turno no vale
      assert(X.apply(st, q, { type: 'bajado' }));
      continue;
    }
    if (st.phase === 'handOver') {
      if (st.result.kind === 'chinchon') chin++; else if (st.result.kind === 'mazo') mazos++; else cortes++;
      for (let i = 0; i < n; i++) X.apply(st, i, { type: 'listo' });
      continue;
    }
    const p = st.turn;
    const a = robot(st, p);
    assert(a, 'sin acción');
    assert(X.apply(st, p, a), 'rechazada ' + JSON.stringify(a));
    // nunca más de 8 ni menos de 7 cartas
    st.hands.forEach((h, i) => { if (!st.out[i]) assert(h.length === 7 || h.length === 8 || st.phase !== 'playing'); });
    JSON.stringify(X.view(st, p));
    // todas las cartas existen una sola vez
    if (st.phase === 'playing') { const ids = [].concat(...st.hands, st.mazo, st.pozo).map(c => c.id); assert.strictEqual(new Set(ids).size, ids.length); }
  }
  partidas++;
  assert(st.winner !== null);
  assert(st.pts.some(x => x >= 100) || st.result.kind === 'chinchon' || st.out.filter(Boolean).length);
}
console.log('chinchón online OK', { partidas, cortes, chin, mazos });

// engancharse y abandono
{
  const st = X.newGame([{ name: 'A', id: 'a' }, { name: 'B', id: 'b' }]);
  st.pts = [40, 70];
  assert(X.enganchar(st, { name: 'C', id: 'c' }));
  assert(!X.enganchar(st, { name: 'C', id: 'c' }));
  assert(X.enganchar(st, { name: 'D', id: 'd' }));
  assert(!X.enganchar(st, { name: 'E', id: 'e' })); // máximo 4
  X.deal(st);
  assert.strictEqual(st.players.length, 4);
  assert.deepStrictEqual(st.pts.slice(2), [70, 70]); // entran con los puntos del que más lleva
  assert(st.hands.every(h => h.length === 7));
  // abandono: queda uno y gana
  const s2 = X.newGame([{ name: 'A', id: 'a' }, { name: 'B', id: 'b' }, { name: 'C', id: 'c' }]);
  X.sacar(s2, 0); assert.strictEqual(s2.phase, 'playing');
  X.sacar(s2, 1); assert.strictEqual(s2.phase, 'gameOver'); assert.strictEqual(s2.winner, 2);
}
// llegar a 100 elimina, y chinchón natural deja a todos afuera
{
  const st = X.newGame([{ name: 'A', id: 'a' }, { name: 'B', id: 'b' }]);
  st.pts = [0, 0];
  st.turn = 0; st.step = 'discard'; st.tomoPozo = null;
  st.hands[0] = [1, 2, 3, 4, 5, 6, 7].map(n => ({ id: 900 + n, n, s: 'oro' })).concat([{ id: 950, n: 12, s: 'copa' }]);
  assert(X.apply(st, 0, { type: 'cortar' }));
  assert.strictEqual(st.phase, 'gameOver'); assert.strictEqual(st.winner, 0);
  assert.deepStrictEqual(st.pts, [0, 100]);
}
console.log('enganche y abandono OK');
