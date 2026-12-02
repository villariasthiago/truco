// Tema "Jardín de Valentina": mariposas que revolotean y pétalos que caen.
// Solo anda cuando el tema activo es "jardin"; en los demás temas no hace nada.
(() => {
  const app = document.getElementById('app');
  if (!app) return;

  // ---- Capa de efectos (queda por encima del juego pero no tapa los toques) ----
  const capa = document.createElement('div');
  capa.id = 'jardinFx';
  app.appendChild(capa);

  // ---- Mariposa en SVG: dos alas que aletean (grandes arriba, chicas abajo) ----
  const COLORES = [
    { a: '#ffd23f', b: '#ffe98a', c: '#7a4a00', p: '#ff9a2e' },   // amarilla
    { a: '#ff7fb8', b: '#ffb6d6', c: '#7a2146', p: '#ffffff' },   // rosa
    { a: '#ff9a3c', b: '#ffc680', c: '#5a2a00', p: '#fff3d6' },   // naranja
    { a: '#b79cff', b: '#dccfff', c: '#3d2a7a', p: '#ffffff' },   // lila
    { a: '#ffffff', b: '#ffe3f0', c: '#8a3a5c', p: '#ff9cc6' },   // blanca
    { a: '#6fc3ff', b: '#bde4ff', c: '#1f4a7a', p: '#ffffff' },   // celeste
  ];
  function svgMariposa(c) {
    const ala = (lado) => {
      // X: coordenada del ala izquierda (0..20); para la derecha se refleja respecto de x = 20
      const X = (v) => (lado === 'izq' ? v : 40 - v);
      return `<g class="ala ${lado}">` +
        `<path d="M${X(20)} 18 C${X(10)} 0 ${X(0)} 2 ${X(1)} 11 C${X(2)} 18 ${X(12)} 21 ${X(20)} 20Z" fill="${c.a}" stroke="${c.c}" stroke-width="1"/>` +
        `<path d="M${X(20)} 21 C${X(12)} 22 ${X(5)} 28 ${X(8)} 34 C${X(12)} 39 ${X(19)} 30 ${X(20)} 24Z" fill="${c.b}" stroke="${c.c}" stroke-width="1"/>` +
        `<circle cx="${X(8)}" cy="10" r="2.6" fill="${c.p}" opacity=".9"/>` +
        `<circle cx="${X(10)}" cy="29" r="1.8" fill="${c.p}" opacity=".9"/>` +
        `</g>`;
    };
    return `<svg viewBox="0 0 40 40">${ala('izq')}${ala('der')}` +
      `<rect x="18.6" y="9" width="2.8" height="25" rx="1.4" fill="${c.c}"/>` +
      `<path d="M19.2 10C17.5 6 15.5 5 14 3.5M20.8 10C22.5 6 24.5 5 26 3.5" stroke="${c.c}" stroke-width="1.2" fill="none" stroke-linecap="round"/>` +
      `</svg>`;
  }

  const reducir = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = reducir ? 3 : 6;
  const mariposas = [];
  for (let i = 0; i < N; i++) {
    const el = document.createElement('div');
    el.className = 'mariposa';
    const tam = 30 + Math.random() * 18;
    el.style.width = el.style.height = tam + 'px';
    el.style.setProperty('--vel', (0.22 + Math.random() * 0.16).toFixed(2) + 's');
    el.innerHTML = svgMariposa(COLORES[i % COLORES.length]);
    capa.appendChild(el);
    mariposas.push({
      el, tam,
      f1: 0.05 + Math.random() * 0.07, f2: 0.06 + Math.random() * 0.08,
      f3: 0.21 + Math.random() * 0.12, f4: 0.19 + Math.random() * 0.12,
      p1: Math.random() * 6.28, p2: Math.random() * 6.28, p3: Math.random() * 6.28, p4: Math.random() * 6.28,
      rot: 0,
    });
  }

  // ---- Pétalos que caen despacito ----
  if (!reducir) {
    const PET = ['#ff9cc6', '#ffb6d6', '#ffe27a', '#ffffff', '#ff7fb8'];
    for (let i = 0; i < 9; i++) {
      const p = document.createElement('div');
      p.className = 'petalo';
      p.style.left = (Math.random() * 100) + '%';
      p.style.background = PET[i % PET.length];
      p.style.setProperty('--dur', (13 + Math.random() * 12).toFixed(1) + 's');
      p.style.setProperty('--del', (-Math.random() * 20).toFixed(1) + 's');
      p.style.setProperty('--dx', (Math.round((Math.random() - 0.5) * 120)) + 'px');
      capa.appendChild(p);
    }
  }

  // ---- Movimiento: cada mariposa recorre la pantalla en una trayectoria suave ----
  let t0 = performance.now(), corriendo = false;
  function pos(m, t) {
    const W = capa.clientWidth, H = capa.clientHeight;
    const x = W / 2 + W * 0.42 * Math.sin(m.f1 * t + m.p1) + 26 * Math.sin(m.f3 * t + m.p3);
    const y = H / 2 + H * 0.40 * Math.sin(m.f2 * t + m.p2) + 22 * Math.sin(m.f4 * t + m.p4);
    return [x, y];
  }
  function cuadro(now) {
    if (!corriendo) return;
    const t = (now - t0) / 1000;
    for (const m of mariposas) {
      const [x, y] = pos(m, t), [x2, y2] = pos(m, t + 0.05);
      const objetivo = Math.atan2(y2 - y, x2 - x) * 180 / Math.PI + 90;
      let d = ((objetivo - m.rot + 540) % 360) - 180;
      m.rot += d * 0.12;
      const bob = 5 * Math.sin(t * 7 + m.p1);
      m.el.style.transform = `translate(${(x - m.tam / 2).toFixed(1)}px,${(y - m.tam / 2 + bob).toFixed(1)}px) rotate(${m.rot.toFixed(1)}deg)`;
    }
    requestAnimationFrame(cuadro);
  }
  function actualizar() {
    const activo = app.dataset.theme === 'jardin' && !document.hidden;
    document.body.dataset.theme = app.dataset.theme;
    if (activo && !corriendo) { corriendo = true; requestAnimationFrame(cuadro); }
    else if (!activo) corriendo = false;
  }
  new MutationObserver(actualizar).observe(app, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', actualizar);
  actualizar();
})();
