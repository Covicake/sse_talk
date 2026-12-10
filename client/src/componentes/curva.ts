const f = (n: number) => n.toFixed(2);

/**
 * Curva suave que pasa por todos los puntos: interpolación cúbica monótona (Fritsch–Carlson).
 * A diferencia de una spline normal no se pasa de los valores de los datos, así que una gráfica
 * apoyada en el cero no se hunde por debajo de él.
 */
export function rutaSuave(puntos: ReadonlyArray<readonly [number, number]>): string {
  const n = puntos.length;
  const p = (i: number): readonly [number, number] => puntos[i] ?? [0, 0];
  if (n === 0) return '';
  if (n === 1) return `M${f(p(0)[0])},${f(p(0)[1])}`;

  const dx: number[] = [];
  const pendiente: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = p(i + 1)[0] - p(i)[0];
    pendiente[i] = dx[i] === 0 ? 0 : (p(i + 1)[1] - p(i)[1]) / (dx[i] as number);
  }
  const m = (i: number) => pendiente[i] ?? 0;
  const t: number[] = [m(0)];
  for (let i = 1; i < n - 1; i++) t[i] = m(i - 1) * m(i) <= 0 ? 0 : (m(i - 1) + m(i)) / 2;
  t[n - 1] = m(n - 2);
  for (let i = 0; i < n - 1; i++) {
    if (m(i) === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = (t[i] ?? 0) / m(i);
    const b = (t[i + 1] ?? 0) / m(i);
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      t[i] = tau * a * m(i);
      t[i + 1] = tau * b * m(i);
    }
  }

  let d = `M${f(p(0)[0])},${f(p(0)[1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (dx[i] as number) / 3;
    d += ` C${f(p(i)[0] + h)},${f(p(i)[1] + (t[i] ?? 0) * h)} ${f(p(i + 1)[0] - h)},${f(p(i + 1)[1] - (t[i + 1] ?? 0) * h)} ${f(p(i + 1)[0])},${f(p(i + 1)[1])}`;
  }
  return d;
}
