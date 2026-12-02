# Truco

Truco argentino para jugar online de a dos, desde el celular.

**Jugar:** https://villariasthiago.github.io/truco/

- Uno crea la sala (a 15 o 30, con o sin flor) y comparte el código.
- El otro entra con el código o el link.
- Conexión directa entre celulares (PeerJS). Si se corta, se reconecta solo con la partida guardada.
- Incluye anotador con fosforitos para jugar en persona.

`engine.js` tiene las reglas (también incrustadas en `index.html`). Tests: `node test.js`.

## Modo contra la PC
Desde el inicio, **Jugar contra la PC (prueba)** arranca una partida sin red ni segundo celu (`bot.js`).

## Temas
Por defecto arranca con el **Jardín 🌹** (verde, rosas, margaritas, flores amarillas y mariposas que revolotean). Se cambia en 🎨 Tema: Jardín, Oscuro, Paño verde y Colorido. Archivos del Jardín: `jardin.css`, `jardin.js` (mariposas y pétalos) y `jardin.svg` (fondo).

## Mazos
Se elige en 🃏 Mazo (inicio o menú): `cartas/canabal/` y `cartas/franko/` (pixel art) o el mazo dibujado en SVG.

Créditos: arte de cartas de Jose Angel Canabal y Fran-Ko (itch.io).
