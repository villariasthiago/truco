// Anotador de chinchón: 2 a 4 jugadores. Queda solo en este dispositivo, NO va al historial.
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

  if (typeof module !== 'undefined') { module.exports = { estado, quienReparte, LIMITE }; return; }

  const POR_DEFECTO = ['Thiago', 'Valentina', 'Jugador 3', 'Jugador 4'];
  let CH = LS.get('chinchon_anot', null) || { n: 2, names: POR_DEFECTO.slice(), manos: [], primero: 0 };
  let carga = {}; // lo que se está escribiendo de la mano actual
  const box = $('#anotChinchon');
  const nombre = i => CH.names[i].trim() || POR_DEFECTO[i];
  const guardar = () => LS.set('chinchon_anot', CH);

  function render() {
    const e = estado(CH.manos, CH.n), rep = quienReparte(CH.manos, CH.n, CH.primero);
    const ids = [...Array(CH.n).keys()];
    box.innerHTML = `
      <div class="seg ch-n">${[2, 3, 4].map(k => `<button data-n="${k}" class="${k === CH.n ? 'on' : ''}">${k} jug.</button>`).join('')}</div>
      <p class="s-ayuda">✏️ Tocá un nombre para cambiarlo.</p>
      <div class="ch-jugadores">${ids.map(i => `
        <div class="ch-col ${e.fuera[i] ? 'fuera' : ''} ${!e.terminado && i === rep ? 'reparte' : ''}">
          <input class="ch-nombre" data-nom="${i}" maxlength="12" value="${esc(CH.names[i])}" aria-label="Nombre del jugador ${i + 1}">
          <div class="ch-total">${e.tot[i]}</div>
          <button class="ch-rep" data-rep="${i}">${e.fuera[i] ? '❌ Afuera' : !e.terminado && i === rep ? '🃏 Reparte' : '&nbsp;'}</button>
        </div>`).join('')}</div>
      ${e.terminado ? `<div class="ch-fin">${e.ganador >= 0 ? `🏆 Ganó <span data-gan="${e.ganador}">${esc(nombre(e.ganador))}</span>` : 'Empate: se pasaron con los mismos puntos'}</div>` : `
      <div class="ch-mano"><h3>Mano ${CH.manos.length + 1}</h3>
        ${ids.filter(i => !e.fuera[i]).map(i => `<div class="ch-fila">
          <span data-quien="${i}">${esc(nombre(i))}</span>
          <button data-menos="${i}" class="ch-menos ${carga[i] === -10 ? 'on' : ''}">−10</button>
          <input type="number" inputmode="numeric" min="0" step="1" placeholder="0" data-pts="${i}" value="${carga[i] > 0 ? carga[i] : ''}" aria-label="Puntos de ${esc(nombre(i))}">
        </div>`).join('')}
        <button class="btn" data-anotar>Anotar mano</button></div>`}
      ${CH.manos.length ? `<table class="ch-tabla"><thead><tr><th>#</th>${ids.map(i => `<th data-th="${i}">${esc(nombre(i))}</th>`).join('')}</tr></thead>
        <tbody>${CH.manos.map((m, k) => `<tr><td>${k + 1}</td>${m.map(p => `<td>${p === null ? '—' : p}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
      <div class="row" style="margin-top:12px"><button class="btn sec" data-deshacer ${CH.manos.length ? '' : 'disabled'}>Deshacer mano</button><button class="btn sec" data-nueva>Nueva partida</button></div>`;
    guardar();
  }

  function reiniciar() { CH.manos = []; carga = {}; CH.primero = 0; }

  function anotar() {
    const e = estado(CH.manos, CH.n);
    if (e.terminado) return;
    if (!Object.values(carga).some(v => v)) return toast('Cargá los puntos de la mano');
    if (Object.values(carga).some(v => v !== -10 && (v < 0 || !Number.isInteger(v)))) return toast('Puntos inválidos');
    CH.manos.push([...Array(CH.n).keys()].map(i => (e.fuera[i] ? null : carga[i] || 0)));
    carga = {};
    const d = estado(CH.manos, CH.n);
    render();
    const salio = d.fuera.findIndex((f, i) => f && !e.fuera[i]);
    if (d.ganador >= 0) toast(`🏆 Ganó ${nombre(d.ganador)}`);
    else if (salio >= 0) toast(`❌ ${nombre(salio)} pasó los ${LIMITE}`);
  }

  box.addEventListener('input', ev => {
    const t = ev.target;
    if (t.dataset.pts !== undefined) {
      const i = +t.dataset.pts;
      carga[i] = t.value === '' ? 0 : Number(t.value);
      box.querySelector(`[data-menos="${i}"]`).classList.remove('on');
    } else if (t.dataset.nom !== undefined) {
      const i = +t.dataset.nom;
      CH.names[i] = t.value; guardar();
      box.querySelectorAll(`[data-quien="${i}"],[data-th="${i}"],[data-gan="${i}"]`).forEach(x => { x.textContent = nombre(i); });
    }
  });

  box.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.n) {
      if (+d.n === CH.n) return;
      if (CH.manos.length && !confirm('Cambiar la cantidad de jugadores empieza una partida nueva. ¿Seguimos?')) return;
      CH.n = +d.n; reiniciar();
    } else if (d.menos !== undefined) {
      carga[d.menos] = carga[d.menos] === -10 ? 0 : -10;
    } else if (d.rep !== undefined) {
      if (CH.manos.length) return; // el primero que reparte se elige antes de anotar
      CH.primero = +d.rep;
    } else if (d.anotar !== undefined) {
      return anotar();
    } else if (d.deshacer !== undefined) {
      CH.manos.pop(); carga = {};
    } else if (d.nueva !== undefined) {
      if (CH.manos.length && !confirm('¿Empezar una partida nueva?')) return;
      reiniciar();
    }
    render();
  });

  // ---------------- Selector de juego del anotador ----------------
  function elegirJuego(j) {
    LS.set('anot_juego', j);
    $('#anotJuego').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.j === j));
    $('#anotTruco').classList.toggle('hidden', j !== 'truco');
    box.classList.toggle('hidden', j !== 'chinchon');
    if (j === 'chinchon') render();
  }
  $('#anotJuego').onclick = ev => { const b = ev.target.closest('button'); if (b) elegirJuego(b.dataset.j); };
  elegirJuego(LS.get('anot_juego', 'truco') === 'chinchon' ? 'chinchon' : 'truco');
})(this);
