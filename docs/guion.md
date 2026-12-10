# Guion: Server-Sent Events

**Estado:** borrador 2 (2026-11-05), sincronizado con las 22 diapositivas del deck final (`slides/`). Las notas de [Pantalla] describen lo que hay en cada diapositiva y en qué paso (cada `→` dentro de una diapositiva revela el siguiente paso).
**Duración de la parte hablada:** hueco de unos 40 minutos. La demo se planifica aparte y las preguntas van al final. Ver «Duración» en las notas del final.
**Tono:** conversacional, castellano de España, sin épica.
**Stack de los ejemplos de código:** TypeScript en el servidor (Node) y en el cliente, enfocado a React.
**Convenciones:** el texto hablado va en prosa y en primera persona. Lo que va entre [corchetes] son notas de escena. «Idea que debe quedar» es lo que el público debería poder repetir al salir de ese bloque.

**Mapa de diapositivas.**

| # | Diapositiva | Bloque | Pasos |
|---|---|---|---|
| 1 | Portada | 0 | animación de entrada |
| 2 | Pregunta (chat) | 0 | 1 |
| 3 | ¿Cómo funciona HTTP? | 1 | animación |
| 4 | Ejemplos (6 tarjetas) | 1 | 6 |
| 5 | Tres preguntas para comparar | 1 | 3 |
| 6 | Polling | 2 | 3 (varas) |
| 7 | Long polling | 2 | 3 (varas) |
| 8 | WebSockets | 2 | 3 (varas) |
| 9 | WebSockets: el coste que no se ve | 2 | 5 |
| 10 | Una respuesta que no termina | 3 | 3 (varas) |
| 11 | El protocolo | 4 | 5 |
| 12 | Todo el servidor | 4 | 3 |
| 13 | El cliente: EventSource | 5 | 1 |
| 14 | En React: cuatro cosas | 5 | 4 |
| 15 | Reconexión: Last-Event-ID | 6 | 3 |
| 16 | Medimos con la misma vara | 7 | 3 |
| 17 | ¿El cliente envía tanto como recibe? | 7 | 2 |
| 18 | Así llega el texto de un LLM | 8 | 1 |
| 19 | Antes de producción | 9 | 2 |
| 20 | QR: «Ahora vosotros» | 10 | 0 |
| 21 | Demo en directo (iframe) | demo | 0 |
| 22 | Tres ideas + «¿Preguntas?» | 11 | 4 |

**Hilo de la charla.** Se abre una pregunta en el bloque 0 (¿cómo llega a la pantalla el texto de un asistente de IA palabra a palabra?) y se responde en el bloque 8. En medio se construye la respuesta: SSE es HTTP, el formato es mínimo, la reconexión la resuelve el protocolo, el replay lo resuelve tu servidor, y se elige por lo que no necesitas.

---

## Bloque 0. Apertura (3 min)

**Idea que debe quedar:** hay un patrón cotidiano (la respuesta que llega en trozos) con una tecnología concreta debajo, y hoy vamos a verla por dentro.

[Diapositiva 1, portada: «Cuando el servidor tiene algo que decir»; debajo se escribe sola una vez «Una petición HTTP que no termina.». Diapositiva 2: una burbuja de chat con la pregunta «Explícame qué son los Server-Sent Events»; la respuesta se escribe palabra a palabra, con cursor, y al terminar desaparece el cursor. Con `→` aparece «¿Cómo llega esto a tu pantalla?». Esa es la pregunta que se deja abierta.]

Buenas a todos. Quiero empezar por algo que todos habéis visto cientos de veces. Cuando le hacéis una pregunta a un asistente de IA, la respuesta no aparece de golpe: va saliendo palabra a palabra. Probablemente os habéis acostumbrado y ya ni lo notáis. Pero si lo pensáis desde el backend, es raro. Eso es la respuesta a una petición HTTP, y esa respuesta no llega entera: llega en trozos mientras el servidor todavía la está generando. Dejo la pregunta ahí, de cómo se hace eso, y volveremos a ella.

Hoy vamos a hablar de Server-Sent Events, SSE. Es un estándar que lleva más de quince años en los navegadores y que, a mi juicio, se conoce bastante poco. Tiene sentido que sea así: en cuanto alguien necesita «tiempo real», lo primero que se le ocurre son WebSockets, y ahí se acaba la conversación. Sé que casi nadie de los que estáis aquí lo ha usado, y me parece perfecto, porque la idea es partir de cero.

Me gustaría que os llevaseis tres cosas. La primera, qué es realmente SSE a nivel de bytes, porque es tan sencillo que merece la pena verlo entero. La segunda, qué os da el protocolo gratis y qué os toca hacer a vosotros. La tercera, un criterio para decidir cuándo elegirlo y cuándo no. Como somos gente de backend y de frontend, iré señalando qué le pide SSE a cada lado. Y al final haremos una demo en la que participaréis.

---

## Bloque 1. El problema: quién habla primero (4 min)

**Idea que debe quedar:** HTTP es «tú preguntas, yo respondo»; hay casos donde el dato nace en el servidor y el cliente no sabe cuándo.

[Diapositiva 3, «¿Cómo funciona HTTP?»: solo la animación. Un cliente a la izquierda y un servidor a la derecha. Sale un `GET /datos`, vuelve un `200 OK` y la conexión se apaga. Luego el servidor intenta mandar un «¡dato nuevo!» y se queda sin canal (✕).]

Empecemos por lo más básico, algo que todos sabéis: cómo funciona HTTP. Mirad la animación. A la izquierda, el cliente; a la derecha, el servidor. El cliente abre una petición, un GET, y el servidor la recibe. [Sale el GET.] El servidor responde con un 200 y los datos. [Vuelve el 200.] Y ahí termina todo: la respuesta se acaba y la conexión se cierra. No queda nada abierto entre los dos.

Ahora imaginad que el servidor tiene algo nuevo que contar. [Sale el «¡dato nuevo!» y aparece la ✕.] No puede. No hay ningún canal por el que dirigirse al cliente, porque en HTTP siempre habla primero el cliente: tú preguntas, yo respondo. Y quiero que quede claro que esto no es un defecto. Para una API REST es justo lo que queremos: es simple, no guarda estado, escala bien y se puede cachear. El problema no es HTTP. El problema aparece solo en un tipo concreto de casos.

[Diapositiva 4. Cada `→` revela una tarjeta y arranca su animación; cada animación se ejecuta una sola vez.]

Son los casos donde el dato nace en el servidor y el cliente no tiene forma de saber cuándo va a llegar. Os pongo unos cuantos.

Una notificación. [`→`: la campana.] Aparece un 1 en la campana y vosotros no habéis hecho nada.

Un panel de métricas. [`→`: la gráfica.] La gráfica se mueve sola, sin que nadie recargue la página.

Un export largo. [`→`: la barra.] Va por el cuarenta por ciento, luego por el sesenta, y vosotros solo esperáis.

El pago de un tercero. [`→`: «Pendiente» pasa a «Pagado».] Pasa de «pendiente» a «pagado» cuando el banco lo confirma, y eso no depende de vosotros.

Una consola de logs. [`→`: las líneas.] Las líneas van apareciendo a medida que el servidor las escribe.

Y una respuesta de IA. [`→`: el texto que se escribe.] La misma del principio, que se va generando palabra a palabra.

En todos el patrón es idéntico: el dato nace en el servidor y el cliente no sabe cuándo. Entonces la pregunta es cómo hacemos para que se entere. Y para poder comparar las soluciones necesitamos una vara de medir.

[Diapositiva 5, «Tres preguntas para comparar». Un `→` por columna.]

Yo uso tres preguntas. La primera, la latencia: [`→`] ¿cuánto tarda el cliente en enterarse? La segunda, la carga: [`→`] ¿cuántos recursos gastamos en mantenerlo informado? Y la tercera, la complejidad: [`→`] ¿cuánto código tenemos que escribir y mantener nosotros?

Con esas tres preguntas vamos a repasar ahora las tres soluciones que casi seguro conocéis. No es para enseñaros nada nuevo, sino para tener con qué comparar cuando lleguemos a SSE.

---

## Bloque 2. Las alternativas (6 min)

**Idea que debe quedar:** cada técnica resuelve el problema pagando un precio distinto; SSE se sitúa en un hueco concreto entre ellas.

**Polling.** [Diapositiva 6: un cliente que pregunta «¿ya?» seis veces; cinco respuestas vuelven «nada» y solo la última trae «¡datos!». Dos contadores: «peticiones» y «respuestas vacías». Al terminar se queda quieta con el recuento. Cada `→` añade una tarjeta con una vara, en este orden: latencia, carga, complejidad, cada una con su valor y un color (verde bien, ámbar regular, rojo mal). Con la tarjeta de carga la escena pasa a seis clientes: cada uno deja una petición colgada (seis conexiones abiertas, servidor en ámbar, ocupado pero no saturado); tres reciben datos y vuelven a pedir. Pie: «cada cliente es una conexión colgada en el servidor». Con la tarjeta de carga la escena pasa a seis clientes contra un servidor: cada uno pregunta cada segundo, las peticiones se acumulan y el servidor se pone rojo («saturado», 48 peticiones). Pie: «con mil clientes cada dos segundos, son 500 peticiones por segundo… casi todas vacías».] La más directa: el cliente pregunta cada cierto intervalo si hay algo nuevo. Es trivial, no tiene estado y funciona en cualquier sitio. Su problema es el dilema del intervalo. Si es corto, gastas peticiones, y casi todas vuelven vacías. Haced la cuenta: mil clientes preguntando cada dos segundos son quinientas peticiones por segundo, y cada una con sus cabeceras, sus cookies y su autenticación, para decir «no hay nada». Con un ETag esa respuesta vacía puede ser un 304 muy barato, pero la petición se sigue haciendo. Si el intervalo es largo, la latencia sube. Y que quede claro que si lo que necesitáis es refrescar un dato cada treinta segundos, el polling es una solución perfectamente buena. No hay que complicarse. [→] Con las tres varas: la latencia es alta, porque tardas hasta un intervalo entero en enterarte. [→, la escena pasa a seis clientes] La carga también: mirad cómo se acumulan las peticiones hasta saturar al servidor. Con mil clientes cada dos segundos son quinientas por segundo, casi todas vacías. [→] Y la complejidad es la mínima: un `setInterval` y un `fetch`.

**Long polling.** [Diapositiva 7: la petición queda colgada con un «esperando… 3,6 s», el servidor responde «¡datos!» y el cliente abre otra al instante. Contador de «peticiones abiertas». Dos vueltas y se detiene. Cada `→` añade una tarjeta con una vara, en este orden: latencia, carga, complejidad, cada una con su valor y un color (verde bien, ámbar regular, rojo mal).] El cliente hace la petición, pero el servidor no responde hasta que hay algo que decir o hasta que se agota un timeout. Cuando responde, el cliente abre otra. La latencia baja mucho y la carga también, porque ya no hay respuestas vacías constantes. El coste está en los detalles. Entre que llega una respuesta y se abre la siguiente petición hay una ventana en la que se pueden perder eventos, así que necesitas un cursor. Todo el código de reconexión y de reintentos lo escribes tú, y ahí está su complejidad. Y cada cliente tiene una petición colgada, que no es barata. Os pido que os quedéis con esto: el long polling es, en esencia, el ancestro de SSE. Es la misma idea, una petición que espera, pero sin ningún estándar encima. [→] Con las varas: la latencia es baja, llega en cuanto hay dato; solo falla en el hueco entre una petición y la siguiente. [→, seis clientes] La carga es media: no hay respuestas vacías, pero cada cliente es una conexión colgada en el servidor, y con mil clientes son mil conexiones. [→] Y la complejidad también es media: timeouts, reconexión y no perder lo que pasa entre dos peticiones.

**WebSockets.** [Diapositiva 8: una tubería abierta con la etiqueta `Upgrade: websocket` y mensajes de una sala de chat en los dos sentidos («hola», «Ana: hola», «Ana escribe…», «Luis se une»…), no siempre alternados: el servidor también habla por su cuenta; contador de mensajes (ocho y se queda abierta). Cada `→` añade una tarjeta con una vara, en este orden: latencia, carga, complejidad, cada una con su valor y un color (verde bien, ámbar regular, rojo mal).] Aquí cambiamos de enfoque. Se empieza con un handshake HTTP con `Upgrade`, y a partir de ahí la conexión deja de ser HTTP y pasa a hablar un protocolo propio, con sus frames. Es bidireccional, admite texto y binario y tiene muy poco overhead por mensaje. Es la herramienta correcta cuando los dos lados hablan con frecuencia: juegos, edición colaborativa, chats con mucha interacción. El precio es que sales de HTTP. Los balanceadores y proxies tienen que soportarlo, la autenticación se resuelve en el handshake, y sobre todo no hay reconexión ni forma estándar de recuperar lo perdido. Cada equipo escribe su propio backoff, sus heartbeats y su lógica de resuscripción al volver. Esa es su complejidad. En muchos casos de «el servidor empuja al cliente» estamos pagando una capacidad, la bidireccional, que no usamos. [→] Con las varas: la latencia es baja, el mensaje sale al instante en los dos sentidos. [→] La carga también es baja, una conexión por cliente y muy poco overhead por mensaje. [→] Y la complejidad es alta: protocolo propio, reconexión a mano e infraestructura que lo permita, que es justo lo que vamos a ver ahora.

Y de ese coste quiero detenerme en la parte que no se ve en el código: la infraestructura. Un WebSocket no es una petición HTTP más, y se nota en cuatro sitios. [Diapositiva 9, «el coste que no se ve»: una cadena Cliente → Balanceador → Proxy → WAF → Servidor. El `Upgrade` la cruza una vez; después los mensajes pasan y los nodos intermedios quedan «ciegos». Cada `→` revela una tarjeta: 1 Upgrade en cada salto, 2 timeout de inactividad, 3 se pierde la vista HTTP, 4 un TCP por socket, y un quinto paso con la precisión sobre SSE al pie.]

Primero, cada capa del camino tiene que saber pasar el `Upgrade`. Un proxy inverso mal configurado no lo reenvía, y el síntoma típico es una conexión que funciona en local y falla en producción. Muchos componentes lo soportan, pero hay que comprobarlo y configurarlo en cada salto. Segundo, el timeout de inactividad: balanceadores y proxies cortan lo que lleva callado un minuto, y por eso necesitáis ping y pong.

Tercero, y es lo que más se subestima: después del handshake, todo lo que habéis construido alrededor de HTTP deja de ver el tráfico. Los logs de acceso registran una sola línea, la del handshake. Las métricas por petición, el rate limiting, los códigos de estado, la autenticación en cada llamada, el tracing: nada de eso existe por mensaje, y si lo queréis lo implementáis dentro de la aplicación. La autenticación se comprueba al abrir, así que si el token caduca a los diez minutos, la conexión sigue viva. Y hay un detalle de seguridad: el navegador no aplica CORS al handshake, de modo que el servidor tiene que validar la cabecera `Origin` por su cuenta.

Cuarto, el modelo de conexiones. Normalmente cada WebSocket es su propia conexión TCP, que vive mientras el usuario esté ahí. Eso condiciona cómo escaláis y cómo desplegáis: un despliegue corta todas las conexiones de esa instancia a la vez, y todos los clientes intentan reconectar en el mismo momento.

Os debo una precisión, porque más adelante vais a notarla. [Quinto paso de la diapositiva 9: «Las conexiones largas también las tiene SSE. Lo que evita es el resto: sigue siendo HTTP».] Las conexiones largas no son exclusivas de WebSockets. SSE también tiene una conexión abierta por cliente, necesita latidos, y un despliegue también las corta. Lo que SSE evita es el resto: sigue siendo HTTP, así que pasa por la misma infraestructura, los mismos logs, los mismos proxies y la misma autenticación que cualquier otro endpoint. El camino de vuelta, que es un POST, pasa por todo el pipeline de siempre. Y sobre HTTP/2, muchas suscripciones comparten una única conexión TCP.

Eso nos deja con una pregunta: si lo único que necesito es que el servidor empuje datos al cliente, ¿existe algo más simple que WebSockets, que no sea un apaño como el long polling?

---

## Bloque 3. La idea de SSE (2 min)

**Idea que debe quedar:** SSE es una petición GET normal que el servidor no termina.

[Diapositiva 10: título «Una respuesta que no termina». Cliente (`EventSource`) a la izquierda y servidor (`text/event-stream`) a la derecha. Sale un `GET /events` y la respuesta no se cierra: el servidor va soltando `data: 1`, `event: pedido`, `data: 2`, `id: 43`, `data: 3` y un `: ping`, y luego queda abierta en silencio. Cada `→` añade una tarjeta con una vara, en este orden: latencia, carga, complejidad, cada una con su valor y un color (verde bien, ámbar regular, rojo mal). Pie: «una petición · una respuesta abierta · el servidor habla cuando quiere».]

Volved a la animación de antes. Allí la respuesta terminaba y el servidor se quedaba sin canal. La idea de SSE cabe en una frase: es la misma petición HTTP, un GET normal, pero el servidor no la termina. Responde con un 200 y un `Content-Type` especial, y a partir de ahí va escribiendo en el cuerpo cuando tiene algo que contar, mientras el cliente lo va leyendo. No hay `Upgrade`, no hay protocolo nuevo, no hay otro puerto. Es una respuesta que dura mucho tiempo.

Lo que añade el estándar sobre esa idea es lo importante. Define un formato muy sencillo para los mensajes y define cómo debe comportarse el navegador: cómo parsea ese formato, qué hace cuando se corta la conexión y cómo recupera el hilo.

Si lo medimos con la vara de antes: [→] la latencia es baja, la de una conexión que ya está abierta. [→] La carga también, una conexión por cliente sin peticiones repetidas. [→] Y la complejidad es donde más gana: la reconexión y el cursor vienen en el navegador y sigue siendo HTTP. Lo vamos a comprobar en los próximos bloques. [Analogía opcional, solo si te resulta natural: es como suscribirse a una emisión, sintonizas y escuchas, y si se corta la señal el aparato vuelve a sintonizar solo.]

---

## Bloque 4. El protocolo, a nivel de bytes (7 min)

**Idea que debe quedar:** el protocolo es un formato de texto sobre una respuesta HTTP que no termina; son cuatro campos y los comentarios, y el servidor cabe en una pantalla.

Vamos a verlo sin cortinas. Esto es lo que viaja por el cable, y lo vamos a ver con `curl`.

Primero las cabeceras de la respuesta, que no están en ninguna diapositiva y las cuento de palabra (con `curl -i` las veríais): un 200, un `Content-Type: text/event-stream` y un `Cache-Control: no-cache`. El `Content-Type` es lo que le dice al cliente que esto es un flujo de eventos. El `no-cache` es para que nadie por el camino guarde una respuesta que no se acaba nunca. Y lo que más importa es una cabecera que no está: no hay `Content-Length`, porque el servidor no sabe cuánto va a durar. En HTTP/1.1 eso se transmite con `Transfer-Encoding: chunked` y en HTTP/2 con frames de datos, pero a nivel de aplicación no tenéis que pensar en ello: el servidor escribe un trozo y el siguiente cuando lo tiene.

[Diapositiva 11, «El protocolo: texto y cuatro campos». A la izquierda, una terminal. Al entrar se escribe sola, línea a línea, y a la derecha aparece la lista de campos, que se iluminan uno por `→`.]

Y ahora el cuerpo. Mirad la terminal: he lanzado `curl -N` contra el servidor y van llegando líneas. [Esperar a que lleguen las líneas.] Es texto, UTF-8, línea a línea. Un evento termina con una línea en blanco, y eso es lo único estructural que hay. Dentro de cada evento puede haber cuatro campos y un comentario, y aquí los tenéis todos.

```
retry: 3000

event: mensaje
id: 42
data: {"texto":"hola"}

: ping
```

[`→` 1: se ilumina `data`.] `data` es el contenido. Aquí es un JSON en una sola línea, que es lo que hace casi todo el mundo. Si hubiera varias líneas `data` dentro del mismo evento, el cliente las une con saltos de línea, pero en la práctica un JSON en una línea y a otra cosa.

[`→` 2: se ilumina `event`.] `event` es el nombre del evento. Aquí he puesto `mensaje`. Si no lo ponéis, el tipo por defecto es `message`, y esto parece un detalle pero luego decide cómo se escucha en el cliente, lo vemos en el bloque del cliente.

[`→` 3: se ilumina `id`.] `id` es el identificador del evento, el cursor para recuperar lo perdido. Parece opcional, y lo es, pero es la pieza que hace posible la recuperación tras una caída, y lo veremos dentro de un rato.

[`→` 4: se ilumina `retry`.] `retry` le dice al navegador cuántos milisegundos esperar antes de reconectar. Aquí, tres segundos. Fijaos en que va en su propio bloque, sin datos.

[`→` 5: se ilumina `: ping`.] Y las líneas que empiezan por dos puntos son comentarios, que el cliente ignora. Parecen inútiles, pero se usan como latido: uno cada quince o treinta segundos para que ningún balanceador decida que la conexión está inactiva y la corte.

Eso es todo: cuatro campos y un comentario. Como solo es texto, podéis probarlo vosotros con `curl -N` y ver los eventos llegar. La limitación evidente es que es texto UTF-8: si necesitáis binario, tendréis que pasarlo por base64, y entonces probablemente no sea vuestra tecnología.

Y ahora el servidor. [Diapositiva 12, «Esto es todo el servidor»: el código con resaltado de sintaxis. Cada `→` marca un grupo: 1 las cabeceras, 2 la lista de suscriptores, 3 escribir en todos; en este tercer paso aparece al lado `formatearEvento`.]

```ts
const clientes = new Set<ServerResponse>();

createServer((req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
  });
  clientes.add(res);
  res.on('close', () => clientes.delete(res));
}).listen(3000);

function emitir(e: Evento) {
  const mensaje = formatearEvento(e);
  for (const res of clientes) res.write(mensaje);
}
```

Son unas quince líneas y sin librerías: Node y su módulo `http`. Hay tres partes. Las cabeceras, que ya hemos visto. Un conjunto con las respuestas que siguen abiertas, que es literalmente la lista de suscriptores, y que se limpia cuando el cliente se va. Y una función que escribe en todas ellas. El resto es lo que queráis que dispare un evento: un job que avanza, un webhook, un temporizador.

El formato del evento va aparte, en una función que se lee sola: son las líneas de texto que ya hemos visto, unidas con saltos de línea y con una línea en blanco al final.

```ts
function formatearEvento(e: Evento) {
  return [
    `id: ${e.id}`,
    `event: ${e.evento}`,
    `data: ${JSON.stringify(e.data)}`,
    '',
    '',
  ].join('\n');
}
```

---

## Bloque 5. El cliente en React (5 min)

**Idea que debe quedar:** el navegador trae un cliente nativo de pocas líneas; en React, el trabajo está en el ciclo de vida de la conexión y en mostrar su estado.

[Diapositiva 13, «El cliente: EventSource»: a la izquierda el código nativo; con `→` aparece a la derecha el mismo cliente «En React» como hook. Ojo: en pantalla ambos van abreviados (sin `onmessage`, sin `onerror` y sin tipos); el código completo de abajo es el de referencia y lo que falta se dice de palabra. Diapositiva 14, «En React: cuatro cosas»: cuatro tarjetas con su código, una por `→`, en el mismo orden en que las explico: limpieza, estado de conexión, una sola conexión y frecuencia.]

Primero la API nativa, tal cual, sin React.

```ts
const es = new EventSource('/events');

es.onmessage = (e) => console.log(e.data);

es.addEventListener('progreso', (e) => {
  const { pct } = JSON.parse((e as MessageEvent).data);
  actualizarBarra(pct);
});

es.close(); // cuando ya no hace falta
```

Hay tres detalles que os van a ahorrar tiempo. Uno: `onmessage` solo recibe los eventos sin nombre, los de tipo `message`; los que llevan `event:` se escuchan con `addEventListener` y su nombre. Dos: `e.data` siempre es una cadena, y el `JSON.parse` lo hacéis vosotros, así que tipad lo que parseáis y, si el servidor no es vuestro, validadlo. Si el servidor también está en TypeScript y compartís un paquete, el tipo de cada evento vive en un único archivo que importan los dos lados. Tres: el evento trae `lastEventId`, el último `id` recibido.

Y ahora en React, que es donde casi todos vais a usarlo. [Pantalla: el hook.]

```tsx
type Estado = 'conectando' | 'abierto' | 'cerrado';

export function useEventSource<T>(url: string, evento: string) {
  const [data, setData] = useState<T | null>(null);
  const [estado, setEstado] = useState<Estado>('conectando');

  useEffect(() => {
    const es = new EventSource(url);

    es.onopen = () => setEstado('abierto');
    es.onerror = () =>
      setEstado(es.readyState === EventSource.CLOSED ? 'cerrado' : 'conectando');
    es.addEventListener(evento, (e) =>
      setData(JSON.parse((e as MessageEvent).data) as T),
    );

    return () => es.close();
  }, [url, evento]);

  return { data, estado };
}
```

Un efecto que abre la conexión y devuelve una función de limpieza que la cierra. Es todo el hook, y hay cuatro cosas de frontend que merecen que nos detengamos.

La primera es la limpieza. La conexión se queda abierta hasta que alguien llama a `close()`. Si os falta, cada vez que el componente se monta abrís una conexión nueva sin cerrar la anterior. En desarrollo, además, `StrictMode` monta, desmonta y vuelve a montar el efecto a propósito, así que veréis dos conexiones al principio. Si la limpieza está bien, la primera se cierra sola. Si veis dos abiertas de forma permanente, es que os falta el `close()`.

La segunda es el estado de conexión, que es parte de la experiencia de usuario. El evento `error` se dispara tanto cuando el navegador está reintentando como cuando se ha rendido, y la diferencia la sabéis mirando `readyState`. Pintar un «reconectando…» es una decisión de diseño vuestra, no algo que venga hecho.

La tercera es el número de conexiones. Un hook como este, usado en diez componentes, abre diez conexiones. Para la mayoría de casos conviene una sola conexión compartida para toda la aplicación y que los componentes se suscriban a ella; en React lo habitual es un store externo con `useSyncExternalStore`. Lo retomamos al hablar de límites.

La cuarta es la frecuencia. Si llega un evento por milisegundo y cada uno hace un `setState`, estáis renderizando sin parar. Lo que hacemos en la demo, y sale en la tarjeta: los eventos se acumulan en una cola sin renderizar y un temporizador de 250 milisegundos la vuelca, así que como mucho hay cuatro renders por segundo.

Por último, las cookies de la misma origen viajan solas. Si la petición es cross-origin hace falta CORS y la opción `withCredentials`.

---

## Bloque 6. Reconexión y `Last-Event-ID` (6 min)

**Idea que debe quedar:** el navegador reconecta solo y recuerda dónde se quedó; recuperar lo perdido es responsabilidad del servidor.

[Diapositiva 15: dos carriles, Servidor y Cliente, con los eventos 40, 41 y 42 ya entregados. Paso 1: se corta la señal (⚡) mientras el servidor sigue emitiendo el 43, el 44 y el 45 («La señal se corta; el servidor sigue emitiendo»). Paso 2: aparece `Last-Event-ID: 42` («Al reconectar, el navegador dice dónde se quedó»). Paso 3: llegan de golpe el 43, el 44 y el 45 y el pie dice «El navegador reconecta solo. Recuperar lo perdido lo implementa tu servidor».]

Esta es la parte que más diferencia a SSE de WebSockets, y la que más tiempo quiero dedicarle. Es también la que responde a lo que decíamos de la complejidad.

Si se corta la conexión, por la red, por un reinicio del servidor o por un despliegue, el navegador vuelve a conectar sin que nadie se lo pida, tras esperar el tiempo marcado por `retry`. Si no lo habéis configurado, el valor por defecto es de unos pocos segundos y depende del navegador. Conviene no contar con un backoff exponencial automático: si queréis controlar la cadencia, lo hace el servidor mandando `retry`.

Eso resuelve que la conexión vuelva. Pero entre que se cayó y volvió, el servidor siguió emitiendo, y esos eventos el cliente no los vio. Aquí entra el campo `id`. Si el servidor numera sus eventos, el navegador recuerda el último que recibió y, cuando reconecta, manda una cabecera, `Last-Event-ID`, con ese valor. Es decir: «me quedé en el 42».

Importa ser claros con el reparto. El protocolo solo os da el cursor. Reenviar lo que falta lo implementáis vosotros. Necesitáis identificadores monótonos y un sitio donde guardar los eventos recientes: un buffer en memoria, un stream de Redis o una tabla. Cuánto guardar depende de cuánta caída queráis tolerar. En el servidor que hemos visto, el replay son pocas líneas.

```ts
const historial: { id: number; texto: string }[] = []; // acotado

// dentro del manejador de /events, antes de añadir al cliente
const ultimo = Number(req.headers['last-event-id'] ?? 0);
for (const e of historial) if (e.id > ultimo) res.write(e.texto);
clientes.add(res);
```

Con un detalle que importa: reenviáis lo pendiente y os suscribís en el mismo paso, sin ningún `await` entre medias. Si el historial viene de Redis, hay que cuidar que no se cuele un evento nuevo entre la lectura del historial y la suscripción.

Hay una alternativa muy válida cuando no hace falta el historial: al conectar, el servidor manda el estado completo actual, y se acabó. Para un panel de métricas probablemente sea lo mejor; para un log de actividad, no.

Dos consecuencias de diseño. La primera: al reenviar por `id` entregáis al menos una vez, así que el cliente debe tolerar duplicados, y es sencillo si usa el `id` para deduplicar. La segunda: el cierre. Si el servidor responde con un 200 y la conexión se cae, el navegador reconecta. Pero si responde con cualquier estado que no sea 200, o con un tipo de contenido incorrecto, el navegador da la conexión por fallida y no vuelve a intentarlo: el `readyState` queda en cerrado. Un 204 es la forma explícita de decirle «deja de reconectar». Y esto tiene una consecuencia práctica incómoda: durante un despliegue, si el proxy os devuelve un 502 o un 503, `EventSource` puede quedarse muerto.

En el hook lo gestionáis en `onerror`, como en la tarjeta de estado de la diapositiva 14. Si el estado es cerrado, programáis una nueva conexión vosotros, con vuestro propio backoff y algo de aleatoriedad, para que no reconecten todos los clientes a la vez.

---

## Bloque 7. SSE frente a WebSockets (4 min)

**Idea que debe quedar:** la pregunta que decide es si el cliente necesita enviar con la misma frecuencia con la que recibe.

[Diapositiva 16: una balanza con SSE y WebSockets. Cada `→` pone un peso en los dos platos: latencia, carga y complejidad. Los dos primeros equilibrados; con la complejidad la balanza se inclina del lado de WebSockets.]

Con lo visto hasta aquí podemos comparar con criterio, y lo hacemos con la misma vara del principio. En latencia y carga, para la mayoría de casos, se parecen bastante. Donde más se separan es en la complejidad: SSE trae la reconexión y el cursor hechos, usa la autenticación y la infraestructura de HTTP y pasa por lo mismo que cualquier endpoint. WebSockets pide más del lado del código y más del lado de la infraestructura, como vimos.

Más allá de la vara, hay diferencias de capacidad. La dirección: SSE es solo del servidor al cliente. El formato: SSE es texto, WebSockets admite texto y binario. Y el coste por mensaje: WebSockets tiene muy poco overhead, y para tráfico muy frecuente se nota.

Mi criterio personal es una sola pregunta: ¿el cliente necesita enviar al servidor con la misma frecuencia con la que recibe? Si la respuesta es no, empezaría por SSE. El camino de vuelta no se pierde: para lo poco que el cliente quiera decir, usáis un POST normal, con su estado de respuesta, su autenticación y su validación, como cualquier otro endpoint. Un comando es una petición, y un flujo de eventos es una suscripción.

WebSockets es la elección correcta cuando hay tráfico frecuente en ambos sentidos, binario o una latencia mínima en los dos lados: juegos, edición colaborativa, audio y vídeo. No se trata de que uno sea mejor, sino de no pagar el precio de uno cuando necesitáis lo del otro. [Diapositiva 17: «¿El cliente envía tanto como recibe?». `→` 1: «No» → SSE, con el POST normal para lo poco que diga el cliente. `→` 2: «Sí» → WebSockets, con tráfico frecuente en ambos sentidos, binario o latencia mínima. Esta diapositiva acompaña a los dos últimos párrafos de arriba.]

---

## Bloque 8. Casos reales y el streaming de los LLM (5 min)

**Idea que debe quedar:** el caso que abrió la charla funciona con el mismo formato que acabamos de ver.

[Diapositiva 18, «Así llega el texto de un LLM»: a la izquierda la burbuja de chat escribiéndose palabra a palabra, con cursor; a la derecha el panel de eventos crudos (`event: content_block_delta`, `data: {"text":"…"}`). Debajo, tres etiquetas: «POST + fetch», «EventSource solo hace GET» y «AbortController = parar». No hay botón: el `→` es el «parar». Se relanza un flujo corto, se corta a mitad y aparece «Conexión cerrada → el servidor deja de generar».]

Los casos naturales de SSE son los que vimos al principio: notificaciones, paneles de métricas, progreso de trabajos largos, estados de pagos, logs en vivo. Todos tienen en común que el cliente no pregunta: se suscribe.

Y ahora vuelvo a la pregunta de la apertura. Cuando una API de un modelo de lenguaje devuelve la respuesta en streaming, lo que manda es literalmente esto: eventos SSE con trozos de texto. En el caso de la API de Anthropic, por ejemplo, son eventos con nombre como `message_start`, `content_block_delta` y `message_stop`, con un JSON en el `data` que lleva el fragmento.

```
event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hola"}}

```

Hay un matiz importante para los que escribís el cliente. Estas APIs reciben el prompt en el cuerpo de un POST, y `EventSource` solo hace GET. Por eso se lee el flujo con `fetch` y un `ReadableStream`, o con el SDK, y se parsea exactamente el mismo formato.

```ts
const controller = new AbortController();

const res = await fetch('/chat', {
  method: 'POST',
  body: JSON.stringify({ prompt }),
  signal: controller.signal,
});

const lector = res.body!.pipeThrough(new TextDecoderStream()).getReader();
// ...se lee en bucle y se separan los eventos por la línea en blanco,
// a mano o con una librería de parseo de SSE
```

Es decir: el formato es SSE aunque el cliente no sea `EventSource`. Y si vuestro backend consume uno de estos flujos, puede reenviarlo al navegador tal cual, como SSE.

Un detalle que me gusta de este caso es la cancelación. Si el usuario pulsa «parar», en React basta con llamar a `controller.abort()` en el manejador, o en la limpieza del efecto. Se cierra la conexión y el servidor, si está atento a que el cliente se ha ido, puede dejar de generar. Una conexión que se cierra es una señal natural de «ya no me interesa». [Si te parece mucho, en el servidor es la misma línea que ya vimos: `res.on('close', ...)`.]

Con esto queda respondida la pregunta del principio: así llega el texto palabra a palabra, una respuesta HTTP que va escribiéndose en trozos.

---

## Bloque 9. Limitaciones y operación (5 min)

**Idea que debe quedar:** hay límites conocidos; ninguno es motivo para evitarlo, pero conviene conocerlos antes de producción.

[Diapositiva 19: «Antes de producción: lo que hay que vigilar», con el subtítulo «Ninguna es motivo para evitarlo; conviene conocerlas». Dos grupos de cuatro tarjetas, uno por `→`. **Paso 1, el protocolo y el navegador:** solo GET sin cabeceras, seis conexiones, solo texto y «un error no reintenta» (el 502 o 503 de un despliegue). **Paso 2, operarlo en producción:** buffering, latidos, varias réplicas y clientes lentos. «Coste de las conexiones abiertas» no tiene tarjeta: se dice de palabra al final. Sigo el orden de las tarjetas.]

Vamos con lo que os va a tocar vigilar.

**Solo GET y sin cabeceras propias.** `EventSource` no permite poner un `Authorization`. La autenticación por cookie funciona sin más. Si pasáis un token por query string, acaba en logs y en el historial del navegador, así que tened cuidado. Si necesitáis cabeceras o un POST, la salida es leer el flujo con `fetch`, como vimos con los LLM, o usar una librería que lo envuelva.

**Seis conexiones por origen en HTTP/1.1.** Los navegadores limitan las conexiones simultáneas a un mismo origen y el límite se comparte entre pestañas. Con HTTP/2 desaparece en la práctica, porque se multiplexa sobre una sola conexión, con un máximo por defecto de unos cien streams. Ojo en local: sin TLS os quedáis en HTTP/1.1 y lo notaréis antes de lo esperado. Y aquí vuelve lo del hook: diez componentes con diez conexiones se comen ese límite sin darse cuenta. Una conexión compartida lo evita.

**Solo texto.** El cuerpo es UTF-8. Si necesitáis binario, tendréis que pasarlo por base64, y entonces probablemente la tecnología correcta sea WebSockets.

**Un error no reintenta.** Como vimos, si el servidor responde con cualquier estado que no sea 200, el navegador da la conexión por fallida y no vuelve a intentarlo. En un despliegue, el 502 o el 503 del proxy deja `EventSource` en estado cerrado, y reabrir es cosa vuestra, con backoff y algo de aleatoriedad.

Esto es lo que el protocolo y el navegador os imponen. Ahora, lo que os toca al operarlo. [`→`.]

**Buffering.** Cualquier capa que acumule la respuesta, como un reverse proxy, la compresión o el propio framework, retrasa los eventos. El síntoma clásico es que no llega nada y luego llega todo de golpe. Se resuelve vaciando el buffer en cada evento, desactivando el buffering del proxy, por ejemplo con `proxy_buffering off` o la cabecera `X-Accel-Buffering: no` en nginx, y vigilando la compresión.

**Latidos.** Un comentario cada quince o treinta segundos evita que el balanceador cierre la conexión por inactividad.

**Varias réplicas.** Si hay más de una réplica, los eventos tienen que llegar a todas: un pub/sub, como Redis, y el replay sobre un log compartido.

**Clientes lentos.** Si un cliente no consume, su buffer crece. Hay que acotarlo y, si se pasa, cortar esa conexión.

**Coste de las conexiones abiertas.** Cada cliente conectado es un descriptor y algo de memoria. Los modelos asíncronos, como el de Node, las goroutines o los hilos virtuales, lo llevan bien. Un servidor con un hilo bloqueante por petición, no.

No hay nada aquí que invalide la tecnología. Es una lista de cosas que conviene saber antes de ir a producción.

---

## Bloque 10. Puente a la demo (1 min)

[Diapositiva 20: el QR a la izquierda y «Ahora vosotros» a la derecha, con `sse.covicake.com/#demo` en grande y «Abridlo en otra pestaña». Diapositiva 21: la demo en directo, la misma página que ven los asistentes, incrustada y a juego con el deck oscuro. Se conecta al entrar y se desconecta al salir. No recibe clics (las flechas siguen siendo del deck): se controla con `demo.sh`. Desde la 21, un `→` lleva al cierre. Secuencia completa de la demo en `demo.md`.]

Hasta aquí la parte de teoría. Ahora vamos a verlo funcionando, con vosotros dentro. Escanead el QR o escribid `sse.covicake.com/#demo` y abridlo en otra pestaña, que ahora lo veremos todos a la vez. Mientras entráis, mirad el contador: cada punto es una petición HTTP abierta. [Pasar a la siguiente diapositiva y empezar la secuencia de `demo.sh`.]

---

## Bloque 11. Cierre (2 min, tras la demo)

**Idea que debe quedar:** tres frases que el público pueda repetir.

[Diapositiva 22, «Tres ideas»: tres frases numeradas, una por `→`; un cuarto paso muestra «¿Preguntas?».]

Para terminar, tres ideas. Una: SSE es HTTP; una respuesta que no termina y un formato de texto de cuatro campos. Dos: el navegador reconecta solo y recuerda dónde se quedó; recuperar lo perdido lo implementa vuestro servidor. Tres: si el cliente no necesita hablar tanto como escucha, empezad por SSE antes de buscar algo más complejo.

Gracias. Si hay preguntas, las atiendo ahora.

---

## Notas para pulir

**Decisiones mías (no acordadas):**
- El servidor de los ejemplos usa el módulo `node:http` sin framework, para que el protocolo se vea sin capas. Si la app de la demo usa otro, cambia solo el fragmento de código de la diapositiva.
- El cliente se muestra primero con `EventSource` a secas y luego como un hook de React con `useEffect`. La conexión compartida y `useSyncExternalStore` solo se mencionan, no se desarrollan.
- Los tipos compartidos entre servidor y cliente se dejan como comentario hablado, sin código.
- Las diapositivas muestran el código abreviado (el hook sin `onerror` ni tipos, el nativo sin `onmessage`). El guion conserva la versión completa; lo que falta en pantalla se dice de palabra.
- Las cabeceras HTTP de la respuesta (bloque 4) no tienen diapositiva y se cuentan de palabra. Si quieres, se añade una antes de la 11.

**Datos a comprobar antes de la charla:**
- Los nombres de eventos y el JSON de la API de Anthropic.
- El comportamiento de reconexión en los navegadores que usaréis, en particular que un 502 o 503 deja `EventSource` en estado cerrado.
- El límite de seis conexiones por origen y el de streams en HTTP/2.
- Que `res.on('close')` se dispara cuando el cliente se va, en la versión de Node que uséis.
- Que `StrictMode` monta el efecto dos veces en desarrollo con vuestra versión de React.
- Infraestructura de WebSockets (bloque 2): cómo se comporta el `Upgrade` en cada salto y si alguna capa soporta WebSocket sobre HTTP/2. Que cada socket sea normalmente su propia conexión TCP es lo habitual, no una regla.

**Cifras ilustrativas:** el ejemplo de mil clientes cada dos segundos del bloque 2 es solo aritmética, no una medición.

**Analogía de la emisión (bloque 3):** es opcional. Si no te resulta natural, se quita sin que el resto cambie.

**Duración:** el texto hablado (sin código ni notas de pantalla) son unas 3.650 palabras, unos 25 minutos a 150 palabras por minuto. Los tiempos por bloque que figuran en los títulos suman 50 minutos, que es más de lo que cabe antes de la demo, así que hay que reconciliarlos. La diferencia entre las 3.650 palabras y esos minutos es margen para animaciones, para leer el código en pantalla y para improvisar, que es como vas a hablar por encima de las diapositivas. Habrá que cronometrar un ensayo antes de decidir si recortar algo.

**Pendiente:** cronometrar un ensayo completo (22 diapositivas + demo) y decidir si algún bloque se recorta.
