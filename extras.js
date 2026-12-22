// Extras del truco (se carga al final, después del juego):
//  - "¿Quién sos?" cada vez que se abre (salvo que llegue desde el Planificador, que ya sabe quién es)
//  - presencia (si el otro está conectado), igual que en el Planificador
//  - historial de partidas online y del anotador (Thiago vs Valentina), guardado en el Supabase del Planificador
//  - enlace con el Planificador (invitación automática: ?auto=host|join&sala=CODIGO&nombre=Thiago)
(() => {
  const NOMBRES = ['Thiago', 'Valentina'];
  const otroDe = n => (n === 'Thiago' ? 'Valentina' : 'Thiago');
  const conectad = n => (n === 'Valentina' ? 'conectada' : 'conectado');

  // ---------------- Avisos al Planificador (cuando el truco corre dentro de su iframe) ----------------
  window.avisarPlanner = (tipo) => {
    try { if (window.parent !== window) window.parent.postMessage({ planner: true, juego: 'truco', tipo, codigo: code }, '*'); } catch (e) { /* nada */ }
  };

  // ---------------- Presencia ----------------
  let otroOnline = null;
  function pintarPresencia() {
    const box = document.getElementById('presBox');
    if (!box) return;
    if (!Nube.hayNube() || NOMBRES.indexOf(myName) < 0) { box.innerHTML = ''; return; }
    const o = otroDe(myName);
    box.innerHTML = otroOnline
      ? `<span class="pres-dot on"></span> <b>${o}</b> está ${conectad(o)} ahora`
      : `<span class="pres-dot"></span> ${o} no está ${conectad(o)}`;
    box.classList.toggle('on', !!otroOnline);
  }
  function iniciarPresencia(nombre) {
    otroOnline = null;
    pintarPresencia();
    Nube.presencia(nombre.toLowerCase(), on => {
      const antes = otroOnline;
      otroOnline = on;
      pintarPresencia();
      if (on && antes === false) toast(`💚 ${otroDe(nombre)} está ${conectad(otroDe(nombre))}`);
    });
  }

  // ---------------- Identidad ----------------
  window.setIdentidad = (nombre) => {
    if (NOMBRES.indexOf(nombre) < 0) return;
    const cambio = myName !== nombre || !window.__idListo;
    myName = nombre; myG = genderOf(nombre);
    LS.set('truco_name', nombre);
    syncWho();
    theme = themeOf(nombre);
    applyTheme();
    if (V && role) render();
    if (cambio || !window.__idListo) iniciarPresencia(nombre);
    window.__idListo = true;
    cerrarGate();
  };
  function cerrarGate() {
    const g = document.getElementById('whoGate');
    g.classList.add('hidden'); g.innerHTML = '';
  }
  function mostrarGate() {
    const g = document.getElementById('whoGate');
    const sugerido = params.get('sala') ? 'Valentina' : '';
    g.innerHTML = `<div class="gate-card">
      <h1>Truco<span>.</span></h1>
      <h2>¿Quién sos?</h2>
      <button class="gate-btn gate-t ${sugerido === 'Thiago' ? 'sug' : ''}" data-q="Thiago">🟩 Thiago</button>
      <button class="gate-btn gate-v ${sugerido === 'Valentina' ? 'sug' : ''}" data-q="Valentina">🌹 Valentina</button>
    </div>`;
    g.classList.remove('hidden');
    g.onclick = e => { const b = e.target.closest('[data-q]'); if (b) setIdentidad(b.dataset.q); };
  }

  // ---------------- Entrada desde el Planificador ----------------
  const nombreURL = params.get('nombre');
  if (NOMBRES.indexOf(nombreURL) >= 0) {
    setIdentidad(nombreURL);
    const modo = params.get('auto');
    const cod = String(params.get('sala') || '').toUpperCase().slice(0, 5);
    if (cod.length >= 4 && (modo === 'host' || modo === 'join')) {
      LS.del('truco_host'); LS.del('truco_guest');
      code = cod;
      if (modo === 'host') {
        role = 'host';
        cfg = LS.get('truco_cfg', { target: 30, flor: false });
        ST = null;
        LS.set('truco_host', { code, cfg, name: myName, st: null });
        enterGame(); startHost();
      } else {
        role = 'guest';
        LS.set('truco_guest', { code, name: myName });
        enterGame(); startGuest();
      }
    }
  } else {
    mostrarGate();
  }

  // ---------------- Guardar partidas ----------------
  const esTV = (a, b) => a !== b && NOMBRES.indexOf(a) >= 0 && NOMBRES.indexOf(b) >= 0;

  // Online: la guarda el anfitrión cuando termina el partido (una sola vez por partido).
  window.registrarOnline = (st) => {
    if (!st || vsPC || role !== 'host') return;
    if (st.phase !== 'gameOver') { st.saved = false; st.hid = null; return; }
    if (st.saved) return;
    const n = st.names;
    if (!esTV(n[0], n[1])) return;
    st.saved = true;
    st.hid = 'o-' + code + '-' + Date.now().toString(36);
    const pts = {}; pts[n[0]] = st.score[0]; pts[n[1]] = st.score[1];
    guardarOnline({ id: st.hid, tipo: 'online', objetivo: st.cfg.target, thiago: pts.Thiago, valentina: pts.Valentina, ganador: n[st.winner] });
    toast('📊 Partida guardada en el historial');
  };

  // Primero se guarda el partido y después se lo une a la serie que corresponda
  // (así no se pierde nada si no hay conexión para leer el historial).
  async function guardarOnline(p) {
    await Nube.guardar(p);
    const r = await Nube.listar();
    if (r.ok) Object.assign(p, Puntos.enlazar(r.filas, p, Date.now())), await Nube.marcarSerie(p.id, p.serie, p.juego);
  }

  // Anotador: se guarda al llegar al objetivo (solo si los nombres son Thiago y Valentina).
  // silencioso = solo actualizar a qué serie pertenece una partida ya guardada
  window.registrarAnotador = (silencioso) => {
    if (!esTV(AN.names[0], AN.names[1])) return;
    const gano = AN.pts.findIndex(p => p >= AN.target);
    if (gano < 0 && !AN.gid) return;
    if (silencioso && !AN.gid) return;
    if (!AN.gid) AN.gid = 'a-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const pts = {}; pts[AN.names[0]] = AN.pts[0]; pts[AN.names[1]] = AN.pts[1];
    Nube.guardar({ id: AN.gid, tipo: 'anotador', objetivo: AN.target, thiago: pts.Thiago, valentina: pts.Valentina, ganador: gano < 0 ? null : AN.names[gano], serie: AN.serie ? AN.serie.id : null, juego: AN.serie ? AN.serie.res.length + 1 : null, manos: AN.manos.map(m => [m[AN.names.indexOf('Thiago')], m[AN.names.indexOf('Valentina')]]) });
    LS.set('truco_anot', AN); // que no se pierda el id si se cierra la app
    if (gano >= 0 && !silencioso) toast('📊 Partida guardada en el historial');
  };

  // ---------------- Pantalla de historial ----------------
  let filas = [], filtro = 'todo', verQuitadas = false, vista = 'stats', estado = { ok: true, error: '' };

  const OBJ = [15, 30];
  const vacio = () => ({ Thiago: 0, Valentina: 0, a15: { Thiago: 0, Valentina: 0 }, a30: { Thiago: 0, Valentina: 0 } });
  function resumen() {
    const r = { online: vacio(), anotador: vacio(), total: vacio() };
    filas.filter(f => !f.oculto && f.ganador).forEach(f => {
      const sumar = d => { d[f.ganador]++; if (OBJ.indexOf(f.objetivo) >= 0) d['a' + f.objetivo][f.ganador]++; };
      if (r[f.tipo]) sumar(r[f.tipo]);
      sumar(r.total);
    });
    return r;
  }
  const fechaCorta = iso => { try { return new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

  // "Revancha · serie Thiago 1-1" para las partidas que son parte de una serie
  function serieDe(f) {
    if (!f.serie) return '';
    const m = { Thiago: 0, Valentina: 0 };
    const partes = filas.filter(x => x.serie === f.serie && !x.oculto && x.ganador);
    if (f.tipo === 'online' && partes.length < 2) return '';
    partes.forEach(x => m[x.ganador]++);
    return `<div class="h-serie">${['Partido', 'Revancha', 'Bueno'][f.juego - 1] || 'Serie'} · serie Thiago ${m.Thiago}-${m.Valentina} Valentina</div>`;
  }

  const hora = iso => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
  const dia = iso => new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
  const diaLargo = iso => new Date(iso).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  const lid = (a, b) => (a > b ? 'lid' : '');
  // fila comparativa: valor de Thiago · concepto · valor de Valentina
  const comp = (titulo, t, v, sinLider) => `<div class="h-comp"><b class="${sinLider ? '' : lid(t, v)}">${t}</b><span>${titulo}</span><b class="${sinLider ? '' : lid(v, t)}">${v}</b></div>`;
  const bloque = (titulo, cuerpo) => `<div class="h-card h-bloque"><div class="h-tit">${titulo}</div>${cuerpo}</div>`;

  // Tantos = lo anotado en cada partido, ganado o perdido
  function tantos() {
    const t = { n: 0, Thiago: 0, Valentina: 0 };
    filas.filter(f => !f.oculto && f.ganador).forEach(f => { t.n++; t.Thiago += f.thiago; t.Valentina += f.valentina; });
    return t;
  }

  function marcadorGeneral(r) {
    const t = r.jugadores.Thiago.total, v = r.jugadores.Valentina.total;
    const texto = t === v ? 'Van empatados' : `${t > v ? 'Thiago' : 'Valentina'} va arriba por ${Math.abs(t - v)}`;
    return `<div class="h-card total h-general">
      <div class="h-tit">🏆 Puntaje general</div>
      <div class="h-score"><span class="${lid(t, v)}"><small>Thiago</small>${t}</span><i>–</i><span class="${lid(v, t)}"><small>Valentina</small>${v}</span></div>
      <div class="h-n">${texto}</div></div>`;
  }

  function pintarEstadisticas(r) {
    const c = resumen(), t = tantos(), J = r.jugadores;
    const prom = n => (t.n ? (t[n] / t.n).toFixed(1).replace('.', ',') : '0');
    const ganadas = (n, cant) => r.series.filter(x => x.ganador === n && (!cant || x.partidos === cant)).length;
    const lista = r.series.slice().reverse().map(x => `<tr><td>${dia(x.desde)}</td><td>${hora(x.desde)}–${hora(x.hasta)}${dia(x.desde) === dia(x.hasta) ? '' : ' (+1 día)'}</td><td>${x.objetivo}</td><td>${x.ganador} ${x.marcador}</td></tr>`).join('');
    const nombres = '<div class="h-comp h-nombres"><b>Thiago</b><span></span><b>Valentina</b></div>';
    return bloque('🏅 De dónde salen los puntos', nombres
        + comp('Partidos sueltos', J.Thiago.sueltos, J.Valentina.sueltos)
        + comp('Partidos en series', J.Thiago.enSeries, J.Valentina.enSeries)
        + comp('Bonus por series', J.Thiago.bonus, J.Valentina.bonus)
        + '<p class="h-nota">A 15 vale 1 punto, a 30 vale 2. Ganar una serie suma otro tanto.</p>')
      + bloque('🎯 Tantos anotados', nombres
        + comp('En total', t.Thiago, t.Valentina)
        + comp('Promedio por partido', prom('Thiago'), prom('Valentina'), t.Thiago === t.Valentina))
      + bloque(`🃏 Partidos ganados (${t.n} jugados)`, nombres
        + comp('En total', c.total.Thiago, c.total.Valentina)
        + comp('A 15', c.total.a15.Thiago, c.total.a15.Valentina)
        + comp('A 30', c.total.a30.Thiago, c.total.a30.Valentina)
        + comp('Online', c.online.Thiago, c.online.Valentina)
        + comp('Anotador', c.anotador.Thiago, c.anotador.Valentina))
      + bloque(`🔁 Series ganadas (${r.series.length} jugadas)`, nombres
        + comp('En total', ganadas('Thiago'), ganadas('Valentina'))
        + comp('En la revancha (2-0)', ganadas('Thiago', 2), ganadas('Valentina', 2))
        + comp('Con bueno (2-1)', ganadas('Thiago', 3), ganadas('Valentina', 3))
        + (r.series.length ? `<details class="h-manos"><summary>Ver horarios</summary><table><thead><tr><th>Día</th><th>Horario</th><th>A</th><th>Ganó</th></tr></thead><tbody>${lista}</tbody></table></details>` : ''));
  }

  const partida = f => `
    <details class="h-fila ${f.oculto ? 'quitada' : ''}">
      <summary><em>${f.tipo === 'online' ? '🌐' : '📝'} ${hora(f.creado)}</em>
        <span class="${f.ganador === 'Thiago' ? 'gan' : ''}">Thiago ${f.thiago}</span><i>–</i><span class="${f.ganador === 'Valentina' ? 'gan' : ''}">${f.valentina} Valentina</span></summary>
      <div class="h-fecha">${f.objetivo ? 'A ' + f.objetivo + ' · ' : ''}${f.ganador ? 'ganó ' + f.ganador : 'sin terminar'}</div>
      ${serieDe(f)}
      ${f.manos && f.manos.length ? `<details class="h-manos"><summary>Ver manos (${f.manos.length})</summary>${tablaManos(f.manos, ['Thiago', 'Valentina'], f.objetivo)}</details>` : ''}
      <button class="h-btn" data-q="${esc(f.id)}" data-o="${f.oculto ? 0 : 1}">${f.oculto ? '↩ Restaurar' : '🗑 Quitar'}</button>
    </details>`;

  // Partidas agrupadas por día; solo el más reciente arranca abierto
  function pintarPartidas() {
    const lista = filas.filter(f => (filtro === 'todo' || f.tipo === filtro) && (verQuitadas ? f.oculto : !f.oculto));
    const quitadas = filas.filter(f => f.oculto).length;
    const dias = new Map();
    lista.forEach(f => { const k = new Date(f.creado).toDateString(); if (!dias.has(k)) dias.set(k, []); dias.get(k).push(f); });
    const grupos = [...dias.values()].map((l, i) => {
      const g = n => l.filter(f => f.ganador === n).length;
      return `<details class="h-dia" ${i ? '' : 'open'}><summary><b>${diaLargo(l[0].creado)}</b><span>${l.length} partida${l.length === 1 ? '' : 's'} · ${g('Thiago')}-${g('Valentina')}</span></summary>${l.map(partida).join('')}</details>`;
    }).join('');
    return `<div class="seg h-filtro">${[['todo', 'Todas'], ['online', 'Online'], ['anotador', 'Anotador']].map(([k, t]) => `<button data-f="${k}" class="${filtro === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="h-lista">${grupos || `<p class="h-vacio">${verQuitadas ? 'No hay partidas quitadas.' : 'Todavía no hay partidas guardadas. ¡A jugar!'}</p>`}</div>
      <button class="btn sec h-quitadas">${verQuitadas ? '← Volver al historial' : `Ver quitadas (${quitadas})`}</button>
      ${verQuitadas && quitadas ? `<button class="btn sec h-limpiar">🧹 Limpiar quitadas (${quitadas})</button>` : ''}
      <p class="h-nota">“Quitar” saca la partida del conteo pero queda guardada: la podés restaurar cuando quieras. “Limpiar quitadas” las borra para siempre.</p>`;
  }

  function pintarHistorial() {
    const r = Puntos.calcular(filas);
    const pend = Nube.pendientes();
    document.getElementById('histBody').innerHTML = `
      ${estado.ok ? '' : `<div class="h-aviso">No se pudo leer el historial de la nube (${esc(estado.error)}). Si es la primera vez, falta crear la tabla: está en <code>supabase-partidas.sql</code>. Se muestra lo último guardado en este celu.</div>`}
      ${pend ? `<div class="h-aviso">⏳ ${pend} partida${pend === 1 ? '' : 's'} esperando para subirse a la nube.</div>` : ''}
      ${marcadorGeneral(r)}
      <div class="seg h-filtro">${[['stats', '📊 Estadísticas'], ['partidas', '🃏 Partidas']].map(([k, t]) => `<button data-v="${k}" class="${vista === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      ${vista === 'stats' ? pintarEstadisticas(r) : pintarPartidas()}`;
  }

  async function cargarHistorial() {
    const r = await Nube.listar();
    filas = r.filas || [];
    estado = { ok: r.ok, error: r.error || '' };
    pintarHistorial();
  }
  window.abrirHistorial = () => {
    show('#histScreen');
    document.getElementById('histBody').innerHTML = '<p class="h-vacio">Cargando…</p>';
    cargarHistorial();
  };
  document.getElementById('btnHist').onclick = abrirHistorial;
  document.getElementById('histBack').onclick = () => show(role ? '#game' : '#home');
  document.getElementById('histBody').addEventListener('click', async e => {
    const v = e.target.closest('[data-v]');
    if (v) { vista = v.dataset.v; return pintarHistorial(); }
    const f = e.target.closest('[data-f]');
    if (f) { filtro = f.dataset.f; return pintarHistorial(); }
    if (e.target.closest('.h-quitadas')) { verQuitadas = !verQuitadas; return pintarHistorial(); }
    const lim = e.target.closest('.h-limpiar');
    if (lim) {
      const n = filas.filter(x => x.oculto).length;
      if (!confirm(`¿Borrar PARA SIEMPRE ${n} partida${n === 1 ? ' quitada' : 's quitadas'}?\nEsto no se puede deshacer.`)) return;
      lim.disabled = true;
      const borradas = await Nube.limpiarQuitadas();
      if (borradas < 0) { toast('No se pudo limpiar, probá de nuevo'); lim.disabled = false; return; }
      filas = filas.filter(x => !x.oculto);
      toast(`🧹 ${borradas} partida${borradas === 1 ? '' : 's'} borrada${borradas === 1 ? '' : 's'}`);
      pintarHistorial();
      return;
    }
    const b = e.target.closest('[data-q]');
    if (!b) return;
    const quitar = b.dataset.o === '1';
    if (quitar && !confirm('¿Quitar esta partida del conteo?\nNo se borra: queda guardada y la podés restaurar.')) return;
    b.disabled = true;
    const ok = await Nube.ocultar(b.dataset.q, quitar);
    if (!ok) { toast('No se pudo actualizar, probá de nuevo'); b.disabled = false; return; }
    const fila = filas.find(x => x.id === b.dataset.q);
    if (fila) fila.oculto = quitar;
    pintarHistorial();
  });
})();
