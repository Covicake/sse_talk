# Demo de la charla de SSE: diseño

**Estado:** borrador 1, pendiente de aprobación. No se ha construido nada.
**Relacionado:** [guion.md](guion.md), con el texto de la charla y los fragmentos de código de los bloques 4, 5 y 6, que la demo debe reutilizar.

## Intención

Después de unos 40 minutos de charla, los asistentes (compañeros de empresa, nivel técnico alto, backend y frontend, casi ninguno conoce SSE) abren un enlace y participan. La demo existe para que vean con sus propios ojos lo que se ha explicado: cada asistente es una petición HTTP abierta, una petición normal dispara un evento a todos, el camino de vuelta es un POST, y el navegador reconecta solo y recupera lo perdido.

La charla es online. Los asistentes siguen en la videollamada y abren la página en otra pestaña, así que la página tiene que ser clara de un vistazo.

## Objetivos, no objetivos y anti-objetivos

**Objetivos**
- Que cada momento de la demo corresponda a una idea concreta de la charla.
- Que cada asistente vea su acción reflejada en la pantalla en menos de un segundo.
- Que el corte y la recuperación funcionen de forma fiable y se vean en el visor.

**No objetivos**
- Cuentas, autenticación de usuarios, persistencia. Todo vive en memoria.
- Un LLM real. El texto en streaming es simulado.
- Escalar horizontalmente. Una sola réplica.

**Anti-objetivos**
- Que la aplicación sea más espectacular que la charla. El tono es sobrio: se enseña un mecanismo, no se busca el efecto.
- Que un asistente pueda romper la demo (abuso, spam, cargas grandes) o ver datos de otro.

## Secuencia (unos 14 minutos, más 2 opcionales)

| # | Momento | Tú haces | Ellos ven | Enseña (bloque) |
|---|---|---|---|---|
| 1 | Entrada (2 min) | Das el enlace por el chat y un QR para móviles. Les pides abrir DevTools → Network → EventStream en Chrome | Su página pasa a «conectado», con contador de asistentes, la gráfica y el visor | Cada asistente es una petición abierta (3) |
| 2 | Difusión (2 min) | `curl -X POST /admin/mensaje` desde la terminal | El mensaje aparece en todas las pantallas a la vez | Una petición normal dispara el evento a todos (3, 4) |
| 3 | Actividad (3 min) | Les pides pulsar los botones de reacción tantas veces como quieran | La gráfica se mueve en vivo con las acciones de todos | Agregar por segundo en lugar de emitir por acción (5) |
| 4 | Votación (3 min) | `curl -X POST /admin/votacion` con una pregunta («¿qué usabais para tiempo real?») | Votan con un POST y las barras se mueven en todas las pantallas | El camino de vuelta es HTTP normal, el de ida es SSE (7) |
| 5 | Corte y recuperación (4 min) | `curl -X POST /admin/corte` con un `retry` largo. Mientras están desconectados, lanzas tres mensajes | «Reconectando…» y, al volver, los tres mensajes llegan de golpe | `Last-Event-ID`, replay y estado completo (6) |
| 6 | Texto en streaming (2 min, opcional) | Nada | Pulsan «generar» y su texto llega token a token; «parar» lo cancela | Cierra la pregunta de la apertura y la cancelación (8) |

Si falta tiempo, el momento 6 es lo primero que se quita. La variante del momento 5 con un 503, donde los clientes se quedan en «cerrado» y el hook reintenta con backoff, es opcional si hay margen.

## Qué ve el asistente

**Cambio de diseño (2026-11-04, aprobado por Fernando):** la demo ya no es una sola página con todo junto. Son **seis páginas**, una por momento, y las cambia el presentador con el mismo `curl` que dispara lo demás. Todos los asistentes ven siempre la misma página, y quien llega tarde o vuelve tras un corte aterriza en la página actual.

| Página | Contenido |
|---|---|
| `entrada` | Un contador grande y un punto por cada asistente conectado, que aparece y desaparece en vivo |
| `difusion` | El último mensaje del presentador a pantalla grande |
| `actividad` | Los botones de reacción y una gráfica en vivo: curvas suavizadas, áreas apiladas con degradado, cuadrícula, eje de tiempo y el valor actual de cada reacción |
| `votacion` | La pregunta y las barras de resultados, grandes |
| `corte` | Un indicador enorme del estado de la conexión (conectado, reconectando, desconectado) y, en el visor, la línea de tiempo del corte |
| `texto` | El streaming de texto con «generar» y «parar» |

Además, en todas las páginas: una cabecera con el estado de la conexión, el número de asistentes y la página actual (`3 / 6 actividad`), y el **visor de eventos** al pie, que enseña solo lo relevante de cada página. `stats` aparece únicamente en `actividad`; el resto de las veces es ruido. Los cambios de página y los avisos del sistema («conexión perdida», «reconectado, último id N») salen en todas.

Una sola página, en castellano, con tema claro y oscuro y usable en móvil. Los eventos usan identificadores anónimos.

**Cambiar de página:** `demo.sh pagina actividad`, o `demo.sh siguiente` y `demo.sh anterior`.

## Contrato de eventos

Hay dos clases de eventos, y la diferencia es el contenido de la demo del momento 5.

**Eventos de registro**, con `id` y reenviables con `Last-Event-ID`. Están diseñados para que repetirlos no rompa nada: el último gana o se deduplica por `id`.
- `mensaje` `{ texto }`: difusión del presentador. El cliente deduplica por `id`.
- `votacion` `{ pregunta, opciones, abierta }`: apertura y cierre de una votación.
- `votos` `{ totales }`: lleva los totales completos, no el voto individual, para que reenviarlo dos veces no cuente doble.
- `pagina` `{ pagina }`: la página que deben mostrar todos. El último gana, así que repetirlo no rompe nada.

**Eventos de estado**, sin `id` y que no se reenvían:
- `estado` `{ clientes, votacion, totales, historial, epoca, pagina }`: se envía al conectar, con el estado actual completo.
- `stats` `{ t, reacciones: Record<tipo, number>, clientes }`: uno por segundo, agregado.
- `reconexion` `{ n }`: opcional, agregado, para que el visor muestre que hay reconexiones.

El servidor manda `retry: 3000` en cada conexión para normalizar el valor tras un corte con `retry` largo. El buffer de replay guarda los últimos 500 eventos de registro.

## Endpoints

Públicos:
- `GET /events`: el flujo SSE.
- `POST /reaccion` `{ tipo }`: límite por cliente (por ejemplo 20 por segundo) y tipos permitidos.
- `POST /voto` `{ opcion }`: un voto por cliente y votación.
- `POST /generar`: momento 6. Responde con un flujo de tokens simulado que se cancela al cerrar la conexión.

Administración, con `Authorization: Bearer <ADMIN_TOKEN>`:
- `POST /admin/mensaje` `{ texto }`
- `POST /admin/votacion` `{ pregunta, opciones }` y `POST /admin/votacion/cerrar`
- `POST /admin/corte` `{ retryMs, modo: "cerrar" | "503", duracionMs }`: con `retry: <retryMs>` y cierra todas las conexiones sin reiniciar el proceso, de modo que el buffer se conserva. En modo `503`, las nuevas conexiones reciben un 503 durante `duracionMs`.
- `POST /admin/pagina` `{ pagina }` o `{ accion: "siguiente" | "anterior" }`: cambia la página de todos.
- `POST /admin/reset`: vuelve al estado inicial entre ensayos.

Hay un script con un alias por acción para no escribir `curl` a mano en directo.

## Límites y seguridad

La URL es pública, así que:
- Tope de conexiones simultáneas y por IP, tamaño máximo de cuerpo pequeño, validación de tipos y opciones.
- Los endpoints de administración requieren token. El resto no guarda nada personal.
- Sin CORS abierto. Se comprueba `Origin`.

## Rutas (2026-11-04, decidido con Fernando)

La raíz `sse.covicake.com` es el deck de la charla y la demo es **la diapositiva siguiente a la del QR**. El QR apunta a `sse.covicake.com/#demo`, que enseña solo la demo a pantalla completa (modo asistente); quien escribe la URL sin más ve la primera diapositiva. La app de la demo vive en `/demo/` y el deck la incrusta con `?tema=oscuro`. El presentador la sigue controlando con `demo.sh`.

## Decisiones mías (no acordadas)

- **Stack:** Node con TypeScript para el servidor, con `node:http` y sin framework, y React con TypeScript para el cliente. El servidor es el mismo que se enseña en la charla, ampliado.
- **Despliegue:** público en `sse.covicake.com`, sin autenticación de usuario, una sola réplica y sin volumen. El secreto `ADMIN_TOKEN` va en el gestor de secretos.
- **Gráfica:** una librería ligera de series temporales. La elección se deja al plan, con la condición de que aguante una actualización por segundo y se vea bien en ambos temas.
- **Corte:** se hace cerrando las respuestas SSE, no matando el proceso. Si matáramos el proceso, el buffer en memoria se perdería y los clientes no recuperarían nada. Eso es una limitación honesta que puedes mencionar.
- **Reacciones:** cuatro o cinco emojis.

## Riesgos y plan B

- **Alguien no conecta:** compartes tu propia sesión en dos navegadores.
- **El corte falla:** se ensaya varias veces antes. Si falla en directo, también es contenido.
- **Más gente de la esperada:** Node lo aguanta, y los votos y las reacciones tienen límites.
- **Proxy o ingress que acumule la respuesta:** hay que verificar que el ingress no hace buffering ni comprime el flujo, y que los latidos de 15 a 30 segundos bastan para el timeout de inactividad.
- **Pérdida de conexión de tu lado:** conviene un ensayo con la red real que vayas a usar.

## Lista de ensayo

- Tres navegadores a la vez: conexión, reacciones, votación y corte.
- El corte con `retry` largo y tres mensajes en medio, cinco veces seguidas.
- La variante del 503.
- La página en móvil y con el tema oscuro.
- Cronometrar el conjunto.
- Probar el enlace desde fuera de la red local.

## Pendiente

- **Formato de las diapositivas.** Las animaciones de la charla (campana, gráfica, barra de progreso, etc.) y esta aplicación podrían compartir componentes, pero no se ha decidido cómo se construyen las diapositivas.
- **Momento 6:** decidir si entra o no, tras cronometrar el ensayo.
- **Una vez terminada la charla:** decidir si la aplicación se desmonta.
