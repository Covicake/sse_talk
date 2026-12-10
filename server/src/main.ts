import { crearServidor } from './app.ts';
import { cargarConfig } from './config.ts';

const cfg = cargarConfig(process.env);
const app = crearServidor(cfg);
app.server.listen(cfg.port, () => console.log(`sse-talk escuchando en el puerto ${cfg.port}`));

const parar = () => app.detener();
process.on('SIGTERM', parar);
process.on('SIGINT', parar);
