// Sistema de puntos del historial: a 15 = 1 punto, a 30 = 2.
// Serie = al mejor de 3; quien gana 2 partidos suma además un bonus igual a un partido.
const Puntos = (() => {
  const VALOR = { 15: 1, 30: 2 };
  const HUECO = 60 * 60 * 1000; // más de una hora entre partidos online = otra serie
  const cuenta = f => !f.oculto && f.ganador && VALOR[f.objetivo];
  const marcador = l => l.reduce((m, f) => (m[f.ganador]++, m), { Thiago: 0, Valentina: 0 });

  function calcular(filas) {
    const nuevo = () => ({ sueltos: 0, enSeries: 0, bonus: 0, total: 0 });
    const jugadores = { Thiago: nuevo(), Valentina: nuevo() };
    const series = [], grupos = new Map();
    filas.filter(cuenta).sort((a, b) => new Date(a.creado) - new Date(b.creado)).forEach(f => {
      const k = f.serie || f.id;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(f);
    });
    grupos.forEach(l => {
      const m = marcador(l);
      const g = m.Thiago >= 2 ? 'Thiago' : m.Valentina >= 2 ? 'Valentina' : null;
      // sin dos ganados (un solo partido o 1-1) cuentan como sueltos
      l.forEach(f => { jugadores[f.ganador][g ? 'enSeries' : 'sueltos'] += VALOR[f.objetivo]; });
      if (!g) return;
      const ult = l[l.length - 1], otro = g === 'Thiago' ? 'Valentina' : 'Thiago';
      jugadores[g].bonus += VALOR[ult.objetivo];
      series.push({ ganador: g, marcador: m[g] + '-' + m[otro], partidos: l.length, objetivo: ult.objetivo, desde: l[0].creado, hasta: ult.creado });
    });
    series.sort((a, b) => new Date(a.desde) - new Date(b.desde));
    Object.values(jugadores).forEach(j => { j.total = j.sueltos + j.enSeries + j.bonus; });
    return { jugadores, series };
  }

  // A qué serie pertenece un partido online recién terminado
  function enlazar(filas, p, ahora) {
    const ant = filas.filter(f => f.tipo === 'online' && f.id !== p.id && cuenta(f))
      .sort((a, b) => new Date(b.creado) - new Date(a.creado))[0];
    if (ant && ant.serie && ant.objetivo === p.objetivo && ahora - new Date(ant.creado) < HUECO) {
      const l = filas.filter(f => f.serie === ant.serie && f.id !== p.id && cuenta(f)), m = marcador(l);
      if (m.Thiago < 2 && m.Valentina < 2) return { serie: ant.serie, juego: l.length + 1 };
    }
    return { serie: 's-' + p.id, juego: 1 };
  }
  return { calcular, enlazar };
})();
if (typeof module !== 'undefined') module.exports = Puntos;
