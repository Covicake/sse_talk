export type Config = {
  port: number;
  adminToken: string;
  publicOrigin?: string;
  maxConexiones: number;
  maxPorIp: number;
  trustProxy: boolean;
  staticDir?: string;
  latidoMs: number;
  statsMs: number;
  retardoTokenMs?: number;
  /** Límites por IP: los identificadores de cliente los elige quien llama, la IP no. */
  limiteReaccionesIp?: number;
  limiteVotosIp?: number;
  maxGenerarPorIp?: number;
};

const entero = (v: string | undefined, def: number): number => {
  const n = Number(v);
  return v !== undefined && v !== '' && Number.isInteger(n) && n > 0 ? n : def;
};

export function cargarConfig(env: NodeJS.ProcessEnv): Config {
  const adminToken = env['ADMIN_TOKEN'];
  if (!adminToken) throw new Error('ADMIN_TOKEN es obligatorio');
  const config: Config = {
    port: entero(env['PORT'], 8080),
    adminToken,
    maxConexiones: entero(env['MAX_CONEXIONES'], 500),
    maxPorIp: entero(env['MAX_POR_IP'], 300),
    trustProxy: env['TRUST_PROXY'] === 'true' || env['TRUST_PROXY'] === '1',
    latidoMs: 15_000,
    statsMs: 1_000,
  };
  if (env['PUBLIC_ORIGIN']) config.publicOrigin = env['PUBLIC_ORIGIN'];
  if (env['STATIC_DIR']) config.staticDir = env['STATIC_DIR'];
  return config;
}
