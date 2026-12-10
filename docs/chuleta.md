# Chuleta: Server-Sent Events

`→` = pulsar para el siguiente paso. Guion completo en `guion.md`. Total hablado ≈ 40 min + demo.

**Las tres varas:** latencia (¿cuánto tarda en enterarse?) · carga (¿cuántos recursos?) · complejidad (¿cuánto código mío?).
**Hilo:** pregunta del inicio (¿cómo llega el texto de una IA?) → se responde en la 18.

---

## 0. Apertura (3 min)

**1 · Portada.** Se escribe sola «Una petición HTTP que no termina».
- Saludo. Hoy: SSE, estándar de +15 años, poco conocido.
- Te llevas tres cosas: qué es a nivel de bytes · qué da gratis el protocolo y qué te toca · cuándo elegirlo.

**2 · Pregunta (chat).** Respuesta que se escribe palabra a palabra. `→` «¿Cómo llega esto a tu pantalla?»
- Desde el backend es raro: es una respuesta HTTP que llega en trozos mientras se genera.
- Dejar la pregunta abierta. Al final hay demo con ellos.

## 1. El problema (4 min)

**3 · ¿Cómo funciona HTTP?** Animación: GET → 200 → conexión se apaga → «¡dato nuevo!» ✕.
- Tú preguntas, yo respondo. La respuesta termina y no queda nada abierto.
- El servidor no puede hablar primero. No es un defecto: para REST es justo lo que queremos.

**4 · Ejemplos (6 tarjetas, un `→` cada una).** Campana · gráfica · export · pago · logs · IA.
- Patrón común: el dato nace en el servidor y el cliente no sabe cuándo.

**5 · Tres preguntas para comparar.** `→` latencia · `→` carga · `→` complejidad.
- Con esta vara repasamos las tres soluciones conocidas.

## 2. Alternativas (6 min)

**6 · Polling.** Seis «¿ya?», cinco vacías. `→` latencia **alta** · `→` carga **alta** (escena pasa a 6 clientes y el servidor se satura) · `→` complejidad **mínima**.
- Dilema del intervalo. Mil clientes cada 2 s = 500 peticiones/s casi todas vacías.
- Si basta refrescar cada 30 s, polling es perfecto.

**7 · Long polling.** Petición colgada «esperando…», datos, vuelve a pedir. `→` latencia **baja** · `→` carga **media** (6 clientes = 6 conexiones colgadas) · `→` complejidad **media**.
- Ancestro de SSE: misma idea sin estándar. Cursor, reconexión y reintentos los escribes tú.

**8 · WebSockets.** `Upgrade: websocket`, chat en los dos sentidos. `→` latencia **baja** · `→` carga **baja** · `→` complejidad **alta**.
- Handshake HTTP y luego protocolo propio. Bidireccional, texto y binario.
- No hay reconexión ni recuperación estándar. Muchas veces pagamos una capacidad que no usamos.

**9 · WebSockets: el coste que no se ve.** Cadena Cliente → Balanceador → Proxy → WAF → Servidor. 5 pasos:
1. `Upgrade` en cada salto (funciona en local, falla en producción).
2. Timeout de inactividad → ping/pong.
3. Se pierde la vista HTTP: logs, métricas, rate limit, auth por mensaje; validar `Origin` a mano.
4. Un TCP por socket: un despliegue las corta todas a la vez.
5. Precisión: SSE también tiene conexiones largas. Lo que evita es el resto: **sigue siendo HTTP**.
- Cierre: ¿existe algo más simple si solo empuja el servidor?

## 3. La idea (2 min)

**10 · Una respuesta que no termina.** `GET /events`, la respuesta no se cierra. `→` latencia **baja** · `→` carga **baja** · `→` complejidad **baja**.
- Misma petición, un GET normal; el servidor no la termina. 200 + `Content-Type` especial. Sin `Upgrade`, sin puerto nuevo.
- El estándar añade: formato de mensajes + comportamiento del navegador (parseo, reconexión, cursor).

## 4. El protocolo (7 min)

**11 · El protocolo.** Terminal con `curl -N`. 5 `→`: `data` · `event` · `id` · `retry` · `: ping`.
- De palabra, cabeceras: 200, `text/event-stream`, `no-cache`; **no hay** `Content-Length`.
- Evento = líneas de texto UTF-8 acabadas en línea en blanco.
- `data` JSON en una línea · `event` nombre (por defecto `message`) · `id` cursor · `retry` ms antes de reconectar · `:` comentario = latido.
- Limitación: solo texto (binario → base64 → mejor WebSockets).

**12 · Todo el servidor.** Código. 3 `→`: cabeceras · `Set` de suscriptores (se limpia en `close`) · escribir en todos (`formatearEvento`).
- ~15 líneas, sin librerías.

## 5. El cliente (5 min)

**13 · EventSource.** Código nativo; `→` el mismo en React (hook, abreviado en pantalla).
- `onmessage` solo recibe eventos sin nombre; con `event:` → `addEventListener`.
- `e.data` es string: `JSON.parse` y tipar/validar tú. `lastEventId` disponible.

**14 · En React: cuatro cosas.** 4 `→`:
1. **Limpieza:** `close()` en el return del efecto. StrictMode monta dos veces en dev; dos abiertas permanentes = falta el `close`.
2. **Estado de conexión:** `error` vale para reintentando y para rendido → mirar `readyState`.
3. **Una sola conexión** compartida (`useSyncExternalStore`), no una por componente.
4. **Frecuencia:** cola sin renderizar + volcado cada 250 ms (≤ 4 renders/s).
- Cookies same-origin viajan solas; cross-origin → CORS + `withCredentials`.

## 6. Reconexión (6 min)

**15 · Last-Event-ID.** Carriles servidor/cliente con 40-42. `→` se corta la señal, el servidor sigue (43-45) · `→` `Last-Event-ID: 42` · `→` llegan 43-45 de golpe.
- El navegador reconecta solo (espera `retry`). Sin backoff exponencial automático.
- El protocolo da el cursor; **reenviar lo perdido lo hace tu servidor** (ids monótonos + buffer/Redis/tabla).
- Reenviar y suscribirse en el mismo paso, sin `await` entre medias.
- Alternativa: mandar el estado completo al conectar (paneles).
- Entrega al-menos-una-vez → deduplicar por `id`.
- Estado ≠ 200 o tipo incorrecto → el navegador no reintenta (502/503 en un despliegue lo deja muerto; 204 = «deja de reconectar»). Reabrir tú con backoff + aleatoriedad.

## 7. SSE vs WebSockets (4 min)

**16 · Balanza.** 3 `→`: latencia (equilibrada) · carga (equilibrada) · complejidad (se inclina hacia WebSockets).
- Se separan en complejidad: SSE trae reconexión y cursor, y usa la infra de HTTP.
- Capacidad: dirección (SSE solo servidor→cliente), formato (texto vs binario), coste por mensaje (WS gana con tráfico muy frecuente).

**17 · ¿El cliente envía tanto como recibe?** `→` **No** → SSE (+ POST normal para lo poco que diga el cliente: un comando es una petición, un flujo es una suscripción) · `→` **Sí** → WebSockets (juegos, edición colaborativa, audio/vídeo).
- No es cuál es mejor, es no pagar el precio de uno cuando necesitas lo del otro.

## 8. LLM (5 min)

**18 · Así llega el texto de un LLM.** Burbuja + eventos crudos. Etiquetas: POST + fetch · EventSource solo GET · AbortController = parar. `→` corta a mitad: «Conexión cerrada → el servidor deja de generar».
- Casos naturales: notificaciones, métricas, progreso, pagos, logs.
- Responde a la pregunta del inicio: eventos SSE con trozos (`content_block_delta`…).
- El prompt va en un POST → `fetch` + `ReadableStream` (mismo formato). Un backend puede reenviarlo tal cual.
- Cancelar: `controller.abort()`; servidor atento a `res.on('close')`.

## 9. Límites (5 min)

**19 · Antes de producción.** `→` protocolo y navegador · `→` operarlo.
- **Solo GET, sin cabeceras propias:** cookie sí; token en query acaba en logs; si no, `fetch`.
- **Seis conexiones por origen** en HTTP/1.1 (compartidas entre pestañas); HTTP/2 lo quita. Sin TLS en local = HTTP/1.1.
- **Solo texto.**
- **Un error no reintenta.**
- **Buffering:** «no llega nada y luego todo» → `proxy_buffering off` / `X-Accel-Buffering: no`, cuidado con compresión.
- **Latidos** cada 15-30 s.
- **Varias réplicas:** pub/sub (Redis) + replay sobre log compartido.
- **Clientes lentos:** acotar buffer y cortar.
- De palabra: cada conexión = descriptor + memoria; bien en async (Node, goroutines), mal con un hilo bloqueante por petición.
- Ninguna invalida la tecnología.

## 10. Demo (1 min + demo)

**20 · QR «Ahora vosotros».** `sse.covicake.com/#demo`, abrir en otra pestaña. Cada punto del contador = una petición HTTP abierta.

**21 · Demo en vivo (iframe, sin clics).** Se controla con `demo.sh`. Secuencia en `demo.md`.

## 11. Cierre (2 min)

**22 · Tres ideas.** 3 `→` + `→` «¿Preguntas?»
1. SSE es HTTP: respuesta que no termina + formato de texto de cuatro campos.
2. El navegador reconecta solo y recuerda dónde se quedó; recuperar lo perdido lo hace tu servidor.
3. Si el cliente no habla tanto como escucha, empieza por SSE.

---

**Antes de salir:** `BASE_URL=https://sse.covicake.com ADMIN_TOKEN=… ./demo.sh` · abrir `sse.covicake.com/#demo` en móvil con datos · ensayo cronometrado (con las varas y las escenas nuevas, el guion completo probablemente pasa de 40 min).
