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
  let filas = [], filtro = 'todo', verQuitadas = false, estado = { ok: true, error: '' };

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
  const tarjeta = (titulo, icono, d) => {
    const n = d.Thiago + d.Valentina;
    const lider = d.Thiago === d.Valentina ? '' : d.Thiago > d.Valentina ? 'Thiago' : 'Valentina';
    const sub = o => {
      const x = d['a' + o], m = x.Thiago + x.Valentina;
      return `<div class="h-obj"><b>A ${o}</b><span class="${x.Thiago > x.Valentina ? 'lid' : ''}">${x.Thiago}</span><i>–</i><span class="${x.Valentina > x.Thiago ? 'lid' : ''}">${x.Valentina}</span><em>(${m})</em></div>`;
    };
    return `<div class="h-card ${titulo === 'Total' ? 'total' : ''}">
      <div class="h-tit">${icono} ${titulo}</div>
      <div class="h-score"><span class="${lider === 'Thiago' ? 'lid' : ''}"><small>Thiago</small>${d.Thiago}</span><i>–</i><span class="${lider === 'Valentina' ? 'lid' : ''}"><small>Valentina</small>${d.Valentina}</span></div>
      <div class="h-n">${n} partida${n === 1 ? '' : 's'}</div>
      <div class="h-objs">${sub(15)}${sub(30)}</div></div>`;
  };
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
  function tablaPuntos() {
    const r = Puntos.calcular(filas);
    const fila = n => { const x = r.jugadores[n]; return `<tr><td>${n}</td><td>${x.sueltos}</td><td>${x.enSeries}</td><td>${x.bonus}</td><td><b>${x.total}</b></td></tr>`; };
    const ganadas = n => r.series.filter(x => x.ganador === n).length;
    const lista = r.series.slice().reverse().map(x => `<tr><td>${dia(x.desde)}</td><td>${hora(x.desde)}–${dia(x.desde) === dia(x.hasta) ? '' : dia(x.hasta) + ' '}${hora(x.hasta)}</td><td>${x.objetivo}</td><td>${x.ganador} ${x.marcador}</td></tr>`).join('');
    const revancha = r.series.filter(x => x.partidos === 2).length;
    return `<div class="h-card h-pts">
        <div class="h-tit">🏅 Puntos</div>
        <table><thead><tr><th>Jugador</th><th>Sueltos</th><th>En series</th><th>Bonus</th><th>Total</th></tr></thead><tbody>${fila('Thiago')}${fila('Valentina')}</tbody></table>
        <p class="h-nota">Partido a 15: 1 punto · a 30: 2 puntos. Ganar una serie suma un bonus igual a un partido (+1 o +2).</p>
      </div>
      <div class="h-card h-pts">
        <div class="h-tit">🔁 Series (${r.series.length})</div>
        <p>Ganadas: Thiago ${ganadas('Thiago')} · Valentina ${ganadas('Valentina')}<br>Definidas en la revancha (2-0): ${revancha} · con bueno (2-1): ${r.series.length - revancha}</p>
        ${r.series.length ? `<details class="h-manos"><summary>Ver horarios</summary><table><thead><tr><th>Día</th><th>Horario</th><th>A</th><th>Ganó</th></tr></thead><tbody>${lista}</tbody></table></details>` : ''}
      </div>`;
  }

  function pintarHistorial() {
    const r = resumen();
    const pend = Nube.pendientes();
    let lista = filas.filter(f => (filtro === 'todo' || f.tipo === filtro) && (verQuitadas ? f.oculto : !f.oculto));
    const quitadas = filas.filter(f => f.oculto).length;
    document.getElementById('histBody').innerHTML = `
      ${estado.ok ? '' : `<div class="h-aviso">No se pudo leer el historial de la nube (${esc(estado.error)}). Si es la primera vez, falta crear la tabla: está en <code>supabase-partidas.sql</code>. Se muestra lo último guardado en este celu.</div>`}
      ${pend ? `<div class="h-aviso">⏳ ${pend} partida${pend === 1 ? '' : 's'} esperando para subirse a la nube.</div>` : ''}
      <div class="h-cards">${tarjeta('Online', '🌐', r.online)}${tarjeta('Anotador', '📝', r.anotador)}${tarjeta('Total', '🏆', r.total)}</div>
      ${tablaPuntos()}
      <div class="seg h-filtro">${[['todo', 'Todas'], ['online', 'Online'], ['anotador', 'Anotador']].map(([k, t]) => `<button data-f="${k}" class="${filtro === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="h-lista">${lista.length ? lista.map(f => `
        <div class="h-fila ${f.oculto ? 'quitada' : ''}">
          <div class="h-fecha">${f.tipo === 'online' ? '🌐' : '📝'} ${fechaCorta(f.creado)}${f.objetivo ? ' · a ' + f.objetivo : ''}</div>
          <div class="h-res">
            <span class="${f.ganador === 'Thiago' ? 'gan' : ''}">Thiago ${f.thiago}</span>
            <i>–</i>
            <span class="${f.ganador === 'Valentina' ? 'gan' : ''}">${f.valentina} Valentina</span>
          </div>
          ${serieDe(f)}
          ${f.manos && f.manos.length ? `<details class="h-manos"><summary>Ver manos (${f.manos.length})</summary>${tablaManos(f.manos, ['Thiago', 'Valentina'], f.objetivo)}</details>` : ''}
          <div class="h-pie">${f.ganador ? '🏆 ' + f.ganador : '<em>sin terminar</em>'}
            <button class="h-btn" data-q="${esc(f.id)}" data-o="${f.oculto ? 0 : 1}">${f.oculto ? '↩ Restaurar' : '🗑 Quitar'}</button></div>
        </div>`).join('') : `<p class="h-vacio">${verQuitadas ? 'No hay partidas quitadas.' : 'Todavía no hay partidas guardadas. ¡A jugar!'}</p>`}</div>
      <button class="btn sec h-quitadas">${verQuitadas ? '← Volver al historial' : `Ver quitadas (${quitadas})`}</button>
      ${verQuitadas && quitadas ? `<button class="btn sec h-limpiar">🧹 Limpiar quitadas (${quitadas})</button>` : ''}
      <p class="h-nota">“Quitar” saca la partida del conteo pero queda guardada: la podés restaurar cuando quieras. “Limpiar quitadas” las borra para siempre. Solo se cuentan partidas entre Thiago y Valentina.</p>`;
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
