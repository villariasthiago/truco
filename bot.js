// ===== Rival de la PC para el Truco (jugador 1) =====
// Decide una acción a partir de su propia mano y de lo que está en la mesa.
// No mira las cartas del rival. Requiere el motor `Truco` (engine.js).
const Bot = (() => {
  const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
  const chance = p => Math.random() < p;

  // Qué tan buena es una carta, de 0.2 (floja) a 3 (matadora)
  const weight = r => (r >= 13 ? 3 : r >= 11 ? 2.5 : r === 10 ? 2 : r === 9 ? 1.6 : r === 8 ? 1.2 : r >= 5 ? 0.6 : 0.2);

  function pending(h) {
    if (h.flor.pending) return 'flor';
    if (h.env.pending) return 'env';
    if (h.env.decl) return 'decl';
    if (h.truco.pending) return 'truco';
    return null;
  }

  function unplayed(h, p) {
    return h.cards[p].map((c, i) => ({ c, i, r: Truco.rank(c) })).filter(x => !h.played[p].includes(x.i));
  }

  // Fuerza de la mano para el truco: cartas que le quedan + cómo viene la mano
  function strength(h, p) {
    let s = unplayed(h, p).reduce((a, x) => a + weight(x.r), 0);
    const first = h.rounds[0];
    if (h.rounds.length > 1) {
      if (first.w === 'tie') s += 1;
      else if (first.w === p) s += 1.6;
      else s -= 0.8;
    }
    return s;
  }

  const has = (ids, id) => ids.includes(id);
  const first = (ids, list) => list.find(x => ids.includes(x)) || null;

  function decide(st, p) {
    if (!st || st.phase !== 'playing') return null;
    const h = st.h, o = 1 - p;
    const acts = Truco.actions(st, p), ids = acts.map(a => a.id);
    const pend = pending(h);
    const canPlayNow = !pend && h.turn === p;
    if (!ids.length && !canPlayNow) return null;

    const T = Truco.tanto(h.cards[p]).pts;
    const S = strength(h, p);

    // ---- Responder ----
    if (pend === 'decl') {
      const d = h.env.decl;
      const theirs = d.said[o];
      if (typeof theirs === 'number' && T <= theirs) return { type: 'buenas' };
      return { type: 'say' };
    }

    if (pend === 'flor') {
      const F = Truco.florPts(h.cards[p]);
      if (has(ids, 'achico')) { // me cantaron flor y yo también tengo (o no)
        if (F >= 36 && has(ids, 'contraflorresto') && chance(0.3)) return { type: 'contraflorresto' };
        if (F >= 34 && has(ids, 'contraflor')) return { type: 'contraflor' };
        return { type: 'achico' };
      }
      return { type: F >= 33 ? 'quiero' : 'noquiero' };
    }

    if (pend === 'env') {
      if (has(ids, 'flor')) return { type: 'flor' };
      const calls = h.env.calls;
      const need = calls.includes('f') ? 31 : calls.includes('r') || calls.filter(x => x === 'e').length >= 2 ? 28 : 25;
      const t = T + rnd(-1.5, 1.5) + (h.mano === p ? 1 : 0);
      if (T >= 30 && chance(0.4)) { const up = first(ids, ['env_f', 'env_r']); if (up && (up === 'env_r' || T >= 32)) return { type: up }; }
      if (T >= 28 && has(ids, 'env_e') && chance(0.25)) return { type: 'env_e' };
      if (t >= need) return { type: 'quiero' };
      if (chance(0.06)) return { type: 'quiero' }; // a veces se la juega
      return { type: 'noquiero' };
    }

    if (pend === 'truco') {
      if (has(ids, 'flor')) return { type: 'flor' };
      const lvl = h.truco.pending.level; // 1 truco, 2 retruco, 3 vale cuatro
      const need = [0, 3.3, 4.3, 5.2][lvl];
      const s = S + rnd(-0.8, 0.8);
      if (S >= 5.3 && has(ids, 'truco') && chance(0.4)) return { type: 'truco' };
      if (s >= need) return { type: 'quiero' };
      if (chance(0.07)) return { type: 'quiero' };
      return { type: 'noquiero' };
    }

    // ---- Mi turno ----
    if (has(ids, 'flor')) return { type: 'flor' };

    if (has(ids, 'env_e')) {
      let pCall = T >= 29 ? 0.75 : T >= 26 ? 0.5 : T >= 24 ? 0.2 : 0.07;
      if (h.mano === p) pCall += 0.05;
      if (chance(pCall)) {
        if (T >= 31 && has(ids, 'env_r') && chance(0.5)) return { type: 'env_r' };
        if (T >= 33 && has(ids, 'env_f') && chance(0.25)) return { type: 'env_f' };
        return { type: 'env_e' };
      }
    }

    if (has(ids, 'truco')) {
      const raising = h.truco.level > 0; // ya está cantado y el truco es mío
      let pCall = S >= 5.2 ? 0.5 : S >= 4.2 ? 0.28 : S >= 3.2 && h.rounds.length > 1 && h.rounds[0].w === p ? 0.35 : 0.04;
      if (raising) pCall *= 0.5;
      if (chance(pCall)) return { type: 'truco' };
    }

    // ---- Tirar carta ----
    if (!canPlayNow) return null;
    const mine = unplayed(h, p).sort((a, b) => a.r - b.r);
    const round = h.rounds[h.rounds.length - 1];
    const opp = round.c[o];
    let pick;
    if (opp) {
      const ov = opp.down ? 0 : Truco.rank(opp.card);
      const win = mine.filter(x => x.r > ov);
      const tie = mine.filter(x => x.r === ov);
      if (win.length) pick = win[0];                 // gana con la más baja que alcance
      else if (tie.length && h.rounds.length === 1) pick = tie[0]; // parda
      else pick = mine[0];                           // no llega: tira la peor
    } else if (mine.length === 1) {
      pick = mine[0];
    } else if (h.rounds.length === 1) {
      pick = chance(0.5) || mine[mine.length - 1].r >= 13 ? mine[mine.length - 1] : mine[Math.floor(mine.length / 2)];
    } else {
      pick = mine[mine.length - 1];                  // ya perdió o empató la primera: va con la mejor
    }
    return { type: 'play', idx: pick.i };
  }

  // Si la acción elegida no vale, una salida segura para no trabar la partida
  function fallback(st, p) {
    const h = st.h;
    const acts = Truco.actions(st, p).map(a => a.id);
    if (!pending(h) && h.turn === p) {
      const c = unplayed(h, p)[0];
      if (c) return { type: 'play', idx: c.i };
    }
    return acts.length ? { type: first(acts, ['quiero', 'say', 'buenas', 'noquiero', 'achico']) || acts[0] } : null;
  }

  return { decide, fallback };
})();
if (typeof module !== 'undefined') module.exports = Bot;
