/** A picture turned by so many degrees, and the size it needs. */
export function level(w: number, h: number, deg: number) {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), from = [[0, 0], [w, 0], [w, h], [0, h]] as [number, number][], raw = from.map(([x, y]) => [x * c + y * s, -x * s + y * c] as [number, number]);
  const l = Math.min(...raw.map(p => p[0])), t = Math.min(...raw.map(p => p[1]));
  return { from, to: raw.map(([x, y]) => [x - l, y - t] as [number, number]), width: Math.ceil(Math.max(...raw.map(p => p[0])) - l), height: Math.ceil(Math.max(...raw.map(p => p[1])) - t) };
}
