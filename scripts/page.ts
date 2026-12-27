// Keeps the Claude page in step. page.json says which build the page has to show.
//   npm run page               builds the page and writes its build down
//   npm run page:check         is page.json up to date with the code?
//   npm run page:check 1a2b3c4d   ...and is that the build the live page shows, at its top left?
import { readFileSync, writeFileSync } from 'node:fs';
import { buildId } from './build-id.ts';

const file = new URL('../page.json', import.meta.url), page = JSON.parse(readFileSync(file, 'utf8')) as { link: string; build: string }, now = buildId(), [what, live] = process.argv.slice(2);
if (what === 'write') { writeFileSync(file, `${JSON.stringify({ ...page, build: now }, null, 2)}\n`); console.log(`Build ${now} is in dist/index.html. After the merge, publish it at ${page.link}`); }
else if (page.build !== now) { console.error(`page.json says ${page.build}, but the code is ${now}. Run npm run page and commit page.json.`); process.exitCode = 1; }
else if (live && live !== now) { console.error(`The Claude page shows ${live}, but it should show ${now}. Run npm run page, then publish dist/index.html at ${page.link}`); process.exitCode = 1; }
else console.log(live ? `The Claude page is up to date: ${now}` : `page.json is up to date: ${now}`);
