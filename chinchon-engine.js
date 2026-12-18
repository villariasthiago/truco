// ===== Motor de reglas del Chinchón online (2 a 4 jugadores) =====
// Reglamento v2: 50 cartas españolas (48 + 2 comodines), 7 cartas por jugador, corta quien deja 5 puntos o menos,
// el que llega a 100 queda afuera. Todo lo resuelve el sistema (armado de juegos, pegado de cartas, puntajes).
(function (root) {
  const SUITS = ['oro', 'copa', 'espada', 'basto'];
  const LIMITE = 100;
  const MENOS_DIEZ = -10;
  const MAX_JUGADORES = 4;
  const MAX_SUELTO = 5;

  // Carta: { id, n, s }. n = 1..12 (Ancho .. Rey), el comodín es n = 0, s = 'comodin'.
  const val = c => (c.n === 0 ? 50 : c.n);
  const esComodin = c => c.n === 0;

  function mazoNuevo() {
    const d = [];
    let id = 0;
    for (const s of SUITS) for (let n = 1; n <= 12; n++) d.push({ id: id++, n, s });
    d.push({ id: id++, n: 0, s: 'comodin' });
    d.push({ id: id++, n: 0, s: 'comodin' });
    return d;
  }
  function mezclar(a, rng) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------------- Juegos ----------------
  // Un juego: { type: 'group' | 'run', cards: [carta...], as: [{n, s}...] (qué carta representa cada una), num | suit/lo/hi }
  function subconjuntos(arr, min, max) {
    const out = [];
    const n = arr.length;
    for (let m = 1; m < (1 << n); m++) {
      const sub = [];
      for (let i = 0; i < n; i++) if (m & (1 << i)) sub.push(arr[i]);
      if (sub.length >= min && sub.length <= max) out.push(sub);
    }
    return out;
  }

  // Todos los juegos posibles que incluyen a la carta natural c, usando cartas de "pool"
  function juegosCon(c, pool) {
    const res = [];
    const jokers = pool.filter(esComodin);
    // Grupos: 3 o 4 del mismo número, máximo 1 comodín
    const mismos = pool.filter(x => x.n === c.n && x.id !== c.id);
    for (const sub of subconjuntos(mismos, 1, 3)) {
      const nat = [c].concat(sub);
      if (nat.length >= 3) res.push(armarGrupo(nat, null));
      if (jokers.length && nat.length >= 2 && nat.length <= 3) res.push(armarGrupo(nat, jokers[0]));
    }
    // Escaleras: 3 o más seguidas del mismo palo, hasta 2 comodines, al menos 2 naturales
    const porValor = {};
    for (const x of pool) if (x.s === c.s && x.n >= 1) porValor[x.n] = x;
    for (let lo = Math.max(1, c.n - 11); lo <= c.n; lo++) {
      for (let hi = Math.max(c.n, lo + 2); hi <= 12; hi++) {
        let faltan = 0;
        for (let v = lo; v <= hi; v++) if (!porValor[v]) faltan++;
        if (faltan > Math.min(2, jokers.length)) continue;
        if ((hi - lo + 1) - faltan < 2) continue;
        let j = 0;
        const cards = [], as = [];
        for (let v = lo; v <= hi; v++) {
          if (porValor[v]) { cards.push(porValor[v]); as.push({ n: v, s: c.s }); }
          else { cards.push(jokers[j++]); as.push({ n: v, s: c.s }); }
        }
        res.push({ type: 'run', suit: c.s, lo, hi, cards, as });
      }
    }
    return res;
  }
  function armarGrupo(nat, joker) {
    const cards = nat.slice(), as = nat.map(x => ({ n: x.n, s: x.s }));
    if (joker) {
      const usados = nat.map(x => x.s);
      const falta = SUITS.find(s => usados.indexOf(s) < 0);
      cards.push(joker); as.push({ n: nat[0].n, s: falta });
    }
    return { type: 'group', num: nat[0].n, cards, as };
  }

  // Mejor forma de armar juegos con "cards": minimiza los puntos sueltos.
  function resolver(cards) {
    const orden = cards.slice().sort((a, b) => (esComodin(a) - esComodin(b)) || SUITS.indexOf(a.s) - SUITS.indexOf(b.s) || a.n - b.n);
    let best = null;
    function rec(rest, melds, pts, loose) {
      if (best && pts > best.points) return;
      const i = rest.findIndex(x => !esComodin(x));
      if (i < 0) {
        const total = pts + 50 * rest.length;
        const l = loose.concat(rest);
        if (!best || total < best.points || (total === best.points && l.length < best.loose.length)) best = { points: total, melds: melds.slice(), loose: l };
        return;
      }
      const c = rest[i];
      for (const m of juegosCon(c, rest)) {
        const ids = new Set(m.cards.map(x => x.id));
        rec(rest.filter(x => !ids.has(x.id)), melds.concat([m]), pts, loose);
      }
      rec(rest.filter(x => x.id !== c.id), melds, pts + c.n, loose.concat([c]));
    }
    rec(orden, [], 0, []);
    return best;
  }

  // Todas las formas de armar (para elegir la que mejor se pega a la mesa)
  function todasLasFormas(cards) {
    const orden = cards.slice().sort((a, b) => (esComodin(a) - esComodin(b)) || SUITS.indexOf(a.s) - SUITS.indexOf(b.s) || a.n - b.n);
    const out = [];
    function rec(rest, melds, loose) {
      const i = rest.findIndex(x => !esComodin(x));
      if (i < 0) { out.push({ melds, loose: loose.concat(rest) }); return; }
      const c = rest[i];
      for (const m of juegosCon(c, rest)) {
        const ids = new Set(m.cards.map(x => x.id));
        rec(rest.filter(x => !ids.has(x.id)), melds.concat([m]), loose);
      }
      rec(rest.filter(x => x.id !== c.id), melds, loose.concat([c]));
    }
    rec(orden, [], []);
    return out;
  }

  // ---------------- Pegar cartas ----------------
  // Un juego de la mesa se puede ampliar con una carta natural (nunca un comodín):
  //  - grupo: mismo número, palo que no esté (ni el que representa el comodín), máximo 4 cartas
  //  - escalera: la que sigue por arriba o por abajo
  function puedePegar(m, c) {
    if (esComodin(c)) return false;
    if (m.type === 'group') return m.cards.length < 4 && c.n === m.num && !m.as.some(a => a.s === c.s);
    if (c.s !== m.suit) return false;
    return (c.n === m.hi + 1 && m.hi < 12) || (c.n === m.lo - 1 && m.lo > 1);
  }
  function pegar(m, c) {
    if (m.type === 'group') { m.cards.push(c); m.as.push({ n: c.n, s: c.s }); return; }
    if (c.n === m.hi + 1) { m.hi++; m.cards.push(c); m.as.push({ n: c.n, s: c.s }); }
    else { m.lo--; m.cards.unshift(c); m.as.unshift({ n: c.n, s: c.s }); }
  }
  const copiaJuego = m => ({ type: m.type, num: m.num, suit: m.suit, lo: m.lo, hi: m.hi, cards: m.cards.slice(), as: m.as.slice(), owner: m.owner, pegadas: m.pegadas ? m.pegadas.slice() : [] });

  // Pega todo lo que se pueda de "sueltas" a "mesa" (modifica mesa); devuelve las que quedaron.
  function pegarTodo(sueltas, mesa) {
    let rest = sueltas.slice().sort((a, b) => val(b) - val(a));
    for (let cambio = true; cambio;) {
      cambio = false;
      for (let i = 0; i < rest.length && !cambio; i++) {
        const m = mesa.find(x => puedePegar(x, rest[i]));
        if (m) { pegar(m, rest[i]); (m.pegadas = m.pegadas || []).push(rest[i].id); rest.splice(i, 1); cambio = true; }
      }
    }
    return rest;
  }

  // ---------------- Chinchón y corte ----------------
  // 7 cartas seguidas del mismo palo dentro de las 8 (con comodines reemplazando las que faltan, máximo 2)
  function buscarChinchon(cards) {
    const jokers = cards.filter(esComodin);
    let mejor = null;
    for (const s of SUITS) {
      const por = {};
      for (const c of cards) if (c.s === s) por[c.n] = c;
      for (let lo = 1; lo <= 6; lo++) {
        let faltan = 0;
        for (let v = lo; v < lo + 7; v++) if (!por[v]) faltan++;
        if (faltan > Math.min(2, jokers.length)) continue;
        if (!mejor || faltan < mejor.comodines) mejor = { suit: s, lo, comodines: faltan };
      }
    }
    return mejor;
  }

  // ¿Qué pasa si "hand" (8 cartas) corta? null si no puede.
  // kind: 'chinchon' (gana el partido) | 'chinchonComodin' (-10) | 'menosDiez' (las 7 en juegos, -10) | 'resto' (suma lo que sobra)
  function opcionDeCorte(hand) {
    if (hand.length !== 8) return null;
    const ch = buscarChinchon(hand);
    if (ch) {
      const jokers = hand.filter(esComodin);
      const por = {};
      for (const c of hand) if (c.s === ch.suit) por[c.n] = c;
      let j = 0; const cards = [], as = [], usados = new Set();
      for (let v = ch.lo; v < ch.lo + 7; v++) {
        const c = por[v] || jokers[j++];
        cards.push(c); as.push({ n: v, s: ch.suit }); usados.add(c.id);
      }
      const melds = [{ type: 'run', suit: ch.suit, lo: ch.lo, hi: ch.lo + 6, cards, as }];
      const sobra = hand.filter(c => !usados.has(c.id));
      return { kind: ch.comodines ? 'chinchonComodin' : 'chinchon', points: ch.comodines ? MENOS_DIEZ : 0, melds, loose: [], discard: sobra[0] || null };
    }
    // Se corta con la octava carta (la que se descarta boca abajo y no cuenta): quedan 7 en la mano.
    let mejor = null;
    for (const d of hand) {
      if (esComodin(d)) continue; // el comodín no se descarta
      const r = resolver(hand.filter(c => c.id !== d.id));
      if (r.points > MAX_SUELTO) continue;
      const pts = r.points === 0 ? MENOS_DIEZ : r.points; // las 7 en juegos: -10
      if (!mejor || pts < mejor.points || (pts === mejor.points && val(d) > val(mejor.discard))) mejor = { kind: r.points === 0 ? 'menosDiez' : 'resto', points: pts, melds: r.melds, loose: r.loose, discard: d };
    }
    return mejor;
  }

  // ---------------- Estado de la partida ----------------
  let evSeq = 0;
  function ev(st, k, extra) { st.ev.push(Object.assign({ id: ++evSeq, k }, extra || {})); if (st.ev.length > 12) st.ev.shift(); }
  function log(st, t) { st.log.push(t); if (st.log.length > 60) st.log.shift(); }

  // jugadores: [{ name, id }]
  function newGame(jugadores, rng = Math.random) {
    const st = {
      players: jugadores.map(j => ({ name: j.name, id: j.id || j.name })),
      pts: jugadores.map(() => 0), out: jugadores.map(() => false),
      pending: [], manos: [], log: [], ev: [],
      phase: 'playing', handNo: 0, dealer: Math.floor(rng() * jugadores.length),
      winner: null, result: null, ready: [], hands: [], mazo: [], pozo: [], turn: 0, step: 'draw', tomoPozo: null, reshuffles: 0,
    };
    deal(st, rng, true);
    return st;
  }
  const vivos = st => st.players.map((_, i) => i).filter(i => !st.out[i]);
  function siguienteVivo(st, desde) {
    const n = st.players.length;
    for (let k = 1; k <= n; k++) { const i = (desde + k) % n; if (!st.out[i]) return i; }
    return desde;
  }

  // Quien se engancha a mitad del partido: entra con los puntos del que más lleva, en la próxima mano.
  function sePuedeEnganchar(st) { return st.players.length + st.pending.length < MAX_JUGADORES && st.phase !== 'gameOver'; }
  function enganchar(st, p) {
    if (!sePuedeEnganchar(st)) return false;
    if (st.players.some(x => x.id === p.id) || st.pending.some(x => x.id === p.id)) return false;
    st.pending.push({ name: p.name, id: p.id });
    return true;
  }

  function deal(st, rng = Math.random, primera = false) {
    if (!primera) {
      // entran los que se enganchan, con los puntos del que más lleva entre los que siguen en juego
      if (st.pending.length) {
        const top = Math.max(...vivos(st).map(i => st.pts[i]), 0);
        for (const p of st.pending) {
          st.players.push({ name: p.name, id: p.id }); st.pts.push(top); st.out.push(false);
          st.manos.forEach(m => m.push(null));
          log(st, `${p.name} se enganchó con ${top} puntos`);
        }
        st.pending = [];
      }
      st.dealer = siguienteVivo(st, st.dealer);
    }
    const n = st.players.length;
    st.handNo++;
    let mazo = mezclar(mazoNuevo(), rng);
    st.hands = st.players.map(() => []);
    for (let r = 0; r < 7; r++) for (const i of vivos(st)) st.hands[i].push(mazo.pop());
    // la carta que abre el pozo no puede ser un comodín
    let tope = mazo.pop();
    while (esComodin(tope)) { mazo.unshift(tope); tope = mazo.pop(); }
    st.mazo = mazo; st.pozo = [tope]; st.reshuffles = 0;
    st.turn = siguienteVivo(st, st.dealer);
    st.step = 'draw'; st.tomoPozo = null;
    st.phase = 'playing'; st.result = null; st.ready = st.players.map(() => false);
    log(st, `Mano ${st.handNo}: reparte ${st.players[st.dealer].name}`);
    ev(st, 'deal');
    return st;
  }
  const ordenar = (a, b) => (esComodin(a) - esComodin(b)) || SUITS.indexOf(a.s) - SUITS.indexOf(b.s) || a.n - b.n;

  function puedeRobar(st, p) { return st.phase === 'playing' && st.turn === p && st.step === 'draw' && !st.out[p]; }
  function puedeDescartar(st, p) { return st.phase === 'playing' && st.turn === p && st.step === 'discard'; }

  // Antes de cada turno: si se acabó el mazo se mezcla el pozo; la segunda vez termina la mano
  function prepararTurno(st) {
    if (st.mazo.length > 0) return true;
    if (st.reshuffles === 0 && st.pozo.length > 0) {
      st.mazo = mezclar(st.pozo, Math.random); st.pozo = []; st.reshuffles = 1;
      log(st, 'Se acabó el mazo: se mezcla el pozo');
      return true;
    }
    return false;
  }

  function apply(st, p, a, rng = Math.random) {
    if (!a) return false;
    if (a.type === 'robar') {
      if (!puedeRobar(st, p)) return false;
      if (a.de === 'pozo') {
        if (!st.pozo.length) return false;
        const c = st.pozo.pop(); st.hands[p].push(c); st.tomoPozo = c.id;
        log(st, `${st.players[p].name} tomó del pozo`);
      } else {
        const c = st.mazo.pop(); st.hands[p].push(c); st.tomoPozo = null;
        log(st, `${st.players[p].name} robó del mazo`);
      }
      st.step = 'discard';
      ev(st, 'robar', { p, de: a.de === 'pozo' ? 'pozo' : 'mazo' });
      return true;
    }
    if (a.type === 'descartar') {
      if (!puedeDescartar(st, p)) return false;
      const i = st.hands[p].findIndex(c => c.id === a.id);
      if (i < 0) return false;
      const c = st.hands[p][i];
      if (esComodin(c) || c.id === st.tomoPozo) return false;
      st.hands[p].splice(i, 1); st.pozo.push(c); st.tomoPozo = null;
      ev(st, 'descartar', { p });
      st.turn = siguienteVivo(st, p); st.step = 'draw';
      if (!prepararTurno(st)) finMano(st, null, rng);
      return true;
    }
    if (a.type === 'cortar') {
      if (!puedeDescartar(st, p)) return false;
      const op = opcionDeCorte(st.hands[p]);
      if (!op) return false;
      ev(st, 'cortar', { p });
      finMano(st, { p, op }, rng);
      return true;
    }
    if (a.type === 'bajarJuego' || a.type === 'pegar' || a.type === 'deshacer' || a.type === 'auto' || a.type === 'bajado') return accionBaja(st, p, a, rng);
    if (a.type === 'listo') {
      if (st.phase !== 'handOver') return false;
      st.ready[p] = true;
      if (vivos(st).every(i => st.ready[i])) deal(st, rng);
      return true;
    }
    if (a.type === 'siguiente') { // el anfitrión puede forzar el reparto
      if (st.phase !== 'handOver') return false;
      deal(st, rng); return true;
    }
    if (a.type === 'revancha') {
      if (st.phase !== 'gameOver') return false;
      const gente = st.players.concat(st.pending).map(x => ({ name: x.name, id: x.id })).slice(0, MAX_JUGADORES);
      const nuevo = newGame(gente, rng);
      Object.keys(st).forEach(k => delete st[k]); Object.assign(st, nuevo);
      return true;
    }
    return false;
  }

  // Un jugador abandona la partida (se va y no vuelve)
  function sacar(st, p) {
    if (st.out[p] || st.phase === 'gameOver') return false;
    st.out[p] = true; st.pts[p] = Math.max(st.pts[p], LIMITE);
    log(st, `${st.players[p].name} abandonó`);
    const vs = vivos(st);
    if (vs.length <= 1) { terminar(st, vs.length ? vs[0] : null, null); return true; }
    if (st.phase === 'playing') {
      st.mazo.unshift(...st.hands[p]); st.hands[p] = [];
      if (st.turn === p) { st.turn = siguienteVivo(st, p); st.step = 'draw'; st.tomoPozo = null; if (!prepararTurno(st)) finMano(st, null, Math.random); }
    }
    if (st.phase === 'bajando' && st.baja) { st.hands[p] = []; if (st.baja.orden[st.baja.i] === p) avanzarBaja(st, Math.random); }
    if (st.phase === 'handOver') { st.ready[p] = true; if (vivos(st).every(i => st.ready[i])) deal(st, Math.random); }
    return true;
  }

  // ---------------- Fin de mano ----------------
  // Baja sola las cartas de un jugador: arma lo mejor posible y pega todo lo que se pueda (modifica "mesa")
  function autoBajar(hand, mesa, i) {
    let mejor = null;
    for (const forma of todasLasFormas(hand)) {
      const m2 = mesa.map(copiaJuego);
      const propios = forma.melds.map(m => Object.assign(copiaJuego(m), { owner: i }));
      const sueltas = pegarTodo(forma.loose, m2.concat(propios));
      const pts = sueltas.reduce((s, c) => s + val(c), 0);
      if (!mejor || pts < mejor.pts || (pts === mejor.pts && sueltas.length < mejor.sueltas.length)) mejor = { forma, pts, sueltas };
    }
    const propios = mejor.forma.melds.map(m => Object.assign(copiaJuego(m), { owner: i }));
    mesa.push(...propios);
    const antes = mejor.forma.loose.slice();
    const sueltas = pegarTodo(antes, mesa);
    const sid = new Set(sueltas.map(c => c.id));
    return { propios, sueltas, pegadas: antes.filter(c => !sid.has(c.id)) };
  }

  // Juego armado a mano con las cartas elegidas (null si no es válido)
  function armarJuego(cards) {
    const nat = cards.filter(c => !esComodin(c));
    if (cards.length < 3 || nat.length < 2 || new Set(cards.map(c => c.id)).size !== cards.length) return null;
    const ids = new Set(cards.map(c => c.id));
    for (const m of juegosCon(nat[0], cards)) {
      if (m.cards.length === cards.length && m.cards.every(c => ids.has(c.id))) return m;
    }
    return null;
  }

  function finMano(st, corte, rng) {
    const orden = [];
    const empieza = corte ? corte.p : st.turn;
    for (let k = corte ? 1 : 0; k <= st.players.length; k++) {
      const i = (empieza + k) % st.players.length;
      if (!st.out[i] && !(corte && i === corte.p) && orden.indexOf(i) < 0) orden.push(i);
    }
    const mesa = [];
    const filas = st.players.map((pl, i) => ({ p: i, name: pl.name, juegos: [], sueltas: [], pegadas: [], puntos: null }));
    const delta = st.players.map(() => null);
    let kind = 'mazo', ganaChinchon = false;
    if (corte) {
      kind = corte.op.kind;
      const f = filas[corte.p];
      corte.op.melds.forEach(m => { const j = Object.assign(copiaJuego(m), { owner: corte.p }); mesa.push(j); f.juegos.push(j); });
      f.sueltas = corte.op.loose.slice();
      f.descarte = corte.op.discard;
      delta[corte.p] = corte.op.points;
      st.hands[corte.p] = [];
      if (corte.op.kind === 'chinchon') ganaChinchon = true;
    }
    const ctx = { kind, cutter: corte ? corte.p : null, mesa, filas, delta, orden, ganaChinchon, manual: !!corte && !ganaChinchon, i: 0, undo: [], pegadas: {} };
    if (ctx.manual && orden.some(i => !st.out[i])) {
      // el que corta baja sus juegos; los demás bajan y pegan a mano, uno por uno
      st.phase = 'bajando'; st.baja = ctx;
      avanzarBaja(st, rng);
      return;
    }
    cerrarMano(st, ctx);
  }

  function avanzarBaja(st, rng) {
    const b = st.baja;
    while (b.i < b.orden.length && st.out[b.orden[b.i]]) b.i++;
    b.undo = [];
    if (b.i >= b.orden.length) { st.baja = null; cerrarMano(st, b); }
  }

  // Acciones del que está bajando: bajarJuego {ids} | pegar {id, juego} | deshacer | auto | bajado
  function accionBaja(st, p, a, rng) {
    const b = st.baja;
    if (st.phase !== 'bajando' || !b || b.orden[b.i] !== p) return false;
    const hand = st.hands[p];
    const snap = () => b.undo.push({ hand: hand.slice(), mesa: b.mesa.map(copiaJuego), pegadas: (b.pegadas[p] || []).slice() });
    if (a.type === 'bajarJuego') {
      const ids = Array.isArray(a.ids) ? a.ids : [];
      const cards = ids.map(id => hand.find(c => c.id === id));
      if (cards.some(c => !c)) return false;
      const m = armarJuego(cards);
      if (!m) return false;
      snap();
      m.owner = p; m.pegadas = [];
      b.mesa.push(m);
      st.hands[p] = hand.filter(c => ids.indexOf(c.id) < 0);
      log(st, `${st.players[p].name} bajó un juego`);
      ev(st, 'bajar', { p });
      return true;
    }
    if (a.type === 'pegar') {
      const c = hand.find(x => x.id === a.id), m = b.mesa[a.juego];
      if (!c || !m || !puedePegar(m, c)) return false;
      snap();
      pegar(m, c); (m.pegadas = m.pegadas || []).push(c.id);
      (b.pegadas[p] = b.pegadas[p] || []).push(c.id);
      st.hands[p] = hand.filter(x => x.id !== c.id);
      ev(st, 'bajar', { p });
      return true;
    }
    if (a.type === 'deshacer') {
      const s = b.undo.pop();
      if (!s) return false;
      st.hands[p] = s.hand; b.mesa = s.mesa; b.pegadas[p] = s.pegadas;
      return true;
    }
    if (a.type === 'auto') {
      const r = autoBajar(hand, b.mesa, p);
      st.hands[p] = r.sueltas;
      b.pegadas[p] = (b.pegadas[p] || []).concat(r.pegadas.map(c => c.id));
    } else if (a.type !== 'bajado') return false;
    b.i++;
    avanzarBaja(st, rng);
    return true;
  }

  function cerrarMano(st, ctx) {
    const { kind, cutter, mesa, filas, delta, orden, ganaChinchon } = ctx;
    if (ganaChinchon) {
      for (const i of orden) { delta[i] = LIMITE; filas[i].sueltas = st.hands[i].slice(); }
    } else if (ctx.manual) {
      for (const i of orden) {
        if (st.out[i]) continue;
        const sueltas = st.hands[i].slice();
        filas[i].juegos = mesa.filter(m => m.owner === i);
        filas[i].sueltas = sueltas;
        const peg = new Set(ctx.pegadas[i] || []);
        filas[i].pegadas = (ctx.pegadas[i] || []).slice();
        delta[i] = sueltas.reduce((s, c) => s + val(c), 0);
      }
    } else {
      for (const i of orden) {
        // sin corte: cada uno arma lo mejor que puede con lo suyo
        const r = autoBajar(st.hands[i], mesa, i);
        filas[i].juegos = r.propios; filas[i].sueltas = r.sueltas; filas[i].pegadas = r.pegadas;
        delta[i] = r.sueltas.reduce((s, c) => s + val(c), 0);
      }
    }
    // puntajes y eliminados
    const fila = st.players.map(() => null);
    st.players.forEach((_, i) => {
      if (st.out[i]) return;
      fila[i] = delta[i];
      st.pts[i] += delta[i];
      filas[i].puntos = delta[i];
    });
    st.manos.push(fila);
    const antes = st.out.slice();
    st.players.forEach((_, i) => { if (!st.out[i] && st.pts[i] >= LIMITE) st.out[i] = true; });
    const res = { kind, cutter, mesa, filas: filas.filter(f => !antes[f.p]), delta, nuevosFuera: st.players.map((_, i) => st.out[i] && !antes[i]) };
    st.result = res;
    st.phase = 'handOver'; st.baja = null;
    const vs = vivos(st);
    if (ganaChinchon) return terminar(st, cutter, res);
    if (vs.length <= 1) {
      let g;
      if (vs.length === 1) g = vs[0];
      else g = desempate(st, delta, cutter);
      return terminar(st, g, res);
    }
    log(st, resumen(st, res));
  }
  function desempate(st, delta, cutter) {
    const idx = st.players.map((_, i) => i);
    const min = Math.min(...idx.map(i => st.pts[i]));
    let c = idx.filter(i => st.pts[i] === min);
    if (c.length > 1 && cutter !== null && c.indexOf(cutter) >= 0) return cutter;
    if (c.length > 1) { const m2 = Math.min(...c.map(i => delta[i] === null ? 1e9 : delta[i])); c = c.filter(i => delta[i] === m2); }
    return c[0];
  }
  function terminar(st, g, res) {
    st.phase = 'gameOver'; st.winner = g;
    if (res) st.result = res;
    log(st, g === null ? 'Partido terminado' : `🏆 Ganó ${st.players[g].name}`);
    ev(st, 'fin');
  }
  function resumen(st, res) {
    const quien = res.cutter === null ? 'Se acabó el mazo' : `Cortó ${st.players[res.cutter].name}`;
    return `${quien}: ` + st.players.map((pl, i) => res.delta[i] === null ? null : `${pl.name} ${res.delta[i] > 0 ? '+' : ''}${res.delta[i]}`).filter(Boolean).join(', ');
  }

  // ---------------- Vista para un jugador ----------------
  // Mano ordenada para mostrar: primero los juegos (cada uno con su índice), después las sueltas
  function manoAgrupada(hand) {
    if (!hand.length) return { cartas: [], sueltos: 0 };
    const r = resolver(hand);
    const cartas = [];
    r.melds.forEach((m, k) => m.cards.forEach(c => cartas.push({ c, g: k })));
    r.loose.slice().sort((a, b) => val(b) - val(a)).forEach(c => cartas.push({ c, g: -1 }));
    return { cartas, sueltos: r.points };
  }

  function view(st, p) {
    const v = {
      phase: st.phase, handNo: st.handNo, names: st.players.map(x => x.name), pts: st.pts.slice(), out: st.out.slice(),
      dealer: st.dealer, turn: st.turn, step: st.step, me: p, mazo: st.mazo.length, pozo: st.pozo.slice(-3), pozoN: st.pozo.length,
      log: st.log.slice(-40), ev: st.ev, pending: st.pending.map(x => x.name), winner: st.winner,
      ready: st.ready.slice(), result: st.result, manos: st.manos, reshuffles: st.reshuffles,
    };
    if (p !== null && p !== undefined && st.hands[p]) {
      const g = manoAgrupada(st.hands[p]);
      v.hand = g.cartas; v.sueltos = g.sueltos; v.nHand = st.hands[p].length;
      v.puedeRobar = puedeRobar(st, p);
      v.puedeDescartar = puedeDescartar(st, p);
      v.noDescartar = st.tomoPozo;
      if (v.puedeDescartar) {
        const op = opcionDeCorte(st.hands[p]);
        v.corte = op ? { kind: op.kind, points: op.points } : null;
      }
    }
    if (st.phase === 'bajando' && st.baja) {
      const b = st.baja, turno = b.orden[b.i];
      v.baja = { mesa: b.mesa.map(copiaJuego), turno, cortó: b.cutter, puedeDeshacer: turno === p && b.undo.length > 0, cola: b.orden.slice(b.i) };
    }
    v.cuentas = st.players.map((_, i) => (st.hands[i] ? st.hands[i].length : 0));
    return v;
  }

  const api = { newGame, apply, view, deal, sacar, enganchar, sePuedeEnganchar, resolver, todasLasFormas, opcionDeCorte, buscarChinchon, puedePegar, pegarTodo, armarJuego, mazoNuevo, mezclar, val, esComodin, vivos, siguienteVivo, SUITS, LIMITE, MAX_JUGADORES };
  if (typeof module !== 'undefined') module.exports = api; else root.Chin = api;
})(typeof window !== 'undefined' ? window : globalThis);
