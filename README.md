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
Hay dos: **Verde pixel 🟩** (paño verde estilo pixel art, con las cartas pixel) y **Jardín 🌹** (flores, rosas y mariposas, con cartas dibujadas). Thiago arranca con Verde y Valentina con Jardín; después cada uno puede cambiar en 🎨 Tema y se guarda por persona.

## ¿Quién sos?
Al abrir el truco pregunta quién sos (Thiago o Valentina) cada vez. Si se abre desde el Planificador ya lo sabe y no pregunta.

## Conectado / desconectado
Se ve en el inicio si el otro está conectado (mismo Supabase del Planificador).

## Historial
Las partidas **online** y las del **anotador** entre Thiago y Valentina se guardan solas en Supabase (tabla `partidas`, mismo proyecto que el Planificador) y se ven en 📊 Historial: online, anotador y total. 🗑 *Quitar* saca una partida del conteo pero queda guardada y se puede restaurar. En "Ver quitadas", 🧹 *Limpiar quitadas* las borra para siempre (la base solo permite borrar las que ya están quitadas). La tabla se crea una sola vez con `supabase-partidas.sql`.

## Ícono
`icono.svg` (y sus PNG) es el logo: pestaña del navegador, ícono de la compu y de "instalar como app" (`manifest.webmanifest`).

## Desde el Planificador
El Planificador también muestra el historial debajo de los juegos. Abre el truco con `?auto=host|join&sala=CODIGO&nombre=Thiago|Valentina`: crea o se une a la sala sin preguntar quién es.

## Mazos
Se elige en 🃏 Mazo (inicio o menú): `cartas/canabal/` y `cartas/franko/` (pixel art, en el tema Verde). El Jardín usa siempre el mazo dibujado en SVG.

Créditos: arte de cartas de Jose Angel Canabal y Fran-Ko (itch.io).
