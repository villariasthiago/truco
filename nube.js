// Nube del truco: usa el MISMO Supabase que el Planificador (la clave "anon" es pública por diseño;
// la protección está en las reglas de la tabla, ver supabase-partidas.sql).
// - Presencia: saber si el otro está conectado.
// - Historial: tabla "partidas" (online y anotador entre Thiago y Valentina).
// Si no hay internet o la tabla no existe todavía, las partidas quedan en una cola local y se mandan después.
const Nube = (() => {
  const URL = 'https://cgpiwvwpajijwyeduvdm.supabase.co';
  const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNncGl3dndwYWppand5ZWR1dmRtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI5ODI1MTQsImV4cCI6MjEwODU1ODUxNH0.pImaAQYhI7qKDg4oluvz1F_JR-WGmSkoMs-ekV-oREA';
  const TABLA = 'partidas';
  const K_COLA = 'truco_cola_partidas';
  const K_CACHE = 'truco_cache_partidas';
  let sb = null;
  try { sb = window.supabase.createClient(URL, KEY); } catch (e) { sb = null; }

  const leer = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* nada */ } };

  // ---------------- Presencia ----------------
  let canal = null;
  function presencia(yo, alCambiar) {
    if (!sb) return;
    try { if (canal) sb.removeChannel(canal); } catch (e) { /* nada */ }
    const otro = yo === 'thiago' ? 'valentina' : 'thiago';
    try {
      canal = sb.channel('presencia-truco', { config: { presence: { key: yo } } });
      canal.on('presence', { event: 'sync' }, () => {
        alCambiar(!!(canal.presenceState()[otro] || []).length);
      }).subscribe(async st => {
        if (st === 'SUBSCRIBED') { try { await canal.track({ at: Date.now() }); } catch (e) { /* nada */ } }
      });
    } catch (e) { /* nada */ }
  }

  // ---------------- Historial ----------------
  const cola = () => leer(K_COLA, []);
  let vaciando = false;
  async function vaciarCola() {
    if (!sb || vaciando) return false;
    vaciando = true;
    try {
      let q = cola();
      while (q.length) {
        const p = q[0];
        // no se manda "oculto": así volver a guardar una partida nunca le cambia ese estado
        const { error } = await sb.from(TABLA).upsert(p);
        if (error) throw error;
        q = cola().filter(x => !(x.id === p.id && JSON.stringify(x) === JSON.stringify(p)));
        escribir(K_COLA, q);
      }
      return true;
    } catch (e) { return false; } finally { vaciando = false; }
  }
  // p = { id, tipo: 'online' | 'anotador', objetivo, thiago, valentina, ganador: 'Thiago' | 'Valentina' | null, serie?, juego? }
  async function guardar(p) {
    const q = cola().filter(x => x.id !== p.id);
    q.push(p);
    escribir(K_COLA, q);
    return vaciarCola();
  }
  const pendientes = () => cola().length;

  async function listar() {
    if (!sb) return { ok: false, filas: leer(K_CACHE, []), error: 'Sin conexión con la base de datos' };
    await vaciarCola();
    const { data, error } = await sb.from(TABLA).select('*').order('creado', { ascending: false }).limit(1000);
    if (error) return { ok: false, filas: leer(K_CACHE, []), error: error.message || 'No se pudo leer' };
    escribir(K_CACHE, data);
    return { ok: true, filas: data };
  }
  // "Quitar" no borra nada: marca la partida como oculta (no cuenta) y queda guardada para poder restaurarla.
  async function ocultar(id, oculto) {
    if (!sb) return false;
    const { error } = await sb.from(TABLA).update({ oculto: !!oculto }).eq('id', id);
    return !error;
  }

  // Une una partida ya guardada a una serie (partido, revancha, bueno)
  async function marcarSerie(id, serie, juego) {
    if (!sb) return false;
    const { error } = await sb.from(TABLA).update({ serie, juego }).eq('id', id);
    return !error;
  }

  // "Limpiar quitadas" SÍ borra de verdad, pero solo las que ya estaban quitadas (la base no deja borrar otras).
  // Devuelve cuántas borró, o -1 si falló.
  async function limpiarQuitadas() {
    if (!sb) return -1;
    const { data, error } = await sb.from(TABLA).delete().eq('oculto', true).select('id');
    if (error) return -1;
    return (data || []).length;
  }

  // ---------------- Canal de sala (plan B si falla la conexión directa) ----------------
  // Manda los mensajes del juego por Supabase Realtime (broadcast), el mismo servicio que ya usa la presencia.
  function canalSala(nombre, alMensaje, alEstado) {
    if (!sb) return null;
    let ch = null, listo = false;
    try {
      ch = sb.channel(nombre, { config: { broadcast: { self: false } } });
      ch.on('broadcast', { event: 'm' }, msg => { try { alMensaje(msg && msg.payload); } catch (e) { /* nada */ } })
        .subscribe(st => { listo = st === 'SUBSCRIBED'; try { alEstado && alEstado(listo); } catch (e) { /* nada */ } });
    } catch (e) { return null; }
    return {
      listo: () => listo,
      enviar: p => { if (!listo) return false; try { ch.send({ type: 'broadcast', event: 'm', payload: p }); return true; } catch (e) { return false; } },
      cerrar: () => { try { sb.removeChannel(ch); } catch (e) { /* nada */ } },
    };
  }

  // ---------------- Historial de chinchón (tabla aparte) ----------------
  // c = { id, jugadores: [nombres en orden de mesa], puntos: [totales], ganador: nombre | null, manos: [[...]] }
  const K_COLA_C = 'chinchon_cola', K_CACHE_C = 'chinchon_cache', TABLA_C = 'chinchon_partidas';
  let vaciandoC = false;
  async function vaciarColaC() {
    if (!sb || vaciandoC) return false;
    vaciandoC = true;
    try {
      let q = leer(K_COLA_C, []);
      while (q.length) {
        const p = q[0];
        const { error } = await sb.from(TABLA_C).upsert(p);
        if (error) throw error;
        q = leer(K_COLA_C, []).filter(x => !(x.id === p.id && JSON.stringify(x) === JSON.stringify(p)));
        escribir(K_COLA_C, q);
      }
      return true;
    } catch (e) { return false; } finally { vaciandoC = false; }
  }
  async function guardarChinchon(c) {
    const q = leer(K_COLA_C, []).filter(x => x.id !== c.id);
    q.push(c);
    escribir(K_COLA_C, q);
    return vaciarColaC();
  }
  async function listarChinchon() {
    if (!sb) return { ok: false, filas: leer(K_CACHE_C, []), error: 'Sin conexión con la base de datos' };
    await vaciarColaC();
    const { data, error } = await sb.from(TABLA_C).select('*').order('creado', { ascending: false }).limit(1000);
    if (error) return { ok: false, filas: leer(K_CACHE_C, []), error: error.message || 'No se pudo leer' };
    escribir(K_CACHE_C, data);
    return { ok: true, filas: data };
  }
  async function ocultarChinchon(id, oculto) {
    if (!sb) return false;
    const { error } = await sb.from(TABLA_C).update({ oculto: !!oculto }).eq('id', id);
    return !error;
  }
  const pendientesChinchon = () => leer(K_COLA_C, []).length;

  return { guardarChinchon, listarChinchon, ocultarChinchon, pendientesChinchon, presencia, guardar, listar, ocultar, marcarSerie, limpiarQuitadas, pendientes, vaciarCola: () => { vaciarColaC(); return vaciarCola(); }, canalSala, hayNube: () => !!sb };
})();
window.addEventListener('online', () => Nube.vaciarCola());
