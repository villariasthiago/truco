// Chinchón online (2 a 4 jugadores). Mismo esquema que el truco: el anfitrión tiene el estado y las reglas,
// los demás mandan sus jugadas y reciben lo que les toca ver. Conexión directa (PeerJS) y, si no engancha,
// plan B por Supabase Realtime. Con ?bc=1 funciona entre pestañas de un mismo navegador (para probar).
(() => {
  const PREFIX_CH = 'chinchon-vt-2026-';
  const el = $('#chScreen');
  const X = Chin;

  // ---------------- Estado ----------------
  const newId = () => 'p' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  let cid = null; // en modo prueba (?bc=1) cada pestaña es otra persona: el id vive en la pestaña
try { cid = USE_BC ? sessionStorage.getItem('chinchon_cid') : localStorage.getItem('chinchon_cid'); } catch (e) { /* nada */ }
if (!cid) { cid = newId(); try { (USE_BC ? sessionStorage : localStorage).setItem('chinchon_cid', cid); } catch (e) { /* nada */ } }
  const nombreInicial = () => LS.get('chinchon_nombre', null) || (typeof myName === 'string' ? myName : 'Jugador');
  let mode = 'entry';           // entry | lobby | game
  let role = null, code = null;
  let ST = null;                // estado de la partida (solo anfitrión)
  let room = { players: [] };   // anfitrión: quiénes están en la sala [{ id, name, via, seen }]
  let V = null;                 // vista del juego
  let lobbyV = [];              // nombres en la sala antes de empezar
  let connState = 'wait';
  let selBaja = new Set(), ultimoArrastre = 0, ordenMano = [], arrastrando = false, renderPendiente = false, selId = null, vistas = new Set(), lastEv = null, lastTap = { id: -1, t: 0 }, handNoVisto = null;
  const N = { peer: null, conns: {}, conn: null, bc: null, sb: null, via: 'peer', fb: null, lastSeen: 0 };
  const chatLog = [];
  let sigOnline = '', resultadoKey = null;

  const codigoNuevo = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };
  const carta = c => Cards.svg(c);
  const esc2 = s => esc(String(s == null ? '' : s));
  const nombreUnico = (n, existentes) => { let x = n, k = 2; while (existentes.indexOf(x) >= 0) x = n + ' ' + k++; return x; };

  // ---------------- Persistencia ----------------
  function guardarLocal() {
    if (role === 'host' && ST) LS.set('chinchon_host', { code, players: room.players.map(p => ({ id: p.id, name: p.name })), st: ST });
    else if (role === 'host') LS.set('chinchon_host', { code, players: room.players.map(p => ({ id: p.id, name: p.name })), st: null });
  }

  // ---------------- Red ----------------
  const seenOk = pl => pl.id === cid || (Date.now() - (pl.seen || 0) < 13000);
  function hostSend(pl, m) {
    if (USE_BC) { N.bc && N.bc.postMessage({ to: pl.id, d: m }); return; }
    const c = N.conns[pl.id];
    const viaPeer = c && c.open;
    if (pl.via === 'peer' && viaPeer) { try { c.send(m); } catch (e) { /* nada */ } return; }
    if (pl.via === 'sb' && N.sb) { N.sb.enviar({ to: pl.id, d: m }); return; }
    if (viaPeer) try { c.send(m); } catch (e) { /* nada */ }
    if (N.sb) N.sb.enviar({ to: pl.id, d: m });
  }
  function guestSend(m) {
    m.c = cid;
    if (USE_BC) { N.bc && N.bc.postMessage({ to: 'host', d: m }); return; }
    if (N.via === 'sb' && N.sb) { N.sb.enviar({ to: 'host', d: m }); return; }
    if (N.conn && N.conn.open) try { N.conn.send(m); } catch (e) { /* nada */ }
  }
  function setConn(s) {
    connState = s;
    const d = el.querySelector('#chDot'); if (d) d.className = 'dot ' + s;
    const b = el.querySelector('#chBanner'); if (b) b.classList.toggle('hidden', s === 'ok' || role === 'host');
  }
  function startSb() {
    if (N.sb || USE_BC || typeof Nube === 'undefined' || !Nube.hayNube()) return;
    const yo = role === 'host' ? 'host' : cid;
    N.sb = Nube.canalSala('chinchon-sala-' + code, p => {
      if (!p || p.to !== yo || !p.d) return;
      N.lastSeen = Date.now();
      if (role === 'host') { onHostMsg(p.d, 'sb'); }
      else { N.via = 'sb'; if (connState !== 'ok') setConn('ok'); onGuestMsg(p.d); }
    }, listo => { if (listo && role === 'guest' && N.via === 'sb') guestSend({ t: 'hello', name: LS.get('chinchon_nombre', 'Jugador') }); });
  }

  function startHost() {
    if (USE_BC) {
      N.bc = new BroadcastChannel('chinchon-' + code);
      N.bc.onmessage = e => { if (e.data.to === 'host') onHostMsg(e.data.d, 'bc'); };
      setConn('ok'); return;
    }
    const peer = new Peer(PREFIX_CH + code);
    N.peer = peer;
    startSb();
    peer.on('open', () => setConn('ok'));
    peer.on('connection', c => {
      c.on('data', d => onHostMsg(d, 'peer', c));
      c.on('close', () => { for (const k in N.conns) if (N.conns[k] === c) { delete N.conns[k]; const pl = room.players.find(x => x.id === k); if (pl) pl.seen = 0; } pushUpdate(); });
    });
    peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed) try { peer.reconnect(); } catch (e) { /* nada */ } }, 1500));
    peer.on('error', e => {
      if (['unavailable-id', 'network', 'server-error', 'socket-error'].includes(e.type)) {
        try { peer.destroy(); } catch (x) { /* nada */ }
        setConn('wait');
        setTimeout(() => { if (N.peer === peer && role === 'host') startHost(); }, 3000);
      }
    });
  }
  function startGuest() {
    if (USE_BC) {
      N.bc = new BroadcastChannel('chinchon-' + code);
      N.bc.onmessage = e => { if (e.data.to === cid) { N.lastSeen = Date.now(); setConn('ok'); onGuestMsg(e.data.d); } };
      guestSend({ t: 'hello', name: LS.get('chinchon_nombre', 'Jugador') });
      return;
    }
    const peer = new Peer();
    N.peer = peer;
    clearTimeout(N.fb);
    N.fb = setTimeout(() => { if (role === 'guest' && connState !== 'ok') { N.via = 'sb'; startSb(); } }, 6000);
    peer.on('open', () => guestConnect());
    peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed) try { peer.reconnect(); } catch (e) { /* nada */ } }, 1500));
    peer.on('error', e => {
      if (e.type === 'peer-unavailable') { setConn('wait'); setTimeout(guestConnect, 3000); }
      else if (['network', 'server-error', 'socket-error'].includes(e.type)) setConn('off');
    });
  }
  function guestConnect() {
    const peer = N.peer;
    if (!peer || peer.destroyed || role !== 'guest') return;
    if (peer.disconnected) { try { peer.reconnect(); } catch (e) { /* nada */ } return; }
    if (N.conn && N.conn.open) return;
    const c = peer.connect(PREFIX_CH + code, { reliable: true });
    N.conn = c;
    c.on('open', () => { N.lastSeen = Date.now(); N.via = 'peer'; setConn('ok'); guestSend({ t: 'hello', name: LS.get('chinchon_nombre', 'Jugador') }); });
    c.on('data', d => { N.lastSeen = Date.now(); N.via = 'peer'; if (connState !== 'ok') setConn('ok'); onGuestMsg(d); });
    c.on('close', () => { if (N.conn === c) { N.conn = null; setConn('off'); setTimeout(guestConnect, 2000); } });
  }

  // latido y reconexión
  setInterval(() => {
    if (!role || mode === 'entry') return;
    if (role === 'guest') {
      guestSend({ t: 'ping' });
      if (connState === 'ok' && Date.now() - N.lastSeen > 13000) {
        setConn('off');
        if (!USE_BC) { try { N.conn && N.conn.close(); } catch (e) { /* nada */ } N.conn = null; guestConnect(); }
      }
      if (!USE_BC && connState !== 'ok' && (!N.conn || !N.conn.open) && N.via === 'peer') guestConnect();
      if (connState !== 'ok' && (N.via === 'sb' || USE_BC)) guestSend({ t: 'hello', name: LS.get('chinchon_nombre', 'Jugador') });
    } else if (role === 'host') {
      // refresca los puntitos de "conectado" solo si cambió alguno
      const sig = room.players.map(p => (seenOk(p) ? 1 : 0)).join('');
      if (room.players.length > 1 && sig !== sigOnline) { sigOnline = sig; pushUpdate(true); }
    }
  }, 4000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !role || USE_BC) return;
    const p = N.peer;
    if (p && !p.destroyed && p.disconnected) try { p.reconnect(); } catch (e) { /* nada */ }
    if (role === 'guest') setTimeout(guestConnect, 600);
  });

  // ---------------- Mensajes ----------------
  function onHostMsg(m, via, conn) {
    if (!m || !m.t) return;
    let pl = m.c ? room.players.find(x => x.id === m.c) : null;
    if (m.t === 'hello') {
      if (!m.c) return;
      if (!pl) {
        const nombre = nombreUnico(String(m.name || 'Jugador').slice(0, 14), room.players.map(p => p.name));
        if (ST) {
          if (!X.enganchar(ST, { name: nombre, id: m.c })) { sendOne({ id: m.c, via, conn }, { t: 'full' }); return; }
        } else if (room.players.length >= X.MAX_JUGADORES) { sendOne({ id: m.c, via, conn }, { t: 'full' }); return; }
        pl = { id: m.c, name: nombre, via, seen: Date.now() };
        room.players.push(pl);
        if (ST) toast(`🃏 ${nombre} se engancha en la próxima mano`); else toast(`🃏 ${nombre} entró a la sala`);
      }
    }
    if (!pl) return;
    pl.seen = Date.now(); pl.via = via;
    if (conn) N.conns[pl.id] = conn;
    if (m.t === 'ping') { hostSend(pl, { t: 'pong' }); return; }
    if (m.t === 'hello') { pushUpdate(); return; }
    if (m.t === 'act') {
      if (!ST) return;
      const seat = ST.players.findIndex(x => x.id === pl.id);
      if (seat >= 0 && applyAct(seat, m.a)) pushUpdate(); else pushUpdate();
      return;
    }
    if (m.t === 'chat') { chatTodos(pl.name, m.m); return; }
    if (m.t === 'salgo') {
      if (!ST) { room.players = room.players.filter(x => x.id !== pl.id); delete N.conns[pl.id]; }
      pushUpdate(); return;
    }
  }
  function sendOne(p, m) { const pl = room.players.find(x => x.id === p.id) || p; if (p.via) pl.via = p.via; if (p.conn) N.conns[pl.id] = p.conn; hostSend(pl, m); }
  function onGuestMsg(m) {
    if (!m || !m.t) return;
    if (m.t === 'pong') return;
    if (m.t === 'full') { toast('La sala está llena'); salir(true); return; }
    if (m.t === 'lobby') { lobbyV = m.players; V = null; if (mode !== 'lobby') { mode = 'lobby'; } render(); return; }
    if (m.t === 'view') { V = m.v; V.online = m.online; mode = 'game'; render(); return; }
    if (m.t === 'chat') { mostrarChat(m.from, m.m); return; }
  }

  function hostSeat() { return ST ? ST.players.findIndex(p => p.id === cid) : -1; }
  function applyAct(seat, a) {
    const ok = X.apply(ST, seat, a);
    return ok;
  }
  function pushUpdate(soloPresencia) {
    guardarLocal();
    const online = (ST ? ST.players : room.players).map(p => { const pl = room.players.find(x => x.id === p.id); return !!pl && seenOk(pl); });
    if (ST) {
      if (ST.phase === 'gameOver') registrar();
      room.players.forEach(pl => {
        if (pl.id === cid) return;
        const seat = ST.players.findIndex(x => x.id === pl.id);
        hostSend(pl, { t: 'view', v: X.view(ST, seat < 0 ? null : seat), online });
      });
      const s = hostSeat();
      V = X.view(ST, s < 0 ? null : s); V.online = online; mode = 'game';
    } else {
      lobbyV = room.players.map(p => ({ name: p.name, online: seenOk(p), yo: p.id === cid }));
      room.players.forEach(pl => { if (pl.id !== cid) hostSend(pl, { t: 'lobby', players: lobbyV.map(x => ({ name: x.name, online: x.online })) }); });
      mode = 'lobby';
    }
    if (!soloPresencia || mode === 'lobby') render(); else render();
  }
  function registrar() {
    if (ST.hid || typeof Nube === 'undefined') return;
    ST.hid = 'co-' + code + '-' + Date.now().toString(36);
    Nube.guardarChinchon({ id: ST.hid, jugadores: ST.players.map(p => p.name), puntos: ST.pts.slice(), ganador: ST.winner === null ? null : ST.players[ST.winner].name, manos: ST.manos });
    toast('📊 Partida guardada en el ranking de chinchón');
  }

  // ---------------- Acciones de la persona ----------------
  function hacer(a) {
    selId = null; selBaja = new Set();
    if (role === 'host') { const s = hostSeat(); if (s >= 0 && applyAct(s, a)) pushUpdate(); else render(); }
    else guestSend({ t: 'act', a });
  }
  function empezar() {
    if (role !== 'host' || ST || room.players.length < 2) return;
    ST = X.newGame(room.players.map(p => ({ name: p.name, id: p.id })));
    pushUpdate();
  }
  function chatTodos(nombre, m) {
    room.players.forEach(pl => { if (pl.id !== cid) hostSend(pl, { t: 'chat', from: nombre, m }); });
    mostrarChat(nombre, m);
  }
  function mostrarChat(nombre, m) {
    chatLog.push(nombre + ': ' + m);
    toast(`💬 ${nombre}: ${m}`);
  }
  function enviarChat(m) {
    if (role === 'host') chatTodos(LS.get('chinchon_nombre', 'Jugador'), m);
    else { guestSend({ t: 'chat', m }); chatLog.push('Vos: ' + m); toast('💬 ' + m); }
  }

  // ---------------- Entrar / salir ----------------
  function limpiarRed() {
    try { Object.values(N.conns).forEach(c => c.close()); } catch (e) { /* nada */ }
    try { N.conn && N.conn.close(); } catch (e) { /* nada */ }
    try { N.peer && N.peer.destroy(); } catch (e) { /* nada */ }
    try { N.bc && N.bc.close(); } catch (e) { /* nada */ }
    try { N.sb && N.sb.cerrar(); } catch (e) { /* nada */ }
    clearTimeout(N.fb);
    N.peer = N.conn = N.bc = N.sb = null; N.conns = {}; N.via = 'peer';
  }
  function salir(sinAviso) {
    if (role === 'guest' && !sinAviso) guestSend({ t: 'salgo' });
    if (role === 'guest') LS.del('chinchon_guest');
    if (role === 'host' && !ST) LS.del('chinchon_host');
    limpiarRed();
    role = null; code = null; ST = null; V = null; room = { players: [] }; lobbyV = []; mode = 'entry'; selId = null; lastEv = null; vistas = new Set();
    closeSheet();
    el.innerHTML = '';
    show('#home');
    if (window.pintarInicio) pintarInicio();
  }
  function crearSala() {
    const nombre = guardarNombre(); if (!nombre) return;
    role = 'host'; code = codigoNuevo(); ST = null;
    room = { players: [{ id: cid, name: nombre, via: 'self', seen: Date.now() }] };
    LS.del('chinchon_guest');
    mode = 'lobby'; startHost(); pushUpdate();
  }
  function unirse(cod) {
    const nombre = guardarNombre(); if (!nombre) return;
    cod = String(cod || '').trim().toUpperCase();
    if (cod.length < 4) return toast('Ingresá el código de la sala');
    role = 'guest'; code = cod; V = null; lobbyV = [];
    LS.set('chinchon_guest', { code });
    mode = 'lobby'; connState = 'wait';
    startGuest(); render();
  }
  function retomarAnfitrion(g) {
    role = 'host'; code = g.code; ST = g.st || null;
    room = { players: g.players.map(p => ({ id: p.id, name: p.name, via: p.id === cid ? 'self' : null, seen: p.id === cid ? Date.now() : 0 })) };
    if (!room.players.some(p => p.id === cid)) room.players.unshift({ id: cid, name: LS.get('chinchon_nombre', 'Jugador'), via: 'self', seen: Date.now() });
    mode = ST ? 'game' : 'lobby';
    startHost(); pushUpdate();
  }
  function guardarNombre() {
    const inp = el.querySelector('#chNombre');
    const n = ((inp ? inp.value : LS.get('chinchon_nombre', '')) || '').trim().slice(0, 14);
    if (!n) { toast('Poné tu nombre'); return null; }
    LS.set('chinchon_nombre', n);
    return n;
  }
  function compartir() {
    const url = location.origin + location.pathname + '?chinchon=' + code + (USE_BC ? '&bc=1' : '');
    const txt = `¡Vení a jugar al chinchón! Código: ${code}`;
    if (navigator.share) navigator.share({ title: 'Chinchón', text: txt, url }).catch(() => {});
    else navigator.clipboard.writeText(txt + ' ' + url).then(() => toast('Link copiado'));
  }

  // ---------------- Pantallas ----------------
  window.abrirChinchon = (cod) => {
    show('#chScreen');
    if (role) { render(); return; }
    abrirEntrada(cod);
  };
  function abrirEntrada(cod) {
    mode = 'entry';
    const host = LS.get('chinchon_host', null), inv = LS.get('chinchon_guest', null);
    const retoma = host && host.code ? `<button class="btn sec" data-ch="retomar">↩ Retomar mi sala ${esc2(host.code)}${host.st ? ' (partida empezada)' : ''}</button>` : '';
    const vuelve = inv && inv.code ? `<button class="btn sec" data-ch="volver" data-cod="${esc2(inv.code)}">↩ Volver a la sala ${esc2(inv.code)}</button>` : '';
    el.innerHTML = `<div class="ch-entry">
      <div class="row" style="align-items:center;flex:none;margin-bottom:10px"><button class="icon-btn" data-ch="home" style="flex:none">←</button><h2 style="margin:0;flex:1">Chinchón online</h2></div>
      <div class="card-box"><label class="lbl" for="chNombre">Tu nombre</label>
        <input id="chNombre" class="inp" maxlength="14" value="${esc2(nombreInicial())}" autocomplete="off"></div>
      <div class="card-box"><h3>Crear sala</h3><p class="s-ayuda">De 2 a 4 jugadores. Pierde el que llega a 100.</p>
        <button class="btn" data-ch="crear">Crear y obtener código</button></div>
      <div class="card-box"><h3>Unirme con código</h3>
        <div class="row"><input id="chCodigo" class="inp code-inp" maxlength="5" placeholder="CÓDIGO" autocomplete="off" value="${esc2(cod || '')}"><button class="btn" data-ch="unirme" style="flex:.6">Entrar</button></div></div>
      ${retoma}${vuelve}
      <button class="btn sec" data-ch="reglas">📖 Reglas del chinchón online</button>
    </div>`;
    if (cod) el.querySelector('#chCodigo').value = cod;
  }

  function render() {
    if (mode === 'entry') return;
    if (arrastrando) { renderPendiente = true; return; }
    if (mode === 'lobby' || !V) return renderLobby();
    renderGame();
  }
  const topBar = () => `<div class="conn-banner ${connState === 'ok' || role === 'host' ? 'hidden' : ''}" id="chBanner">Reconectando con la sala…</div>
    <div class="top"><button class="icon-btn" data-ch="menu">☰<span class="dot ${connState}" id="chDot"></span></button><div class="ch-titulo">Chinchón · sala ${esc2(code)}</div>${mode === 'game' ? '<button class="icon-btn" data-ch="chat">💬</button><button class="icon-btn" data-ch="log">📜</button>' : '<div style="flex:1"></div>'}</div>`;

  function renderLobby() {
    const lista = role === 'host' ? room.players.map(p => ({ name: p.name, online: seenOk(p), yo: p.id === cid })) : lobbyV;
    el.innerHTML = `${topBar()}
      <div class="lobby">
        <div style="color:var(--mut)">Código de la sala</div>
        <div class="bigcode">${esc2(code)}</div>
        <div class="ch-sala">${lista.length ? lista.map(p => `<div class="ch-jug ${p.online ? 'on' : ''}"><span class="pres-dot ${p.online ? 'on' : ''}"></span>${esc2(p.name)}${p.yo ? ' <small>(vos)</small>' : ''}</div>`).join('') : '<div class="spinner"></div><div>Conectando a la sala…</div>'}</div>
        <div style="color:var(--mut);font-size:.88rem;margin:8px 0">${lista.length}/4 jugadores · pierde el que llega a 100</div>
        ${role === 'host' ? `<button class="btn" data-ch="compartir" style="max-width:300px">Compartir invitación</button>
          <button class="btn" data-ch="empezar" style="max-width:300px;margin-top:10px" ${lista.length < 2 ? 'disabled' : ''}>${lista.length < 2 ? 'Esperando jugadores…' : 'Empezar partida'}</button>`
          : `<div style="color:var(--mut)">${lista.length ? 'Esperando que el anfitrión empiece…' : ''}</div>`}
        <button class="btn sec" data-ch="salir" style="margin-top:10px;max-width:300px">Salir</button>
      </div>`;
    setConn(connState);
  }

  // Sonidos y efectos según los eventos del motor
  function procesarEventos(v) {
    const evs = v.ev || [];
    const max = evs.length ? evs[evs.length - 1].id : 0;
    if (lastEv === null || max < lastEv) { lastEv = max; return; }
    const fresh = evs.filter(e => e.id > lastEv);
    lastEv = max;
    if (fresh.length > 6) return;
    fresh.forEach((e, i) => setTimeout(() => {
      if (e.k === 'deal') Sfx.deal();
      else if (e.k === 'robar' || e.k === 'descartar') Sfx.card(e.k === 'descartar', 1);
      else if (e.k === 'cortar') Sfx.knock();
    }, i * 300));
  }

  function renderGame() {
    const v = V;
    procesarEventos(v);
    const nuevaMano = handNoVisto !== v.handNo;
    handNoVisto = v.handNo;
    if (v.phase === 'playing') resultadoKey = null;
    const yo = v.me, juega = v.phase === 'playing';
    const miTurno = juega && yo !== null && v.turn === yo && !v.out[yo];
    const bajando = v.phase === 'bajando' && !!v.baja;
    const miBaja = bajando && yo !== null && v.baja.turno === yo;
    if (!miBaja) selBaja = new Set();
    selBaja = new Set([...selBaja].filter(i => (v.hand || []).some(x => x.c.id === i)));
    if (selId !== null && !(v.hand || []).some(x => x.c.id === selId)) selId = null;
    const on = v.online || [];

    const jugadores = v.names.map((n, i) => `<div class="ch-pl ${v.turn === i && juega ? 'turno' : ''} ${v.out[i] ? 'fuera' : ''} ${i === yo ? 'yo' : ''}">
        <div class="nm"><span class="pres-dot ${on[i] ? 'on' : ''}"></span>${esc2(n)}</div>
        <div class="pt">${v.pts[i]}</div>
        <div class="sub">${v.out[i] ? 'afuera' : v.dealer === i ? '🃏 reparte' : '&nbsp;'}</div>
      </div>`).join('');

    let estado = '';
    if (bajando) {
      const q = v.names[v.baja.turno];
      estado = miBaja ? '<b>Te toca bajar</b> · armá juegos y pegá tus cartas a la mesa' : `Baja <b>${esc2(q)}</b>…`;
    } else if (juega) {
      if (yo === null) estado = 'Mirando la partida · entrás en la próxima mano';
      else if (v.out[yo]) estado = 'Quedaste afuera · mirás la partida';
      else if (miTurno) estado = v.step === 'draw' ? '<b>Tu turno</b> · robá del mazo o del pozo' : '<b>Elegí una carta para descartar</b>' + (v.corte ? ' o cortá' : '');
      else estado = `Turno de <b>${esc2(v.names[v.turn])}</b>`;
    }
    const pozoTop = v.pozo.length ? v.pozo[v.pozo.length - 1] : null;
    const selCartas = (v.hand || []).filter(x => selBaja.has(x.c.id)).map(x => x.c);
    const unica = selCartas.length === 1 ? selCartas[0] : null;
    const mesaBaja = bajando ? `<div class="ch-bajada"><div class="ch-sec">Mesa · cortó ${esc2(v.names[v.baja.cortó])}</div><div class="ch-juegos">${v.baja.mesa.map((m, j) => {
      const encaja = miBaja && unica && X.puedePegar(m, unica);
      const peg = new Set(m.pegadas || []);
      return `<div class="ch-juego ${encaja ? 'encaja' : ''}" data-juego="${j}"><div class="due">${esc2(v.names[m.owner])}</div><div class="cs">${m.cards.map(c => mini(c, (peg.has(c.id) ? 'peg ' : '') + (c.n === 0 ? 'jk' : ''))).join('')}</div>${m.cards.some(c => c.n === 0) ? `<div class="as">${m.cards.map((c, i) => c.n === 0 ? `comodín = ${m.as[i].n} de ${m.as[i].s}` : '').filter(Boolean).join(' · ')}</div>` : ''}</div>`;
    }).join('')}</div></div>` : '';
    const mesa = bajando ? mesaBaja : `<div class="ch-mesa">
        <div class="ch-pila ${miTurno && v.step === 'draw' ? 'glow' : ''}" data-ch="mazo">${Cards.backSvg()}<span class="n">${v.mazo}</span><span class="et">Mazo</span></div>
        <div class="ch-pila ${miTurno && v.step === 'draw' && pozoTop ? 'glow' : ''}" data-ch="pozo">${pozoTop ? `${v.pozo.length > 1 ? `<div class="ant">${carta(v.pozo[v.pozo.length - 2])}</div>` : ''}${carta(pozoTop)}` : '<div class="vacio"></div>'}<span class="et">Pozo</span></div>
      </div>`;

    const sel = selId;
    let acciones = '';
    if (bajando && miBaja) {
      const ok = selCartas.length >= 3 && X.armarJuego(selCartas);
      acciones = `<button class="ch-b dn" data-ch="bajarjuego" ${ok ? '' : 'disabled'}>Bajar juego${selCartas.length ? ' (' + selCartas.length + ')' : ''}</button>` +
        (v.baja.puedeDeshacer ? '<button class="ch-b" data-ch="deshacer">↩ Deshacer</button>' : '') +
        '<button class="ch-b" data-ch="autobajar">Automático</button><button class="ch-b cut" data-ch="bajado">Listo ✔</button>';
    } else if (bajando && role === 'host') {
      acciones = `<button class="ch-b" data-ch="bajarpor">Bajar por ${esc2(v.names[v.baja.turno])}</button>`;
    }
    if (!bajando && miTurno && v.step === 'discard') {
      const lab = !v.corte ? '' : v.corte.kind === 'chinchon' ? '🎉 ¡Chinchón!' : v.corte.points < 0 ? `✂️ Cortar (${v.corte.points})` : `✂️ Cortar (${v.corte.points} pts)`;
      acciones = `${sel !== null ? '<button class="ch-b dn" data-ch="descartar">Descartar</button>' : ''}${v.corte ? `<button class="ch-b cut" data-ch="cortar">${lab}</button>` : ''}`;
    }
    // orden propio: las cartas llegan como se repartieron y cada uno las acomoda a su gusto
    if (nuevaMano) ordenMano = [];
    const ids = (v.hand || []).map(x => x.c.id);
    ordenMano = ordenMano.filter(i => ids.includes(i)).concat(ids.filter(i => !ordenMano.includes(i)));
    const porId = new Map((v.hand || []).map(x => [x.c.id, x]));
    const ayuda = LS.get('chinchon_ayuda', false);
    const manoOrd = ordenMano.map(i => porId.get(i));
    const mano = manoOrd.map((x, k) => {
      const nueva = !vistas.has(x.c.id);
      const dis = miTurno && v.step === 'discard' && (x.c.id === v.noDescartar || x.c.n === 0);
      const sb = selBaja.has(x.c.id);
      return `<div class="ch-card ${ayuda ? (x.g >= 0 ? 'g' + (x.g % 4) : 'suelta') : ''} ${sel === x.c.id || sb ? 'sel' : ''} ${dis ? 'bloq' : ''} ${nuevaMano ? 'dealin' : nueva ? 'enter' : ''}" ${nuevaMano ? `style="animation-delay:${(0.2 + k * 0.12).toFixed(2)}s"` : ''} data-card="${x.c.id}">${carta(x.c)}</div>`;
    }).join('');
    (v.hand || []).forEach(x => vistas.add(x.c.id));
    if (nuevaMano) vistas = new Set((v.hand || []).map(x => x.c.id));
    const info = bajando && v.hand ? `<span class="chip">Te quedan ${v.hand.reduce((s, x) => s + (x.c.n === 0 ? 50 : x.c.n), 0)} pts en la mano</span>` : (ayuda && v.hand && v.hand.length === 7 && !v.out[yo]) ? `<span class="chip">Sueltas: ${v.sueltos} pts</span>` : '';

    el.innerHTML = `${topBar()}
      <div class="ch-jugs">${jugadores}</div>
      <div class="meta"><span class="chip">Mano ${v.handNo}</span><span class="chip">Hasta 100</span>${v.pending.length ? `<span class="chip">Se engancha: ${esc2(v.pending.join(', '))}</span>` : ''}${v.reshuffles ? '<span class="chip">Pozo mezclado</span>' : ''}</div>
      ${mesa}
      <div class="status">${estado}</div>
      <div class="ch-acts">${acciones}</div>
      <div class="mine-info">${info}</div>
      <div class="ch-hand ${bajando ? 'nube' : ''}">${mano}</div>
      ${miBaja ? '<div class="ch-tip">Tocá cartas para elegirlas y bajá un juego, o pegalas a un juego de la mesa (tocá la carta y el juego, o arrastrala; doble toque la manda sola)</div>' : v.hand && v.hand.length > 1 ? '<div class="ch-tip">Arrastrá las cartas para ordenarlas</div>' : ''}
      ${v.phase === 'handOver' || v.phase === 'gameOver' ? resultadoHtml(v) : ''}`;
    setConn(connState);
  }

  // ---------------- Resultado de la mano ----------------
  const mini = (c, extra) => `<div class="ch-mini ${extra || ''}">${carta(c)}</div>`;
  function juegoHtml(m, v) {
    const peg = new Set(m.pegadas || []);
    return `<div class="ch-juego"><div class="due">${esc2(v.names[m.owner])}</div><div class="cs">${m.cards.map((c, i) => mini(c, (peg.has(c.id) ? 'peg ' : '') + (c.n === 0 ? 'jk' : ''))).join('')}</div>${m.cards.some(c => c.n === 0) ? `<div class="as">${m.cards.map((c, i) => c.n === 0 ? `comodín = ${m.as[i].n} de ${m.as[i].s}` : '').filter(Boolean).join(' · ')}</div>` : ''}</div>`;
  }
  function tituloResultado(v) {
    const r = v.result, nom = r.cutter === null ? '' : v.names[r.cutter];
    if (v.phase === 'gameOver') {
      if (r.kind === 'chinchon') return `🎉 ¡CHINCHÓN de ${esc2(nom)}! Ganó el partido`;
      return v.winner === null ? 'Partido terminado' : `🏆 Ganó ${esc2(v.names[v.winner])}`;
    }
    return { chinchonComodin: `${esc2(nom)} hizo chinchón con comodín (−10)`, menosDiez: `${esc2(nom)} cortó con las 7 cartas en juegos (−10)`, resto: `${esc2(nom)} cortó`, mazo: 'Se acabó el mazo: nadie cortó' }[r.kind] || 'Fin de la mano';
  }
  function resultadoHtml(v) {
    const r = v.result; if (!r) return '';
    const fin = v.phase === 'gameOver';
    const filas = r.filas.map(f => `<div class="ch-rfila ${r.cutter === f.p ? 'corta' : ''}">
        <div class="rn"><b>${esc2(v.names[f.p])}</b>${r.cutter === f.p ? ' ✂️' : ''}<span class="rp ${f.puntos < 0 ? 'neg' : ''}">${f.puntos > 0 ? '+' : ''}${f.puntos}</span><span class="rt">${v.pts[f.p]}${v.out[f.p] ? ' · afuera' : ''}</span></div>
        <div class="cs">${f.sueltas.length ? f.sueltas.map(c => mini(c)).join('') : '<em>sin cartas sueltas</em>'}${f.pegadas && f.pegadas.length ? `<span class="peg-n">pegó ${f.pegadas.length}</span>` : ''}</div>
      </div>`).join('');
    const yo = v.me, listo = yo !== null && v.ready[yo];
    const faltan = v.names.filter((n, i) => !v.out[i] && !v.ready[i]);
    const soyHost = role === 'host';
    const botones = fin
      ? `<button class="btn" data-ch="revancha">Revancha</button><button class="btn sec" data-ch="salir">Salir</button>`
      : `${yo !== null && !v.out[yo] ? `<button class="btn" data-ch="listo" ${listo ? 'disabled' : ''}>${listo ? 'Esperando a los demás…' : 'Siguiente mano'}</button>` : ''}
         ${faltan.length ? `<div class="faltan">Faltan: ${faltan.map(esc2).join(', ')}</div>` : ''}
         ${soyHost && faltan.length ? '<button class="btn sec" data-ch="ya">Repartir igual</button>' : ''}`;
    const key = v.handNo + ':' + v.phase, anim = key !== resultadoKey; resultadoKey = key;
    return `<div class="ch-result ${anim ? '' : 'quieto'}"><div class="ch-rbox">
        <h3 class="${fin && v.winner === yo ? 'win' : ''}">${tituloResultado(v)}</h3>
        ${r.mesa.length ? `<div class="ch-sec">En la mesa</div><div class="ch-juegos">${r.mesa.map(m => juegoHtml(m, v)).join('')}</div>` : ''}
        <div class="ch-sec">Puntos de la mano</div>${filas}
        ${fin ? `<div class="ch-sec">Partida</div><div class="ch-tot">${v.names.map((n, i) => `<span class="${v.winner === i ? 'gan' : ''}">${esc2(n)} ${v.pts[i]}</span>`).join('')}</div>` : ''}
        <div class="ch-rbot">${botones}</div></div></div>`;
  }

  // ---------------- Hojas ----------------
  function abrirMenu() {
    const soyHost = role === 'host';
    const quitables = soyHost && ST ? ST.players.map((p, i) => ({ p, i })).filter(x => x.p.id !== cid && !ST.out[x.i]) : [];
    sheet(`<button class="x">✕</button><h2>Sala ${esc2(code || '')}</h2>
      <p style="color:var(--mut);margin-top:0">Conexión: ${soyHost ? '🟢 anfitrión' : connState === 'ok' ? '🟢 conectado' : connState === 'wait' ? '🟡 esperando' : '🔴 reconectando'}</p>
      ${soyHost ? '<button class="btn" data-chm="compartir">Compartir invitación</button>' : ''}
      <div class="row" style="margin-top:10px"><button class="btn sec" data-chm="sonido">${Sfx.sound ? '🔊 Sonido: sí' : '🔇 Sonido: no'}</button></div>
      <button class="btn sec" data-chm="ayuda">${LS.get('chinchon_ayuda', false) ? '💡 Ayuda de juegos: sí' : '💡 Ayuda de juegos: no'}</button>
      <button class="btn sec" data-chm="reglas">📖 Reglas del chinchón online</button>
      ${quitables.length ? `<h2 style="margin-top:16px">Sacar a un jugador</h2><p class="s-ayuda">Si alguien se fue y no vuelve, sacalo para que siga la partida.</p>${quitables.map(x => `<button class="btn sec" data-chm="sacar" data-i="${x.i}">Sacar a ${esc2(x.p.name)}</button>`).join('')}` : ''}
      <button class="btn sec" data-chm="salir" style="margin-top:14px">${soyHost ? 'Salir (la sala queda guardada)' : 'Salir de la sala'}</button>`);
  }
  function abrirChat() {
    sheet(`<button class="x">✕</button><h2>Mensaje rápido</h2>
      <div class="emojis">${EMOJIS.map(e => `<button data-chchat="${e}">${e}</button>`).join('')}</div>
      <div class="phr">${PHRASES.map(p => `<button data-chchat="${esc2(p)}">${esc2(p)}</button>`).join('')}</div>
      <div class="row"><input id="chChatInp" class="inp" maxlength="80" placeholder="Escribí algo…"><button class="btn" id="chChatSend" style="flex:.4">➤</button></div>`);
    const go = () => { const t = $('#chChatInp').value.trim(); if (t) { enviarChat(t); closeSheet(); } };
    $('#chChatSend').onclick = go; $('#chChatInp').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  function abrirLog() {
    const l = V ? V.log : [];
    sheet(`<button class="x">✕</button><h2>Historial</h2><div class="log">${l.slice().reverse().map(x => `<div>${esc2(x)}</div>`).join('')}</div>
      ${V && V.manos && V.manos.length ? `<h2 style="margin-top:16px">Manos</h2><table class="ch-tabla"><thead><tr><th>#</th>${V.names.map(n => `<th>${esc2(n)}</th>`).join('')}</tr></thead><tbody>${V.manos.map((m, k) => `<tr><td>${k + 1}</td>${V.names.map((_, i) => `<td>${m[i] === null || m[i] === undefined ? '—' : m[i]}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
      ${chatLog.length ? `<h2 style="margin-top:16px">Chat</h2><div class="log">${chatLog.slice().reverse().map(x => `<div>${esc2(x)}</div>`).join('')}</div>` : ''}`);
  }
  function abrirReglas() {
    sheet(`<button class="x">✕</button><h2>Chinchón online</h2><div class="rules">
      <h4>Objetivo</h4><p>Cortar la mano armando juegos con tus 7 cartas y dejando como máximo 5 puntos sueltos. Los puntos sueltos se suman a tu total. Quien llega a 100 puntos pierde y queda afuera; gana el último que sigue (o el que quede con menos).</p>
      <h4>Mazo</h4><p>50 cartas españolas: 48 (del Ancho al Rey, 4 palos) y 2 comodines. Ancho vale 1, del 2 al 9 su número, Sota 10, Caballo 11, Rey 12. El comodín suelto vale 50.</p>
      <h4>Tu mano</h4><p>Las cartas te llegan sin ordenar: arrastralas para acomodarlas como quieras. En el menú podés activar la ayuda de juegos, que marca con colores lo que ya combina.</p>
      <h4>Turno</h4><p>Robás una carta (del mazo, o solo la última del pozo) y descartás una. No podés descartar un comodín ni la carta que acabás de tomar del pozo. Si se acaba el mazo se mezcla el pozo; si se acaba por segunda vez la mano termina sin corte.</p>
      <h4>Juegos</h4><p><b>Grupo:</b> 3 o 4 cartas del mismo número, de distinto palo (máximo 1 comodín).<br><b>Escalera:</b> 3 o más cartas seguidas del mismo palo (hasta 2 comodines). El Ancho solo va antes del 2 (1-2-3), nunca después del Rey.<br><b>Chinchón:</b> las 7 cartas forman una sola escalera del mismo palo.</p>
      <h4>Cortar</h4><p>Primero robás y después cortás. No se corta con un comodín suelto. Se corta con la octava carta (la que robaste o la que sobra), que se descarta boca abajo y no cuenta: te quedan 7 en la mano. Después baja cada uno, en orden desde el de la derecha de quien cortó: armás tus juegos eligiendo las cartas ("Bajar juego") y pegás cartas sueltas a los juegos de la mesa, tuyos o ajenos (tocá la carta y el juego, arrastrala sobre el juego, o doble toque para mandarla sola). Podés deshacer, y "Automático" lo hace por vos. Un grupo no pasa de 4 cartas y los comodines no se pegan.</p>
      <h4>Puntos de la mano</h4><p>Quien no corta: suma lo que le quedó suelto después de bajar y pegar. Si los puntos sueltos de esas 7 son 5 o menos, los sumás; si las 7 forman juegos, restás 10. Chinchón con comodín: −10. Chinchón sin comodín: gana el partido y los demás suman 100.</p>
      <h4>Engancharse</h4><p>Se puede sumar alguien a una partida empezada (máximo 4). Entra en la próxima mano con los puntos del que más lleva. Quien ya quedó afuera no vuelve.</p></div>`);
  }

  // ---------------- Eventos ----------------
  el.addEventListener('click', e => {
    const t = e.target;
    const b = t.closest('[data-ch]');
    if (b) {
      const k = b.dataset.ch;
      if (k === 'home') { show('#home'); return; }
      if (k === 'crear') return crearSala();
      if (k === 'unirme') return unirse(el.querySelector('#chCodigo').value);
      if (k === 'volver') return unirse(b.dataset.cod);
      if (k === 'retomar') { if (!guardarNombre()) return; return retomarAnfitrion(LS.get('chinchon_host', null)); }
      if (k === 'reglas') return abrirReglas();
      if (k === 'menu') return abrirMenu();
      if (k === 'chat') return abrirChat();
      if (k === 'log') return abrirLog();
      if (k === 'compartir') return compartir();
      if (k === 'empezar') return empezar();
      if (k === 'salir') return salir();
      if (!V) return;
      if (k === 'mazo' || k === 'pozo') {
        if (!V.puedeRobar) { if (V.phase === 'playing' && V.me !== null && V.turn === V.me) toast('Ya robaste: ahora descartá'); else if (V.phase === 'playing') toast('No es tu turno'); return; }
        if (k === 'pozo' && !V.pozo.length) return toast('El pozo está vacío');
        return hacer({ type: 'robar', de: k });
      }
      if (k === 'bajarjuego') { if (selBaja.size >= 3) hacer({ type: 'bajarJuego', ids: [...selBaja] }); return; }
      if (k === 'deshacer') return hacer({ type: 'deshacer' });
      if (k === 'autobajar') return hacer({ type: 'auto' });
      if (k === 'bajado') return hacer({ type: 'bajado' });
      if (k === 'bajarpor') { if (role === 'host' && ST && ST.baja) { X.apply(ST, ST.baja.orden[ST.baja.i], { type: 'auto' }); pushUpdate(); } return; }
      if (k === 'descartar') { if (selId !== null) hacer({ type: 'descartar', id: selId }); return; }
      if (k === 'cortar') {
        const c = V.corte; if (!c) return;
        const txt = c.kind === 'chinchon' ? '¡Chinchón! Ganás la partida.' : c.points < 0 ? `Cortás y restás ${-c.points} puntos.` : c.points === 0 ? 'Cortás sin puntos sueltos.' : `Cortás y te quedan ${c.points} puntos sueltos.`;
        sheet(`<button class="x">✕</button><h2>¿Cortar la mano?</h2><p>${txt}</p><button class="btn" data-chm="cortarYa">Cortar</button><button class="btn sec" data-chm="cancelar">Seguir jugando</button>`);
        return;
      }
      if (k === 'listo') return hacer({ type: 'listo' });
      if (k === 'ya') return hacer({ type: 'siguiente' });
      if (k === 'revancha') return hacer({ type: 'revancha' });
      return;
    }
    const cd = t.closest('[data-card]');
    if ((cd || t.closest('[data-juego]')) && V && Date.now() - ultimoArrastre < 350) return;
    if (V && V.phase === 'bajando' && V.baja && V.me !== null && V.baja.turno === V.me) {
      const jd = t.closest('[data-juego]');
      if (jd) {
        const sc = V.hand.filter(x => selBaja.has(x.c.id));
        if (sc.length !== 1) return toast('Elegí una sola carta para pegarla a un juego');
        const j = +jd.dataset.juego;
        if (!X.puedePegar(V.baja.mesa[j], sc[0].c)) return toast('Esa carta no encaja ahí');
        return hacer({ type: 'pegar', id: sc[0].c.id, juego: j });
      }
      if (cd) {
        const id = +cd.dataset.card, x = V.hand.find(h => h.c.id === id);
        if (!x) return;
        const now = Date.now();
        if (lastTap.id === id && now - lastTap.t < 400) {
          lastTap = { id: -1, t: 0 };
          const js = V.baja.mesa.map((m, j) => X.puedePegar(m, x.c) ? j : -1).filter(j => j >= 0);
          if (js.length === 1) return hacer({ type: 'pegar', id, juego: js[0] });
          selBaja = new Set([id]); render();
          return toast(js.length ? 'Encaja en varios juegos: tocá el que quieras' : 'Esa carta no encaja en ningún juego');
        }
        lastTap = { id, t: now };
        if (selBaja.has(id)) selBaja.delete(id); else selBaja.add(id);
        return render();
      }
      return;
    }
    if (cd && V) {
      if (!(V.puedeDescartar)) { selId = null; return; }
      const id = +cd.dataset.card, x = V.hand.find(h => h.c.id === id);
      if (!x) return;
      if (x.c.n === 0) return toast('El comodín no se puede descartar');
      if (id === V.noDescartar) return toast('No podés descartar la carta que tomaste del pozo');
      const now = Date.now();
      if (lastTap.id === id && now - lastTap.t < 400) { lastTap = { id: -1, t: 0 }; return hacer({ type: 'descartar', id }); }
      lastTap = { id, t: now };
      selId = selId === id ? null : id;
      render();
      return;
    }
    if (selId !== null) { selId = null; render(); }
  });
  $('#overlay').addEventListener('click', e => {
    const c = e.target.closest('[data-chchat]');
    if (c) { enviarChat(c.dataset.chchat); closeSheet(); return; }
    const m = e.target.closest('[data-chm]');
    if (!m || $('#chScreen').classList.contains('hidden')) return;
    const k = m.dataset.chm;
    if (k === 'compartir') { closeSheet(); compartir(); }
    else if (k === 'sonido') { Sfx.sound = !Sfx.sound; LS.set('truco_sound', Sfx.sound); abrirMenu(); }
    else if (k === 'ayuda') { LS.set('chinchon_ayuda', !LS.get('chinchon_ayuda', false)); abrirMenu(); render(); }
    else if (k === 'reglas') abrirReglas();
    else if (k === 'salir') salir();
    else if (k === 'cancelar') closeSheet();
    else if (k === 'cortarYa') { closeSheet(); hacer({ type: 'cortar' }); }
    else if (k === 'sacar' && ST) { const i = +m.dataset.i; if (confirm(`¿Sacar a ${ST.players[i].name} de la partida?`)) { X.sacar(ST, i); closeSheet(); pushUpdate(); } }
  });


  // Arrastrar cartas de la mano para ordenarlas
  (function () {
    const mano = () => el.querySelector('.ch-hand');
    let d = null;
    el.addEventListener('pointerdown', e => {
      const c = e.target.closest('.ch-card[data-card]');
      if (!c || !c.parentNode.classList.contains('ch-hand') || e.button > 0) return;
      d = { c, id: +c.dataset.card, x0: e.clientX, y0: e.clientY, mov: false, pid: e.pointerId };
    });
    el.addEventListener('pointermove', e => {
      if (!d || e.pointerId !== d.pid) return;
      const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
      if (!d.mov) {
        if (Math.hypot(dx, dy) < 9) return;
        d.mov = true; arrastrando = true;
        try { d.c.setPointerCapture(d.pid); } catch (_) {}
        d.c.style.pointerEvents = 'none'; d.c.style.transition = 'none'; d.c.style.zIndex = 20; d.c.style.opacity = '.92';
      }
      d.c.style.transform = `translate(${dx}px,${dy}px) scale(1.06)`;
    });
    const fin = e => {
      if (!d || e.pointerId !== d.pid) return;
      const cur = d; d = null;
      if (!cur.mov) return;
      ultimoArrastre = Date.now();
      // en la bajada: soltar sobre un juego de la mesa la pega
      if (V && V.phase === 'bajando' && V.baja && V.me !== null && V.baja.turno === V.me) {
        const bajo = document.elementFromPoint(e.clientX, e.clientY), jd = bajo && bajo.closest('[data-juego]');
        if (jd) {
          const x = V.hand.find(h => h.c.id === cur.id), j = +jd.dataset.juego;
          arrastrando = false; renderPendiente = false;
          if (x && X.puedePegar(V.baja.mesa[j], x.c)) return hacer({ type: 'pegar', id: cur.id, juego: j });
          toast('Esa carta no encaja ahí'); return render();
        }
      }
      // la carta se suelta sobre la más cercana: va antes o después según de qué lado cae
      const r0 = cur.c.getBoundingClientRect();
      const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
      let best = null, bd = 1e9;
      mano().querySelectorAll('.ch-card').forEach(n => {
        if (n === cur.c) return;
        const r = n.getBoundingClientRect(), nx = r.left + r.width / 2, ny = r.top + r.height / 2;
        const dist = Math.hypot(cx - nx, (cy - ny) * 1.5);
        if (dist < bd) { bd = dist; best = { id: +n.dataset.card, despues: cx > nx }; }
      });
      if (best) {
        ordenMano = ordenMano.filter(i => i !== cur.id);
        const k = ordenMano.indexOf(best.id);
        ordenMano.splice(best.despues ? k + 1 : k, 0, cur.id);
      }
      arrastrando = false; renderPendiente = false;
      render();
    };
    el.addEventListener('pointerup', fin);
    el.addEventListener('pointercancel', fin);
  })();

  // Entrada por link (?chinchon=CODIGO)
  const linkCod = String(params.get('chinchon') || '').toUpperCase().slice(0, 5);
  if (linkCod.length >= 4) setTimeout(() => abrirChinchon(linkCod), 0);
  // Lo que usa la pantalla de inicio
  window.ChinchonInicio = {
    nombre: () => nombreInicial(),
    sala: () => (role ? code : null),
    guardada: () => ({ host: LS.get('chinchon_host', null), inv: LS.get('chinchon_guest', null) }),
    reglas: () => abrirReglas(),
    // accion: 'crear' | 'unirme' | 'retomar'
    entrar(accion, nombre, cod) {
      if (role) return abrirChinchon();
      nombre = String(nombre || '').trim().slice(0, 14);
      if (!nombre) return toast('Poné tu nombre');
      cod = String(cod || '').trim().toUpperCase();
      if (accion === 'unirme' && cod.length < 4) return toast('Ingresá el código de la sala');
      LS.set('chinchon_nombre', nombre);
      el.innerHTML = '';
      show('#chScreen');
      if (accion === 'crear') crearSala();
      else if (accion === 'unirme') unirse(cod);
      else retomarAnfitrion(LS.get('chinchon_host', null));
    },
  };
})();
