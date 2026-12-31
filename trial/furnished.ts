// Does each reading become a furnished home where everything fits? node trial/furnished.ts <folder with answer*.json>
import { readFileSync } from 'node:fs';
import { check } from '../src/plan/checks.ts';
import { settle } from './old/draft.ts';
import { decorate } from './old/home.ts';
import { read } from './old/read.ts';
for (const id of ['1', '2', '3', '6']) {
  const r = read(readFileSync(`${process.argv[2]}/answer${id}.json`, 'utf8'), 9999, 9999)!, { apartment: a, lost, over } = settle(r.draft), t = performance.now(), h = decorate(a);
  console.log(id, `${a.rooms.length} rooms, ${a.doors.length} doors, lost ${lost.length}, over ${over.length}, ${Math.round(performance.now() - t)} ms, problems ${check(h.apartment, h.layout).length}, built in ${h.apartment.fixed.map(f => f.kind)}, pieces: ${h.layout.map(p => p.piece.name).join(', ')}`, a.doors.filter(d => d.entry).length);
}
