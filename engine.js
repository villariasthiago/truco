// ===== Motor de reglas del Truco argentino (2 jugadores) =====
const Truco = (() => {
  const SUITS = ['espada', 'basto', 'oro', 'copa'];
  const NUMS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  const TRUCO_NAMES = ['', 'Truco', 'Retruco', 'Vale cuatro'];
  const TRUCO_SAY = ['', 'Truco', 'Quiero retruco', 'Quiero vale cuatro'];
  const TRUCO_VAL = [1, 2, 3, 4];
  const ENV_NAMES = { e: 'Envido', r: 'Real envido', f: 'Falta envido' };
  const ENV_VAL = { e: 2, r: 3 };

  function rank(c) {
    const { n, s } = c;
    if (n === 1 && s === 'espada') return 14;
    if (n === 1 && s === 'basto') return 13;
    if (n === 7 && s === 'espada') return 12;
    if (n === 7 && s === 'oro') return 11;
    if (n === 3) return 10;
    if (n === 2) return 9;
    if (n === 1) return 8;
    if (n === 12) return 7;
    if (n === 11) return 6;
    if (n === 10) return 5;
    if (n === 7) return 4;
    if (n === 6) return 3;
    if (n === 5) return 2;
    return 1;
  }
  const ev = c => (c.n >= 10 ? 0 : c.n);
  const cardName = c => `${c.n} de ${c.s}`;

  function tanto(hand) {
    let best = null;
    for (let i = 0; i < hand.length; i++)
      for (let j = i + 1; j < hand.length; j++)
        if (hand[i].s === hand[j].s) {
          const pts = 20 + ev(hand[i]) + ev(hand[j]);
          if (!best || pts > best.pts) best = { pts, cards: [hand[i], hand[j]] };
        }
    if (best) return best;
    let c = hand[0];
    for (const x of hand) if (ev(x) > ev(c)) c = x;
    return { pts: ev(c), cards: [c] };
  }
  const hasFlor = h => h.length === 3 && h.every(c => c.s === h[0].s);
  const florPts = h => 20 + h.map(ev).sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0); // como el envido: las dos cartas más altas

  function shuffle(rng) {
    const d = [];
    for (const s of SUITS) for (const n of NUMS) d.push({ n, s });
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }

  function log(st, txt) {
    st.logCount = (st.logCount || 0) + 1;
    st.log.push(txt);
    if (st.log.length > 80) st.log.shift();
  }
  // Eventos para sonido / globos de canto (el cliente los reproduce una sola vez)
  function cant(st, p, say, k, extra) {
    st.evId = (st.evId || 0) + 1;
    if (!st.ev) st.ev = [];
    st.ev.push(Object.assign({ id: st.evId, p, say, k }, extra || {}));
    if (st.ev.length > 24) st.ev.shift();
  }

  // ---------- Creación ----------
  function newGame(cfg, names, rng = Math.random) {
    const st = {
      cfg: { target: cfg.target === 30 ? 30 : 15, flor: !!cfg.flor },
      names: names.slice(),
      score: [0, 0],
      handNo: 0,
      nextMano: rng() < 0.5 ? 0 : 1,
      phase: 'playing',
      winner: null,
      log: [],
      ev: [],
      evId: 0,
      h: null,
    };
    deal(st, rng);
    return st;
  }

  function deal(st, rng = Math.random) {
    const d = shuffle(rng);
    const mano = st.nextMano;
    st.nextMano = 1 - mano;
    st.handNo++;
    st.phase = 'playing';
    st.h = {
      mano,
      cards: [d.slice(0, 3), d.slice(3, 6)],
      played: [[], []],
      rounds: [{ c: [null, null], first: mano, w: null }],
      turn: mano,
      truco: { level: 0, owner: null, pending: null },
      env: { done: false, calls: [], pending: null, winner: null, accepted: false, decl: null, pts: 0 },
      flor: { sung: [false, false], done: false, pending: null, winner: null },
      result: null,
      shown: [null, null], // cartas del tanto/flor que se muestran en la mesa
    };
    log(st, `— Mano ${st.handNo}: es mano ${st.names[mano]} —`);
    cant(st, null, '', 'deal');
  }

  // Completa estados guardados por versiones anteriores
  function migrate(st) {
    if (!st) return st;
    if (!st.ev) { st.ev = []; st.evId = 0; }
    const h = st.h;
    if (h) {
      if (!h.shown) h.shown = [null, null];
      if (h.env && !('decl' in h.env)) { h.env.decl = null; h.env.pts = 0; }
    }
    return st;
  }

  // ---------- Helpers de estado ----------
  const curRound = h => h.rounds[h.rounds.length - 1];
  const playedFirst = (h, p) => h.rounds[0].c[p] !== null;

  function active(h) {
    if (h.flor.pending) return { kind: 'flor', by: h.flor.pending.by, data: h.flor.pending };
    if (h.env.pending) return { kind: 'env', by: h.env.pending.by, data: h.env.pending };
    if (h.env.decl) return { kind: 'decl', by: 1 - h.env.decl.turn, data: h.env.decl }; // responde (actúa) h.env.decl.turn
    if (h.truco.pending) return { kind: 'truco', by: h.truco.pending.by, data: h.truco.pending };
    return null;
  }

  function faltaPts(st) {
    const lead = Math.max(st.score[0], st.score[1]);
    // ASART 4.3.2: si ambos están en malas (a 30, hasta 15 puntos) se gana el partido directamente
    if (st.cfg.target === 30 && lead <= 15) return 30;
    return st.cfg.target - lead;
  }

  function envOpen(st, p) {
    const h = st.h;
    if (h.rounds.length !== 1 || h.env.done || h.env.pending) return false;
    if (h.flor.sung[0] || h.flor.sung[1] || h.flor.done) return false;
    if (st.cfg.flor && hasFlor(h.cards[p])) return false;
    if (h.truco.level > 0) return false;
    if (playedFirst(h, p)) return false;
    return true;
  }

  function envRaises(calls) {
    const out = [];
    if (calls.includes('f')) return out;
    const ne = calls.filter(x => x === 'e').length;
    if (!calls.includes('r') && ne < 2) out.push('e');
    if (!calls.includes('r')) out.push('r');
    out.push('f');
    return out;
  }

  function canFlor(st, p) {
    const h = st.h;
    return (
      st.cfg.flor &&
      hasFlor(h.cards[p]) &&
      !h.flor.sung[0] && !h.flor.sung[1] &&
      !h.flor.done && !h.flor.pending &&
      h.rounds.length === 1 &&
      !playedFirst(h, p)
    );
  }

  function canTruco(st, p) {
    const t = st.h.truco;
    return !t.pending && t.level < 3 && (t.owner === null || t.owner === p);
  }

  // ---------- Acciones disponibles ----------
  function actions(st, p) {
    if (st.phase === 'gameOver') return [{ id: 'rematch', label: 'Revancha' }];
    if (st.phase === 'handOver') return [];
    const h = st.h;
    const A = [];
    const a = active(h);
    const envOpts = calls => envRaises(calls).map(x => ({ id: 'env_' + x, label: ENV_NAMES[x], kind: 'env' }));

    if (a) {
      if (1 - a.by !== p) return [];
      if (a.kind === 'decl') {
        // El primero en cantar (el mano) tiene que cantar sus puntos, sin opción de "son buenas".
        // El segundo no elige: si no lo supera dice "son buenas" y, si lo supera, canta los suyos.
        const mine = tanto(h.cards[p]).pts;
        const said = h.env.decl.said[1 - p];
        if (p === h.mano || typeof said !== 'number' || mine > said) A.push({ id: 'say', label: `Tengo ${mine}`, kind: 'env' });
        else A.push({ id: 'buenas', label: 'Son buenas', kind: 'mazo' });
        return A;
      }
      if (a.kind === 'flor') {
        const s = a.data.stage;
        if (s === 'flor') {
          A.push({ id: 'achico', label: 'Con flor me achico', kind: 'no' });
          A.push({ id: 'contraflor', label: 'Contraflor', kind: 'flor' });
          A.push({ id: 'contraflorresto', label: 'Contraflor al resto', kind: 'flor' });
        } else if (s === 'cf') {
          A.push({ id: 'quiero', label: 'Quiero', kind: 'yes' });
          A.push({ id: 'noquiero', label: 'No quiero', kind: 'no' });
          A.push({ id: 'contraflorresto', label: 'Contraflor al resto', kind: 'flor' });
        } else {
          A.push({ id: 'quiero', label: 'Quiero', kind: 'yes' });
          A.push({ id: 'noquiero', label: 'No quiero', kind: 'no' });
        }
        return A;
      }
      if (a.kind === 'env') {
        A.push({ id: 'quiero', label: 'Quiero', kind: 'yes' });
        A.push({ id: 'noquiero', label: 'No quiero', kind: 'no' });
        A.push(...envOpts(h.env.calls));
        if (canFlor(st, p)) A.push({ id: 'flor', label: 'Flor', kind: 'flor' });
        return A;
      }
      if (a.kind === 'truco') {
        A.push({ id: 'quiero', label: 'Quiero', kind: 'yes' });
        A.push({ id: 'noquiero', label: 'No quiero', kind: 'no' });
        if (a.data.level < 3) A.push({ id: 'truco', label: TRUCO_NAMES[a.data.level + 1], kind: 'truco' });
        if (a.data.level === 1 && envOpen(st, p)) A.push(...envOpts([]));
        if (canFlor(st, p)) A.push({ id: 'flor', label: 'Flor', kind: 'flor' });
        return A;
      }
    }
    if (h.turn !== p) return [];
    if (envOpen(st, p)) A.push(...envOpts([]));
    if (canFlor(st, p)) A.push({ id: 'flor', label: 'Flor', kind: 'flor' });
    if (canTruco(st, p)) A.push({ id: 'truco', label: TRUCO_NAMES[h.truco.level + 1], kind: 'truco' });
    A.push({ id: 'mazo', label: 'Irse al mazo', kind: 'mazo' });
    return A;
  }

  function canPlay(st, p) {
    return st.phase === 'playing' && !active(st.h) && st.h.turn === p;
  }

  // ---------- Puntos ----------
  function addPoints(st, p, n, why) {
    st.score[p] += n;
    log(st, `${st.names[p]} suma ${n} (${why})`);
    if (st.score[p] >= st.cfg.target) {
      st.score[p] = st.cfg.target;
      st.phase = 'gameOver';
      st.winner = p;
      log(st, `🏆 ¡${st.names[p]} gana el partido!`);
      return true;
    }
    return false;
  }

  function endHand(st, w, pts, reason) {
    const h = st.h;
    h.result = { w, pts, reason };
    log(st, reason);
    st.phase = 'handOver';
    addPoints(st, w, pts, TRUCO_NAMES[h.truco.level] || 'mano');
  }

  function handWinner(h) {
    const r = h.rounds.map(x => x.w);
    const wins = [0, 0];
    r.forEach(w => { if (w === 0 || w === 1) wins[w]++; });
    if (wins[0] >= 2) return 0;
    if (wins[1] >= 2) return 1;
    if (r.length >= 2) {
      if (r[0] === 'tie' && r[1] !== 'tie') return r[1];
      if (r[0] !== 'tie' && r[1] === 'tie') return r[0];
    }
    if (r.length === 3) {
      if (r[2] !== 'tie') return r[2];
      if (r[0] !== 'tie') return r[0];
      return h.mano;
    }
    return null;
  }

  // Resuelve el envido una vez que se cantaron los puntos (o "son buenas")
  function resolveDecl(st) {
    const h = st.h;
    const d = h.env.decl;
    const m = h.mano, o = 1 - m;
    const sm = d.said[m], so = d.said[o];
    let w;
    if (sm === 'buenas') w = o;
    else if (so === 'buenas') w = m;
    else w = so > sm ? o : m;
    h.env.winner = w;
    h.env.decl = null;
    addPoints(st, w, h.env.pts, 'envido');
  }

  // ---------- Ejecutar acción ----------
  function apply(st, p, a) {
    const h = st.h;
    if (a.type === 'next') {
      if (st.phase !== 'handOver') return false;
      deal(st);
      return true;
    }
    if (a.type === 'rematch') {
      if (st.phase !== 'gameOver') return false;
      st.score = [0, 0];
      st.winner = null;
      log(st, '🔄 Revancha');
      deal(st);
      return true;
    }
    if (st.phase !== 'playing') return false;

    if (a.type === 'play') {
      if (!canPlay(st, p)) return false;
      const idx = a.idx;
      if (!(idx >= 0 && idx < 3) || h.played[p].includes(idx)) return false;
      const down = !!a.down && h.rounds.length > 1;
      const r = curRound(h);
      if (r.c[p]) return false;
      const card = h.cards[p][idx];
      r.c[p] = { card, down, idx };
      h.played[p].push(idx);
      cant(st, p, '', 'card', { down, n: h.played[p].length });
      log(st, down ? `${st.names[p]} tira una carta tapada` : `${st.names[p]} tira el ${cardName(card)}`);
      if (r.c[0] && r.c[1]) {
        const v0 = r.c[0].down ? 0 : rank(r.c[0].card);
        const v1 = r.c[1].down ? 0 : rank(r.c[1].card);
        r.w = v0 > v1 ? 0 : v1 > v0 ? 1 : 'tie';
        log(st, r.w === 'tie' ? `Parda en la ${h.rounds.length}ª` : `${st.names[r.w]} gana la ${h.rounds.length}ª`);
        const w = handWinner(h);
        if (w !== null) {
          endHand(st, w, TRUCO_VAL[h.truco.level], `${st.names[w]} gana la mano`);
        } else {
          const first = r.w === 'tie' ? h.mano : r.w;
          h.rounds.push({ c: [null, null], first, w: null });
          h.turn = first;
        }
      } else {
        h.turn = 1 - p;
      }
      return true;
    }

    const ids = actions(st, p).map(x => x.id);
    if (!ids.includes(a.type)) return false;
    const act = active(h);
    const q = 1 - p;

    switch (a.type) {
      case 'mazo':
        log(st, `${st.names[p]} se va al mazo`);
        cant(st, p, 'Me voy al mazo', 'mazo');
        {
          // ASART 8.4: si el envido todavía se podía cantar, se pierden 2 (1 de envido + truco)
          const extra = envOpen(st, q) ? 1 : 0;
          endHand(st, q, TRUCO_VAL[h.truco.level] + extra, `${st.names[q]} gana la mano`);
        }
        return true;

      case 'truco': {
        let lvl;
        if (act && act.kind === 'truco') {
          h.truco.level = act.data.level;
          lvl = act.data.level + 1;
        } else lvl = h.truco.level + 1;
        h.truco.pending = { level: lvl, by: p };
        log(st, `${st.names[p]}: ¡${TRUCO_NAMES[lvl]}!`);
        cant(st, p, act && act.kind === 'truco' ? TRUCO_SAY[lvl] : TRUCO_NAMES[lvl], 'truco', { lvl });
        return true;
      }

      case 'env_e': case 'env_r': case 'env_f': {
        const x = a.type.slice(4);
        if (act && act.kind === 'env') h.env.calls.push(x);
        else h.env.calls = [x];
        h.env.pending = { by: p };
        log(st, `${st.names[p]}: ¡${ENV_NAMES[x]}!`);
        cant(st, p, ENV_NAMES[x], 'env');
        return true;
      }

      case 'flor': {
        h.flor.sung[p] = true;
        if (h.env.pending) {
          h.env.pending = null;
          log(st, `${st.names[p]}: ¡Flor! (se anula el envido)`);
        } else log(st, `${st.names[p]}: ¡Flor!`);
        cant(st, p, 'Flor', 'flor');
        h.env.done = true;
        if (hasFlor(h.cards[q])) {
          h.flor.pending = { stage: 'flor', by: p };
        } else {
          h.flor.done = true;
          h.flor.winner = p;
          addPoints(st, p, 3, 'flor');
        }
        return true;
      }

      case 'achico': {
        const by = act.by;
        h.flor.pending = null;
        h.flor.done = true;
        h.flor.winner = by;
        log(st, `${st.names[p]}: con flor me achico`);
        cant(st, p, 'Con flor me achico', 'flor');
        addPoints(st, by, 4, 'flor');
        return true;
      }
      case 'contraflor':
        h.flor.sung[p] = true;
        h.flor.pending = { stage: 'cf', by: p };
        log(st, `${st.names[p]}: ¡Contraflor!`);
        cant(st, p, 'Contraflor', 'flor');
        return true;
      case 'contraflorresto':
        h.flor.sung[p] = true;
        h.flor.pending = { stage: 'cfr', by: p, nq: act.data.stage === 'cf' ? 6 : 4 };
        log(st, `${st.names[p]}: ¡Contraflor al resto!`);
        cant(st, p, 'Contraflor al resto', 'flor');
        return true;

      case 'say': { // el jugador canta sus puntos del envido
        const t = tanto(h.cards[p]);
        const d = h.env.decl;
        d.said[p] = t.pts;
        h.shown[p] = { label: String(t.pts), cards: t.cards };
        log(st, `${st.names[p]}: ${t.pts}`);
        cant(st, p, String(t.pts), 'pts');
        if (p === h.mano) {
          d.turn = 1 - p;
          const mine = tanto(h.cards[1 - p]).pts;
          apply(st, 1 - p, { type: mine > t.pts ? 'say' : 'buenas' }); // responde automáticamente
        } else resolveDecl(st);
        return true;
      }
      case 'buenas': { // "son buenas": cede el envido sin mostrar
        const d = h.env.decl;
        d.said[p] = 'buenas';
        log(st, `${st.names[p]}: son buenas`);
        cant(st, p, 'Son buenas', 'pts');
        resolveDecl(st);
        return true;
      }

      case 'quiero':
      case 'noquiero': {
        const yes = a.type === 'quiero';
        log(st, `${st.names[p]}: ${yes ? 'Quiero' : 'No quiero'}`);
        cant(st, p, yes ? 'Quiero' : 'No quiero', yes ? 'yes' : 'no');
        if (act.kind === 'truco') {
          if (yes) {
            h.truco.level = act.data.level;
            h.truco.owner = p;
            h.truco.pending = null;
          } else {
            h.truco.pending = null;
            endHand(st, act.by, TRUCO_VAL[act.data.level - 1], `${st.names[act.by]} gana la mano`);
          }
          return true;
        }
        if (act.kind === 'env') {
          const calls = h.env.calls;
          h.env.pending = null;
          h.env.done = true;
          if (yes) {
            h.env.pts = calls.includes('f') ? faltaPts(st) : calls.reduce((s, x) => s + ENV_VAL[x], 0);
            h.env.accepted = true;
            h.env.decl = { turn: h.mano, said: [null, null] }; // ahora cantan los puntos
          } else {
            const pts = calls.length === 1 ? 1 : calls.slice(0, -1).reduce((s, x) => s + ENV_VAL[x], 0);
            addPoints(st, act.by, pts, 'envido no querido');
          }
          return true;
        }
        if (act.kind === 'flor') {
          const d = act.data;
          h.flor.pending = null;
          h.flor.done = true;
          if (yes) {
            const f = [florPts(h.cards[0]), florPts(h.cards[1])];
            const m = h.mano, o = 1 - m;
            const w = f[o] > f[m] ? o : m;
            h.flor.winner = w;
            h.shown[0] = { label: `Flor ${f[0]}`, cards: h.cards[0] };
            h.shown[1] = { label: `Flor ${f[1]}`, cards: h.cards[1] };
            log(st, `${st.names[m]}: flor de ${f[m]}`);
            log(st, w === o ? `${st.names[o]}: flor de ${f[o]}, mejor` : `${st.names[o]}: son buenas`);
            addPoints(st, w, d.stage === 'cfr' ? faltaPts(st) : 6, d.stage === 'cfr' ? 'contraflor al resto' : 'contraflor');
          } else {
            h.flor.winner = d.by;
            addPoints(st, d.by, d.stage === 'cfr' ? d.nq : 4, 'flor no querida');
          }
          return true;
        }
        return false;
      }
    }
    return false;
  }

  // ---------- Vista para cada jugador ----------
  function pendingText(st, p) {
    const h = st.h;
    const a = active(h);
    if (!a) return null;
    if (a.kind === 'decl') {
      const who = 1 - a.by;
      return who === p
        ? { mine: false, text: 'Cantá tus puntos' }
        : { mine: true, text: `Esperando que ${st.names[who]} cante sus puntos…` };
    }
    let what;
    if (a.kind === 'truco') what = TRUCO_NAMES[a.data.level];
    else if (a.kind === 'env') what = h.env.calls.map(x => ENV_NAMES[x]).join(' + ');
    else what = { flor: 'Flor', cf: 'Contraflor', cfr: 'Contraflor al resto' }[a.data.stage];
    return a.by === p
      ? { mine: true, text: `Cantaste ${what}. Esperando respuesta…` }
      : { mine: false, text: `${st.names[a.by]} canta ${what}` };
  }

  // El tanto cantado se ve como número; las cartas se muestran recién al terminar la mano
  function shownFor(h, x) {
    const s = h.shown[x];
    if (!s) return null;
    return h.result || !/^\d+$/.test(s.label) ? s : { label: s.label, cards: [] };
  }

  function view(st, p) {
    const h = st.h;
    const o = 1 - p;
    const showCard = (c, mine) => {
      if (!c) return null;
      if (c.down) return mine ? { card: c.card, down: true } : { down: true };
      return { card: c.card };
    };
    const myHand = h.cards[p].map((c, i) => ({ c, i })).filter(x => !h.played[p].includes(x.i));
    return {
      me: p,
      names: [st.names[p], st.names[o]],
      score: [st.score[p], st.score[o]],
      cfg: st.cfg,
      phase: st.phase,
      handNo: st.handNo,
      iAmMano: h.mano === p,
      hand: myHand,
      oppLeft: 3 - h.played[o].length,
      rounds: h.rounds.map(r => ({
        mine: showCard(r.c[p], true),
        opp: showCard(r.c[o], false),
        w: r.w === null ? null : r.w === 'tie' ? 'tie' : r.w === p ? 'me' : 'opp',
      })),
      myTurn: h.turn === p,
      canPlay: canPlay(st, p),
      canDown: h.rounds.length > 1,
      tanto: tanto(h.cards[p]).pts,
      flor: st.cfg.flor && hasFlor(h.cards[p]) ? florPts(h.cards[p]) : null,
      trucoLevel: h.truco.level,
      trucoName: TRUCO_NAMES[h.truco.level],
      actions: actions(st, p),
      pending: pendingText(st, p),
      log: st.log.slice(-40),
      logCount: st.logCount || 0,
      result: h.result ? { mine: h.result.w === p } : null,
      shown: { me: shownFor(h, p), opp: shownFor(h, o) },
      ev: (st.ev || []).map(e => ({ id: e.id, who: e.p === null ? null : e.p === p ? 'me' : 'opp', say: e.say, k: e.k, down: !!e.down, lvl: e.lvl || 0 })),
      winner: st.winner === null ? null : st.winner === p ? 'me' : 'opp',
    };
  }

  return { newGame, apply, view, actions, tanto, hasFlor, florPts, rank, handWinner, deal, migrate };
})();
if (typeof module !== 'undefined') module.exports = Truco;
