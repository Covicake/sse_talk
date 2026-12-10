# sse-talk

Aplicación de la demo de la charla sobre Server-Sent Events. Los asistentes abren la página y participan: se ven conectados, reciben mensajes del presentador, alimentan una gráfica con sus reacciones, votan y ven cómo recuperan lo perdido tras un corte.

- Cómo levantarlo en local con Docker: [docs/docker-local.md](docs/docker-local.md)
- Diseño de la demo: [docs/demo.md](docs/demo.md)
- Texto de la charla: [docs/guion.md](docs/guion.md)
- Chuleta, una entrada por diapositiva: [docs/chuleta.md](docs/chuleta.md)

## Estructura

| Ruta | Contenido |
|---|---|
| `shared/` | Tipos y constantes del contrato de eventos, compartidos por servidor y cliente |
| `server/` | Servidor Node 22 con TypeScript, solo `node:http`, sin dependencias en tiempo de ejecución |
| `client/` | Página de la demo en React con TypeScript (Vite, base `/demo/`) |
| `slides/` | El deck de la charla (Vite + TypeScript, un único HTML) |
| `scripts/demo.sh` | Atajos del presentador (`curl` a los endpoints de administración) |

## Contrato de eventos

**Eventos de registro**, con `id`, guardados en un buffer de 500 y reenviables con `Last-Event-ID`. Repetirlos no rompe nada.

| Evento | Datos |
|---|---|
| `mensaje` | `{ texto }` |
| `votacion` | `{ pregunta, opciones, abierta }` |
| `votos` | `{ totales }` (totales completos, no el voto individual) |
| `pagina` | `{ pagina }`: `entrada`, `difusion`, `actividad`, `votacion`, `corte` o `texto`. El último gana |

**Eventos de estado**, sin `id`, no se reenvían.

| Evento | Datos |
|---|---|
| `estado` | `{ clientes, votacion, totales, historial, epoca, pagina }`, al conectar y tras `/admin/reset`. `epoca` identifica el proceso del servidor: si cambia, el servidor se ha reiniciado y sus ids vuelven a empezar |
| `stats` | `{ t, reacciones, clientes }`, solo mientras hay actividad: reacciones, un cambio en el número de asistentes o el segundo final a cero. En reposo calla y el cliente alarga la gráfica con su reloj |

`EventSource` envía `Last-Event-ID` al reconectar solo, pero un `EventSource` nuevo (el cliente reabre tras un 502 o 503) no lo envía: por eso `/events` acepta también `?lastEventId=<n>` y la cabecera tiene prioridad.

Cada conexión recibe primero `retry: 3000`, luego el replay pendiente y por último `estado`.

El `lastEventId` de `EventSource` persiste entre eventos: en los de estado repite el último id recibido. El cliente solo lo toma de los eventos de registro.

## Endpoints

Públicos: `GET /events?c=<id>`, `POST /reaccion`, `POST /voto`, `POST /generar`, `GET /api/health`. Los `POST` llevan `X-Cliente: <id>`, un identificador anónimo de 8 a 32 caracteres `[a-z0-9]` que genera el navegador.

Administración, con `Authorization: Bearer <ADMIN_TOKEN>`: `POST /admin/mensaje`, `/admin/votacion`, `/admin/votacion/cerrar`, `/admin/corte`, `/admin/pagina`, `/admin/reset`.

## Páginas

La demo son seis páginas, una por momento, y todos los asistentes ven la misma. Las cambia el presentador: `scripts/demo.sh pagina actividad`, `siguiente` o `anterior`. Quien llega tarde o vuelve tras un corte aterriza en la página actual (viaja en el `estado`). El visor de eventos del pie solo enseña los eventos de cada página (`stats` solo en `actividad`).

## Límites

Los identificadores de cliente los elige quien llama, así que los límites por cliente no bastan. Además hay límites por IP: 200 reacciones por segundo, 30 votos por segundo y 3 textos en streaming simultáneos.

## Variables de entorno

| Variable | Por defecto | Uso |
|---|---|---|
| `ADMIN_TOKEN` | (obligatoria) | Token de los endpoints de administración |
| `PORT` | `8080` | Puerto |
| `PUBLIC_ORIGIN` | | Si está, los `POST` con otro `Origin` dan 403 |
| `MAX_CONEXIONES` | `500` | Conexiones SSE simultáneas |
| `MAX_POR_IP` | `300` | Conexiones SSE por IP (alto a propósito: una oficina entera puede salir por una sola IP) |
| `TRUST_PROXY` | `false` | Con `true`, la IP es la última entrada de `X-Forwarded-For` |
| `STATIC_DIR` | | Carpeta del cliente compilado (la imagen usa `/app/web`) |

## Desarrollo

```bash
npm install
ADMIN_TOKEN=dev npm run dev -w server     # servidor en :8080
npm run dev -w client                     # Vite en :5173/demo/, con proxy al servidor
npm test                                  # servidor y cliente
npm run typecheck
```

## Ensayo

```bash
npm run build && scripts/ensamblar-web.sh
ADMIN_TOKEN=dev STATIC_DIR=$PWD/web node server/dist/server.js
export ADMIN_TOKEN=dev BASE_URL=http://localhost:8080
scripts/demo.sh mensaje "Hola desde el servidor"
scripts/demo.sh votacion "¿Qué usabais?" "Polling" "WebSockets" "Nada"
scripts/demo.sh corte 8000            # cierra las conexiones; mientras tanto, lanza mensajes
scripts/demo.sh reset
scripts/demo.sh pagina actividad      # o siguiente / anterior
```

`npm run ensayo -w server` reproduce la secuencia con el `EventSource` de Node (activa `--experimental-eventsource`): tres clientes, un mensaje, una votación y cinco cortes seguidos con recuperación exacta y sin duplicados.

Ojo en local: sin TLS el navegador usa HTTP/1.1 y limita a seis las conexiones por origen. Abrir muchas pestañas lo hace visible.

## Relación con el guion

| Bloque | Dónde está en la aplicación |
|---|---|
| 4, servidor | `server/src/app.ts` (`eventos`) y `server/src/hub.ts`. El guion muestra una versión reducida |
| 5, cliente | `client/src/store/conexion.ts` y `store.ts`. El guion muestra un hook de React; la aplicación usa un store externo con una sola conexión compartida, que es lo que se menciona al final del bloque |
| 6, replay | `Hub.conectar` (replay y estado en el mismo paso síncrono) y el manejo del estado «cerrado» en `conexion.ts` |
| 8, streaming | `server/src/generar.ts` y `client/src/api.ts` (`generarTexto`) |

## Rutas de la web

| Ruta | Qué es |
|---|---|
| `/` | El deck de la charla |
| `/#demo` | **Modo asistente**: solo la demo, a pantalla completa. Es el enlace del QR |
| `/demo/` | La app de la demo (la página de asistente). El deck la incrusta en la diapositiva siguiente al QR, con `?tema=oscuro` para que vaya a juego |

Quien escribe `sse.covicake.com` sin más ve la primera diapositiva; por eso la diapositiva del QR muestra `sse.covicake.com/#demo`.

## Diapositivas

`slides/` es el deck de la charla: un único `index.html` autocontenido (se abre con doble clic, sin servidor), con el sistema de diseño de acidtango.com (negro `#121212`, amarillo `#ffc419`, grises y semánticos, botones en píldora). El orden sigue [guion.md](docs/guion.md).

```bash
npm run build -w slides      # genera slides/dist/index.html
npm run dev -w slides        # desarrollo con recarga
```

- **Teclado:** `→`, `Espacio` o `Intro` avanzan (primero los pasos de la diapositiva y luego la siguiente), `←` retrocede, `Inicio` y `Fin` saltan a los extremos, `F` pone pantalla completa. La URL guarda la posición (`#12.2` es la diapositiva 12, paso 2), así que recargar no pierde el sitio.
- **Animaciones:** cada una se ejecuta una sola vez y se queda en su estado final; ninguna se repite en bucle. Las de los ejemplos arrancan cuando su tarjeta se hace visible, y volver a entrar en la diapositiva las reinicia. Un test recorre todas las diapositivas y exige que no quede ningún temporizador vivo.
- **Pantalla:** el lienzo es de 1920×1080 y se escala a la ventana, así que se ve igual en cualquier tamaño o al compartir pantalla.
- **Servidas por la imagen en la raíz**, `https://sse.covicake.com/` (copia de respaldo si no tienes el archivo a mano). Si abres el archivo como `file://`, la diapositiva de la demo se conecta al servidor público.
- **Tipografía:** Gotham es una fuente con licencia y no está en el repositorio. Si la tienes instalada en el equipo se usa sola; si no, cae a Montserrat (se descarga de Google Fonts) y por último a la del sistema.
- **QR** de la diapositiva de la demo: se generó una vez con la librería `qrcode` para `https://sse.covicake.com` (`slides/src/diapositivas/qr.ts`). Si cambia el dominio hay que regenerarlo.
- **Estructura:** cada diapositiva es un módulo en `slides/src/diapositivas/` con su HTML, el número de `pasos` y, si anima algo, la función `entrar` que devuelve su limpieza. La navegación (`nav.ts`) y los helpers de animación (`animacion.ts`) tienen tests.

## Imagen

El `Dockerfile` es una compilación en dos etapas sobre `distroless/nodejs22`; la imagen escucha en el 8080 y lleva el deck y la demo. Cómo construirla y arrancarla: [docs/docker-local.md](docs/docker-local.md). El CI (`.github/workflows/ci.yml`) pasa los tests y comprueba que la imagen construye.

## Despliegue

La charla original se sirve en `https://sse.covicake.com`: una réplica, sin volumen, detrás de HTTPS, con `ADMIN_TOKEN` en el gestor de secretos. Para otro entorno basta la imagen y las variables de entorno de arriba. Si hay un proxy delante, hay que desactivar el buffering y la compresión de `/events` y poner `TRUST_PROXY=true`.
