// Pantalla de inicio: una pestaña por juego y los ajustes generales aparte.
(() => {
  const CH = window.ChinchonInicio;

  function elegir(j) {
    LS.set('inicio_juego', j);
    $('#segJuego').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.j === j));
    $('#tabTruco').classList.toggle('hidden', j !== 'truco');
    $('#tabChinchon').classList.toggle('hidden', j !== 'chinchon');
    if (j === 'chinchon') pintarInicio();
  }
  window.pintarInicio = () => {
    const inp = $('#hcNombre');
    if (document.activeElement !== inp) inp.value = CH.nombre() || '';
    const { host, inv } = CH.guardada(), sala = CH.sala();
    $('#hcVolver').innerHTML = sala
      ? `<button class="btn sec" data-hc="abrir">↩ Volver a la partida ${esc(sala)}</button>`
      : `${host && host.code ? `<button class="btn sec" data-hc="retomar">↩ Retomar mi sala ${esc(host.code)}</button>` : ''}
         ${inv && inv.code ? `<button class="btn sec" data-hc="volver" data-cod="${esc(inv.code)}">↩ Volver a la sala ${esc(inv.code)}</button>` : ''}`;
  };
  // al volver al inicio se actualizan el nombre y las salas guardadas
  new MutationObserver(() => { if (!$('#home').classList.contains('hidden')) pintarInicio(); })
    .observe($('#home'), { attributes: true, attributeFilter: ['class'] });

  $('#segJuego').onclick = e => { const b = e.target.closest('button'); if (b) elegir(b.dataset.j); };
  $('#hcCrear').onclick = () => CH.entrar('crear', $('#hcNombre').value);
  $('#hcUnirme').onclick = () => CH.entrar('unirme', $('#hcNombre').value, $('#hcCodigo').value);
  $('#hcVolver').onclick = e => {
    const b = e.target.closest('[data-hc]'); if (!b) return;
    if (b.dataset.hc === 'abrir') return abrirChinchon();
    CH.entrar(b.dataset.hc === 'volver' ? 'unirme' : 'retomar', $('#hcNombre').value, b.dataset.cod);
  };
  $('#hcAnot').onclick = () => abrirAnotador('chinchon');
  $('#hcHist').onclick = () => abrirAnotador('chinchon', true);
  $('#hcReglas').onclick = () => CH.reglas();

  function ajustes() {
    sheet(`<button class="x">✕</button><h2>⚙️ Ajustes</h2>
      <button class="btn sec" data-aj="theme">🎨 Tema: ${themeName()}</button>
      <button class="btn sec" data-aj="deck">🃏 Mazo: ${deckName()}</button>
      <button class="btn sec" data-aj="sound">${Sfx.sound ? '🔊 Sonido: sí' : '🔇 Sonido: no'}</button>
      <button class="btn sec" data-aj="voice">${Sfx.voice ? '🗣️ Voces: sí' : '🤐 Voces: no'}</button>
      <p class="credits">Cartas pixel art: Jose Angel Canabal y Fran-Ko (itch.io)</p>`);
  }
  $('#btnAjustes').onclick = ajustes;
  $('#overlay').addEventListener('click', e => {
    const b = e.target.closest('[data-aj]'); if (!b) return;
    const k = b.dataset.aj;
    if (k === 'theme') nextTheme();
    if (k === 'deck' && !nextDeck()) toast('El Jardín usa las cartas dibujadas (los pixel están en Verde)');
    if (k === 'sound') { Sfx.sound = !Sfx.sound; LS.set('truco_sound', Sfx.sound); }
    if (k === 'voice') { Sfx.voice = !Sfx.voice; LS.set('truco_voice', Sfx.voice); }
    ajustes();
  });

  elegir(LS.get('inicio_juego', 'truco') === 'chinchon' ? 'chinchon' : 'truco');
})();
