// A short name for this exact version of the app: the same files always give the same one.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('..', import.meta.url), files = ['index.html', 'package-lock.json', 'vite.config.ts', ...['src', 'assets'].flatMap(d => readdirSync(new URL(d, root), { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => `${f.parentPath}/${f.name}`.slice(root.pathname.length)))].sort();
export function buildId(): string {
  const h = createHash('sha256');
  for (const f of files) h.update(f).update('\0').update(readFileSync(new URL(f, root))).update('\0');
  return h.digest('hex').slice(0, 8);
}
