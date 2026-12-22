// Anotador de chinchón: 2 a 4 jugadores. Las partidas terminadas van al historial/ranking (Supabase).
(function (root) {
  const LIMITE = 100; // queda afuera el que PASA los 100

  // manos = [[puntos del jugador 0, del 1, ...], ...]; null = ya estaba afuera
  function estado(manos, n) {
    const tot = Array(n).fill(0), fuera = Array(n).fill(false);
    manos.forEach(m => m.forEach((p, i) => {
      if (p === null || fuera[i]) return;
      tot[i] += p;
      if (tot[i] > LIMITE) fuera[i] = true;
    }));
    const vivos = [...Array(n).keys()].filter(i => !fuera[i]);
    let ganador = -1;
    if (manos.length && vivos.length === 1) ganador = vivos[0];
    // si se pasan todos en la misma mano, gana el que quedó con menos (empate: se sigue sin ganador)
    const min = Math.min(...tot);
    const empate = manos.length > 0 && !vivos.length && tot.filter(t => t === min).length > 1;
    if (manos.length && !vivos.length && !empate) ganador = tot.indexOf(min);
    return { tot, fuera, ganador, terminado: ganador >= 0 || empate };
  }

  // reparte en ronda, salteando a los que quedaron afuera
  function quienReparte(manos, n, primero) {
    let d = primero % n;
    for (let k = 1; k <= manos.length; k++) {
      const { fuera } = estado(manos.slice(0, k), n);
      for (let s = 1; s <= n; s++) if (!fuera[(d + s) % n]) { d = (d + s) % n; break; }
    }
    return d;
  }

  // intercambia dos asientos (mesa circular): nombres, puntos de cada mano y quién reparte primero
  function intercambiar(names, manos, primero, i, j) {
    const sw = a => { const b = a.slice(); b[i] = a[j]; b[j] = a[i]; return b; };
    return { names: sw(names), manos: manos.map(sw), primero: primero === i ? j : primero === j ? i : primero };
  }

  if (typeof module !== 'undefined') { module.exports = { estado, quienReparte, intercambiar, LIMITE }; return; }

  const POOL0 = ['Thiago', 'Valentina', 'Nicolas', 'Paula', 'Mamá', 'Tía Cari', 'Tía Lore'];
  let pool = LS.get('chinchon_pool', null) || POOL0.slice();
  // Hay dos anotadores separados: la familia y el mano a mano de Thiago y Valentina.
  const DOS = ['Thiago', 'Valentina'];
  const esDos = nombres => nombres.length === 2 && DOS.every(n => nombres.indexOf(n) >= 0);
  const CLAVE = { familia: 'chinchon_anot', dos: 'chinchon_anot_dos' };
  const vacia = m => ({ names: m === 'dos' ? DOS.slice() : [], manos: [], primero: 0 });
  function leerCH(m) {
    const c = LS.get(CLAVE[m], null) || vacia(m);
    if (c.n && c.names.length > c.n) c.names = c.names.slice(0, c.n); // estado viejo (4 casilleros fijos)
    delete c.n;
    c.names = c.names.filter(x => x && !/^Jugador \d$/.test(x));
    return c;
  }
  // Antes había un solo anotador: si tenía un mano a mano, pasa al de los dos.
  const previo = leerCH('familia');
  if (esDos(previo.names)) {
    if (previo.manos.length && !LS.get(CLAVE.dos, null)) LS.set(CLAVE.dos, previo);
    LS.set(CLAVE.familia, vacia('familia'));
  }
  let modo = LS.get('chinchon_modo', 'familia') === 'dos' ? 'dos' : 'familia';
  let CH = leerCH(modo);
  let carga = {};            // lo que se está escribiendo de la mano actual
  let vista = 'partida';     // partida | ranking | hh
  let filas = [], estadoNube = { ok: true, error: '' }, verQuitadas = false;
  const box = $('#anotChinchon');
  const nombre = i => CH.names[i];
  const guardar = () => { LS.set(CLAVE[modo], CH); LS.set('chinchon_pool', pool); };
  const fecha = iso => { try { return new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

  // sube la partida a la nube cuando termina (y la mantiene al día si se corrige después)
  function sincronizar() {
    const e = estado(CH.manos, CH.names.length);
    if (!CH.gid && !e.terminado) return;
    if (!CH.gid) CH.gid = 'c-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    if (typeof Nube === 'undefined') return;
    Nube.guardarChinchon({ id: CH.gid, jugadores: CH.names.slice(), puntos: e.tot, ganador: e.ganador >= 0 ? CH.names[e.ganador] : null, manos: CH.manos });
  }

  function tablaManos(names, manos) {
    return `<table class="ch-tabla"><thead><tr><th>#</th>${names.map(n => `<th>${esc(n)}</th>`).join('')}</tr></thead>
      <tbody>${manos.map((m, k) => `<tr><td>${k + 1}</td>${m.map(p => `<td>${p === null ? '—' : p}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  // ---------------- Partida ----------------
  function vistaPartida() {
    const n = CH.names.length, e = estado(CH.manos, n), rep = quienReparte(CH.manos, n, CH.primero);
    const ids = [...Array(n).keys()];
    let html = '';
    if (!CH.manos.length && modo === 'familia') {
      const lista = pool.concat(CH.names.filter(x => pool.indexOf(x) < 0));
      html += `<p class="s-ayuda">Tocá a los que juegan, en el orden en que se sientan (2 a 4).</p>
        <div class="ch-chips">${lista.map((nm, k) => { const q = CH.names.indexOf(nm); return `<button class="ch-chip ${q >= 0 ? 'on' : ''}" data-chip="${k}">${q >= 0 ? `<b>${q + 1}</b>` : ''}${esc(nm)}</button>`; }).join('')}<button class="ch-chip otro" data-otro>➕ Otro</button></div>`;
    }
    if (n < 2) return html + '<p class="s-ayuda">Elegí al menos 2 jugadores para empezar.</p>';
    if (modo === 'familia' && !CH.manos.length && esDos(CH.names)) return html + '<p class="s-ayuda">El mano a mano de ustedes dos se anota en la pestaña “Los dos”, así no se mezcla con el ranking familiar.</p>';
    html += `<p class="s-ayuda">↔ Con las flechas movés a cada uno para que el orden coincida con la mesa (reparte el que sigue).</p>
      <div class="ch-jugadores">${ids.map(i => `
        <div class="ch-col ${e.fuera[i] ? 'fuera' : ''} ${!e.terminado && i === rep ? 'reparte' : ''}">
          <div class="ch-mov"><button data-mov="${i}" data-dir="-1" aria-label="Mover a la izquierda">◀</button><button data-mov="${i}" data-dir="1" aria-label="Mover a la derecha">▶</button></div>
          <div class="ch-nombre">${esc(nombre(i))}</div>
          <div class="ch-total">${e.tot[i]}</div>
          <button class="ch-rep" data-rep="${i}">${e.fuera[i] ? '❌ Afuera' : !e.terminado && i === rep ? '🃏 Reparte' : '&nbsp;'}</button>
        </div>`).join('')}</div>
      ${e.terminado ? `<div class="ch-fin">${e.ganador >= 0 ? `🏆 Ganó ${esc(nombre(e.ganador))}` : 'Empate: se pasaron con los mismos puntos'}</div>` : `
      <div class="ch-mano"><h3>Mano ${CH.manos.length + 1}</h3>
        ${ids.filter(i => !e.fuera[i]).map(i => `<div class="ch-fila">
          <span>${esc(nombre(i))}</span>
          <button data-menos="${i}" class="ch-menos ${carga[i] === -10 ? 'on' : ''}">−10</button>
          <input type="number" inputmode="numeric" min="0" step="1" placeholder="0" data-pts="${i}" value="${carga[i] > 0 ? carga[i] : ''}" aria-label="Puntos de ${esc(nombre(i))}">
        </div>`).join('')}
        <button class="btn" data-anotar>Anotar mano</button></div>`}
      ${CH.manos.length ? tablaManos(CH.names, CH.manos) : ''}
      <div class="row" style="margin-top:12px"><button class="btn sec" data-deshacer ${CH.manos.length ? '' : 'disabled'}>Deshacer mano</button><button class="btn sec" data-nueva>Nueva partida</button></div>`;
    return html;
  }

  // ---------------- Ranking y mano a mano ----------------
  const delModo = f => esDos(f.jugadores) === (modo === 'dos');
  const terminadas = () => filas.filter(f => !f.oculto && f.ganador && delModo(f));
  function filaPartida(f) {
    const p = f.puntos || [];
    return `<div class="h-fila ${f.oculto ? 'quitada' : ''}">
      <div class="h-fecha">🃏 ${fecha(f.creado)} · ${f.jugadores.length} jugadores</div>
      <div class="h-res ch-res">${f.jugadores.map((n, i) => `<span class="${n === f.ganador ? 'gan' : ''}">${esc(n)} ${p[i] === undefined ? '' : p[i]}</span>`).join('')}</div>
      <div class="h-pie">${f.ganador ? '🏆 ' + esc(f.ganador) : '<em>sin ganador</em>'}
        <button class="h-btn" data-q="${esc(f.id)}" data-o="${f.oculto ? 0 : 1}">${f.oculto ? '↩ Restaurar' : '🗑 Quitar'}</button></div>
      ${f.manos && f.manos.length ? `<details class="h-manos"><summary>Ver manos (${f.manos.length})</summary>${tablaManos(f.jugadores, f.manos)}</details>` : ''}
    </div>`;
  }
  function avisos() {
    const pend = Nube.pendientesChinchon();
    return `${estadoNube.ok ? '' : `<div class="h-aviso">No se pudo leer la nube (${esc(estadoNube.error)}). Se muestra lo último guardado en este celu.</div>`}
      ${pend ? `<div class="h-aviso">⏳ ${pend} partida${pend === 1 ? '' : 's'} esperando para subirse a la nube.</div>` : ''}`;
  }
  function quitadasBtn(lista) {
    const q = filas.filter(f => f.oculto && delModo(f)).length;
    return `<button class="btn sec h-quitadas" data-vq>${verQuitadas ? '← Volver' : `Ver quitadas (${q})`}</button>`;
  }
  function vistaRanking() {
    const cuenta = {};
    pool.concat(CH.names).forEach(n => { cuenta[n] = cuenta[n] || { g: 0, j: 0 }; });
    terminadas().forEach(f => f.jugadores.forEach(n => {
      cuenta[n] = cuenta[n] || { g: 0, j: 0 };
      cuenta[n].j++; if (n === f.ganador) cuenta[n].g++;
    }));
    const orden = Object.keys(cuenta).sort((a, b) => cuenta[b].g - cuenta[a].g || cuenta[a].j - cuenta[b].j || (pool.indexOf(a) + 1 || 99) - (pool.indexOf(b) + 1 || 99));
    const medalla = ['🥇', '🥈', '🥉'];
    const lista = filas.filter(f => delModo(f) && (verQuitadas ? f.oculto : !f.oculto)).slice(0, verQuitadas ? 50 : 15);
    return `${avisos()}<h3 class="ch-tit">🏆 Ranking familiar</h3>
      <div class="ch-rank">${orden.map((n, k) => `<div class="ch-rk ${k < 3 && cuenta[n].g ? 'top' : ''}"><span class="pos">${cuenta[n].g && k < 3 ? medalla[k] : k + 1}</span><b>${esc(n)}</b><span class="g">${cuenta[n].g} <small>ganadas</small></span><span class="j">${cuenta[n].j} jugadas</span></div>`).join('')}</div>
      <h3 class="ch-tit">${verQuitadas ? 'Quitadas' : 'Últimas partidas'}</h3>
      <div class="h-lista">${lista.map(filaPartida).join('') || '<p class="h-vacio">Todavía no hay partidas guardadas.</p>'}</div>${quitadasBtn()}`;
  }
  function vistaHH() {
    const win = { Thiago: 0, Valentina: 0 };
    terminadas().forEach(f => { win[f.ganador]++; });
    const lider = win.Thiago === win.Valentina ? '' : win.Thiago > win.Valentina ? 'Thiago' : 'Valentina';
    const lista = filas.filter(f => delModo(f) && f.ganador !== null && (verQuitadas ? f.oculto : !f.oculto));
    const n = win.Thiago + win.Valentina;
    return `${avisos()}<div class="h-card total"><div class="h-tit">🆚 Chinchón: Thiago vs Valentina</div>
      <div class="h-score"><span class="${lider === 'Thiago' ? 'lid' : ''}"><small>Thiago</small>${win.Thiago}</span><i>–</i><span class="${lider === 'Valentina' ? 'lid' : ''}"><small>Valentina</small>${win.Valentina}</span></div>
      <div class="h-n">${n} partida${n === 1 ? '' : 's'} de a dos</div></div>
      <div class="h-lista" style="margin-top:12px">${lista.map(filaPartida).join('') || `<p class="h-vacio">${verQuitadas ? 'No hay quitadas.' : 'Todavía no hay partidas entre ustedes dos.'}</p>`}</div>${quitadasBtn()}`;
  }

  async function cargar() {
    const r = await Nube.listarChinchon();
    filas = r.filas || [];
    estadoNube = { ok: r.ok, error: r.error || '' };
    if (vista !== 'partida') render();
  }

  function render() {
    const tabs = [['familia', '👨‍👩‍👧 Familia'], ['dos', '💞 Los dos']];
    box.innerHTML = `<div class="seg ch-tabs">${tabs.map(([k, t]) => `<button data-v="${k}" class="${modo === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      ${vista === 'partida' ? vistaPartida() : vista === 'ranking' ? vistaRanking() : vistaHH()}`;
    guardar();
  }
  const vistaHistorial = () => (modo === 'dos' ? 'hh' : 'ranking');

  function reiniciar() { CH.manos = []; carga = {}; CH.primero = 0; CH.gid = null; }

  function anotar() {
    const n = CH.names.length, e = estado(CH.manos, n);
    if (e.terminado) return;
    if (!Object.values(carga).some(v => v)) return toast('Cargá los puntos de la mano');
    if (Object.values(carga).some(v => v !== -10 && (v < 0 || !Number.isInteger(v)))) return toast('Puntos inválidos');
    CH.manos.push([...Array(n).keys()].map(i => (e.fuera[i] ? null : carga[i] || 0)));
    carga = {};
    const d = estado(CH.manos, n);
    render();
    sincronizar();
    const salio = d.fuera.findIndex((f, i) => f && !e.fuera[i]);
    if (d.ganador >= 0) toast(`🏆 Ganó ${nombre(d.ganador)}`);
    else if (salio >= 0) toast(`❌ ${nombre(salio)} pasó los ${LIMITE}`);
  }

  // mueve un jugador de lugar sin cambiar quién reparte ahora
  function mover(i, dir) {
    const n = CH.names.length, j = (i + dir + n) % n;
    if (i === j) return;
    const hay = CH.manos.length && !estado(CH.manos, n).terminado;
    const r = hay ? quienReparte(CH.manos, n, CH.primero) : -1;
    const x = intercambiar(CH.names, CH.manos, CH.primero, i, j);
    const rNuevo = r === i ? j : r === j ? i : r;
    CH.names = x.names; CH.manos = x.manos; CH.primero = x.primero;
    const c = carga; carga = Object.assign({}, c); carga[i] = c[j]; carga[j] = c[i];
    if (hay && quienReparte(CH.manos, n, CH.primero) !== rNuevo) {
      const ok = [...Array(n).keys()].find(k => quienReparte(CH.manos, n, k) === rNuevo);
      if (ok !== undefined) CH.primero = ok;
    }
    sincronizar();
  }

  box.addEventListener('input', ev => {
    const t = ev.target;
    if (t.dataset.pts !== undefined) {
      const i = +t.dataset.pts;
      carga[i] = t.value === '' ? 0 : Number(t.value);
      box.querySelector(`[data-menos="${i}"]`).classList.remove('on');
    }
  });

  box.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.v) {
      guardar();
      modo = d.v; LS.set('chinchon_modo', modo);
      CH = leerCH(modo); carga = {}; verQuitadas = false;
      if (soloHistorial) vista = vistaHistorial();
      return render();
    }
    if (d.vq !== undefined) { verQuitadas = !verQuitadas; return render(); }
    if (d.q !== undefined) {
      const quitar = d.o === '1';
      if (quitar && !confirm('¿Quitar esta partida del ranking?\nNo se borra: queda guardada y la podés restaurar.')) return;
      b.disabled = true;
      if (!(await Nube.ocultarChinchon(d.q, quitar))) { toast('No se pudo actualizar, probá de nuevo'); b.disabled = false; return; }
      const f = filas.find(x => x.id === d.q); if (f) f.oculto = quitar;
      return render();
    }
    if (d.chip !== undefined) {
      const lista = pool.concat(CH.names.filter(x => pool.indexOf(x) < 0));
      const nm = lista[+d.chip], q = CH.names.indexOf(nm);
      if (q >= 0) CH.names.splice(q, 1);
      else if (CH.names.length >= 4) return toast('Son 4 como máximo');
      else CH.names.push(nm);
      CH.primero = 0; carga = {};
    } else if (d.otro !== undefined) {
      const nm = (prompt('Nombre del jugador:') || '').trim().slice(0, 12);
      if (!nm) return;
      if (pool.indexOf(nm) < 0) pool.push(nm);
      if (CH.names.indexOf(nm) < 0 && CH.names.length < 4) CH.names.push(nm);
    } else if (d.mov !== undefined) {
      mover(+d.mov, +d.dir);
    } else if (d.menos !== undefined) {
      carga[d.menos] = carga[d.menos] === -10 ? 0 : -10;
    } else if (d.rep !== undefined) {
      if (CH.manos.length) return; // el primero que reparte se elige antes de anotar
      CH.primero = +d.rep;
    } else if (d.anotar !== undefined) {
      return anotar();
    } else if (d.deshacer !== undefined) {
      CH.manos.pop(); carga = {}; sincronizar();
    } else if (d.nueva !== undefined) {
      if (CH.manos.length && !confirm('¿Empezar una partida nueva?')) return;
      reiniciar();
    }
    render();
  });

  // ---------------- Selector de juego del anotador ----------------
  // Se entra desde el inicio: cada juego tiene su anotador y su historial.
  let soloHistorial = false;
  window.abrirAnotador = (j, historial) => {
    soloHistorial = !!historial;
    show('#anotScreen');
    $('#anotTitulo').textContent = j === 'truco' ? 'Anotador de truco' : historial ? 'Historial de chinchón' : 'Anotador de chinchón';
    $('#anotTruco').classList.toggle('hidden', j !== 'truco');
    box.classList.toggle('hidden', j !== 'chinchon');
    if (j !== 'chinchon') return;
    vista = historial ? vistaHistorial() : 'partida'; verQuitadas = false;
    render();
    if (historial) cargar();
  };
})(this);
