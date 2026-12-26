// Tries the sentences of tools/renew_cases.json: what a presentation says once the figures of the next period are in.
// Each case has a sentence that is true for the old table and what a careful person would write for the new one.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renew } from '../web/renew.mjs';
import { makeTable } from '../web/table.mjs';
import { dataItem, replaceTable, textItem } from '../web/project.mjs';

export function bench({ sets }, say = () => {}) {
  const sum = { right: 0, asked: 0, wrong: 0, silent: 0 };
  for (const set of sets) {
    const old = makeTable('T', set.old), next = makeTable('T', set.new);
    for (const { text, expect } of set.cases) {
      const project = { theme: 'Dawn', tables: [old], media: {}, slides: [{ notes: '', items: [textItem('Title', { text }), dataItem('chart', old)] }] };
      const { changes, left } = renew(project, replaceTable(project, 'T', next), 'T'), now = changes.find(x => x.field === 'text')?.after ?? text;
      // "Asked" for a sentence that a person has to write is the right answer.
      const kind = expect === null ? now !== text ? 'wrong' : left.length ? 'right' : 'silent' : left.length ? 'asked' : now === expect ? 'right' : now === text ? 'silent' : 'wrong';
      sum[kind]++;
      if (kind !== 'right') say(`${kind.padEnd(7)}${JSON.stringify(text)}\n       now    ${JSON.stringify(now)}\n       hoped  ${JSON.stringify(expect)}${left.length ? '\n       ' + left.map(x => x.why).join(' ') : ''}`);
    }
  }
  return sum;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sum = bench(JSON.parse(readFileSync(process.argv[2] ?? new URL('renew_cases.json', import.meta.url), 'utf8')), console.log);
  console.log(`\n${Object.values(sum).reduce((a, b) => a + b)} sentences. Right: ${sum.right}. A person is asked: ${sum.asked}. Changed wrongly: ${sum.wrong}. Out of date and nobody told: ${sum.silent}.`);
}
