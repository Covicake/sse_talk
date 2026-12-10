# Mostrar la charla en tu máquina con Docker

Esta guía sirve para levantar la charla de SSE (el deck, la demo para el público y los controles del presentador) en un ordenador local, sin depender de `sse.covicake.com`. Todo va en una sola imagen de Docker.

Probado con Docker 29 en Linux. En macOS y Windows (Docker Desktop) funciona igual.

## Qué necesitas

- **Docker** (Docker Desktop o Docker Engine).
- **El código**: `git clone https://github.com/Covicake/sse_talk.git`.
- **`bash` y `curl`**, solo para `scripts/demo.sh`, el mando del presentador. En Windows, WSL o Git Bash.

No hace falta instalar Node ni nada más: la imagen compila todo dentro.

> No hay imagen publicada: la construyes tú, que es lo que hace la guía.

## 1. Construir la imagen

Desde la raíz del repositorio:

```bash
docker build -t sse-talk:local .
```

La primera vez tarda uno o dos minutos (instala dependencias y compila servidor, demo y diapositivas). Después, con la caché de Docker, tarda segundos.

## 2. Arrancarla

```bash
docker run --rm --name sse-talk -p 8080:8080 -e ADMIN_TOKEN=charla sse-talk:local
```

- `ADMIN_TOKEN` es obligatoria: es la contraseña de los controles del presentador. Pon la que quieras (aquí, `charla`).
- Si el puerto 8080 está ocupado, cambia el primero: `-p 9090:8080`, y usa `9090` en todas las direcciones de abajo.
- Déjala en una terminal. `Ctrl+C` la para y, por el `--rm`, se borra sola.
- Para dejarla en segundo plano, añade `-d` y págala con `docker stop sse-talk`.

Comprobación rápida:

```bash
curl http://localhost:8080/api/health
# {"ok":true}
```

## 3. Direcciones

| Dirección | Qué es |
|---|---|
| `http://localhost:8080/` | El deck de la charla (22 diapositivas) |
| `http://localhost:8080/#demo` | Modo asistente: solo la demo, a pantalla completa (lo que abre el público con el QR) |
| `http://localhost:8080/demo/` | La demo sin el marco del modo asistente |

Teclas del deck: `→`, `Espacio` o `Intro` avanzan (primero los pasos de la diapositiva y luego la siguiente), `←` retrocede, `F` pone pantalla completa. La URL guarda la posición (`#12.2` es la diapositiva 12, paso 2).

La diapositiva 21 incrusta la demo en directo y **usa tu servidor local**, porque la ruta es relativa (`/demo/`). No recibe clics: se controla con `demo.sh`.

## 4. Controlar la demo (presentador)

En otra terminal, desde la raíz del repositorio:

```bash
export ADMIN_TOKEN=charla
export BASE_URL=http://localhost:8080

scripts/demo.sh mensaje "Hola desde el servidor"
scripts/demo.sh pagina actividad          # o siguiente / anterior
scripts/demo.sh votacion "¿Qué usabais?" "Polling" "WebSockets" "Nada"
scripts/demo.sh cerrar-votacion
scripts/demo.sh corte 8000                # corta las conexiones; el cliente reconecta solo
scripts/demo.sh reset                     # deja la demo como al principio
```

`BASE_URL` por defecto ya es `http://localhost:8080`; ponla solo si cambiaste el puerto. Si el token no coincide, el script responde `401 no autorizado`.

Las páginas de la demo, en orden: `entrada`, `difusion`, `actividad`, `votacion`, `corte` y `texto`. El guion de la demo completo está en [demo.md](demo.md).

Para probar sin público basta abrir `http://localhost:8080/#demo` en un par de pestañas o navegadores: cada una cuenta como un asistente.

## 5. Con público en la misma red

Si los asistentes están en tu misma red (oficina, hotspot del móvil):

1. Averigua la IP de tu máquina (por ejemplo `192.168.1.40`).
2. Ellos abren `http://192.168.1.40:8080/#demo`.
3. Si no les carga, es el cortafuegos del sistema: permite conexiones entrantes al puerto 8080.

Dos avisos:

- **El QR de la diapositiva 20 apunta a `sse.covicake.com`**, no a tu máquina. Es una imagen fija. Dales la dirección de arriba de palabra o por el chat.
- Sin HTTPS, los navegadores usan HTTP/1.1 y limitan a **seis conexiones por origen**. Con muchas pestañas abiertas en el mismo navegador la demo parecerá colgarse: es el límite, no un fallo.

## 6. Solo el deck, sin servidor

Si solo quieres enseñar las diapositivas, puedes sacar el HTML autocontenido de la imagen:

```bash
docker create --name sse-copia sse-talk:local
docker cp sse-copia:/app/web/index.html ./charla-sse.html
docker rm sse-copia
```

Se abre con doble clic. **Ojo:** abierto como archivo, la diapositiva 21 se conecta al servidor público (`sse.covicake.com`), no al tuyo. Para la demo local, usa siempre `http://localhost:8080/`.

## Variables de entorno

Se pasan con `-e` en el `docker run`.

| Variable | Por defecto | Uso |
|---|---|---|
| `ADMIN_TOKEN` | (obligatoria) | Contraseña de los controles del presentador |
| `PORT` | `8080` | Puerto dentro del contenedor (si lo cambias, ajusta `-p`) |
| `MAX_CONEXIONES` | `500` | Conexiones SSE simultáneas |
| `MAX_POR_IP` | `300` | Conexiones SSE por IP |

El resto está en el [README](../README.md).

## Si algo falla

| Síntoma | Causa y solución |
|---|---|
| `port is already allocated` | El 8080 está ocupado. Usa `-p 9090:8080` y la dirección con `9090` |
| `Falta ADMIN_TOKEN` / el contenedor se para al arrancar | Falta `-e ADMIN_TOKEN=...` |
| `demo.sh`: `Failed to connect to localhost port 8080` | El contenedor no está en marcha, o `BASE_URL` apunta a otro puerto |
| `demo.sh`: `401 no autorizado` | `ADMIN_TOKEN` del script distinto al del contenedor |
| Cambias código y no se nota | Hay que volver a construir (`docker build ...`) y reiniciar el contenedor |
| La demo se queda «conectando» con muchas pestañas | Límite de seis conexiones por origen en HTTP/1.1 (ver el apartado 5) |

## Limpiar

```bash
docker stop sse-talk            # solo si la dejaste en segundo plano
docker rmi sse-talk:local       # borra la imagen
```
