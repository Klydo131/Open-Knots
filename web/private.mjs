// The rules of the two rooms. Everything that leaves the Private room goes through publicCopy, and nothing else in the app makes one.
// It gives totals only, never a row, and no total stands for fewer than five people.
export const SMALL = 5, REST = 120_000, COVER = '••••', MIXED = 'A table of totals has no column about a person. Choose “One person or one gift”, or take that column out of your file first.';
const words = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const PERSON = /\b(name|names|surname|firstname|lastname|fullname|nickname|person|member|donor|giver|donated by|given by|baptized by|spouse|father|mother|parent|guardian|birthday|birthdate|birth date|date of birth|dob|address|street|house|phone|telephone|mobile|cellphone|cell|contact|e ?mail|facebook|messenger|id|number of id|sss|gsis|tin|philhealth|passport|license|licence|signature|photo|pangalan|apelyido|tirahan|kaarawan|telepono|miyembro)\b/;
const PLACE = /\b(church|company|group|mission|conference|union|district|field|town|city|municipality|barangay|province|region|school|office|organization|event|program|measure)\b/;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/, PHONE = /(?:\+?63|\b0)[\s-]?9(?:[\s-]?\d){9}(?!\d)/;

// Which columns can point to a person. "sure" ones were seen in the cells, so nobody can take that mark away.
export function personColumns({ columns, rows }, people = true) {
  return columns.flatMap((name, i) => {
    const seen = rows.map(row => row[i]).filter(value => value !== null), texts = seen.filter(value => typeof value === 'string'), head = words(name);
    if (texts.some(value => EMAIL.test(value))) return [{ i, sure: true, why: 'email addresses' }];
    if (texts.some(value => PHONE.test(value))) return [{ i, sure: true, why: 'telephone numbers' }];
    // "Members" over figures is a count. "Church name" is the name of a place.
    if (PERSON.test(head) && !(PLACE.test(head) && !/\b(id|phone|email|address)\b/.test(head))) return [{ i, sure: false, why: 'the heading' }];
    if (people && texts.length === seen.length && seen.length >= 8 && new Set(seen).size > seen.length * .8) return [{ i, sure: false, why: 'nearly every row is different' }];
    return [];
  });
}

// "people": each row is one person or one gift. "totals": each row is already a count, such as one church in one quarter.
// "person" lists the columns that point to a person, "by" is the column to group by, and "what" the column to add up, or -1 to count rows.
// A group that is too small is not hidden, because a hidden figure can be worked out from the total. It is put together with others until the sum is safe.
export function publicCopy(table, { kind = 'people', person = [], by, what = -1, round = false, name = '', label = '' }) {
  const { columns, rows } = table, marked = new Set([...person, ...personColumns(table, false).filter(x => x.sure).map(x => x.i)]);
  if (!columns[by]) throw new Error('Choose what to group by.');
  if (marked.has(by) || marked.has(what)) throw new Error('A column that points to a person never leaves the Private room.');
  if (what === by || (what !== -1 && !columns[what])) throw new Error('Choose what to add up.');
  // Otherwise a list of people that is called totals would get past the rule of five.
  if (kind === 'totals' && marked.size) throw new Error(MIXED);
  if (kind === 'totals' && what === -1) throw new Error('Choose the column with the figures.');
  if (what !== -1 && rows.some(row => row[what] !== null && typeof row[what] !== 'number')) throw new Error('“' + columns[what] + '” holds words, so it cannot be added up.');
  // Two rows with the same name can be one person. Only columns that are filled in everywhere can tell people apart.
  const known = kind === 'people' ? [...marked].filter(i => rows.every(row => row[i] !== null)) : [], groups = new Map();
  for (const row of rows) {
    const key = row[by] === null ? 'Not said' : String(row[by]), group = groups.get(key) ?? { names: [key], rows: [] };
    group.rows.push(row); groups.set(key, group);
  }
  const total = group => group.rows.reduce((sum, row) => sum + (what === -1 ? 1 : row[what] ?? 0), 0);
  const safe = group => {
    if (kind === 'totals') { const sum = Math.abs(total(group)); return sum >= SMALL || group.rows.every(row => !row[what]); }
    const counted = what === -1 ? group.rows : group.rows.filter(row => row[what] !== null && row[what] !== 0);
    // Nobody gave anything: that would tell something about each person in the group.
    return (known.length ? known : [-1]).every(i => {
      const each = new Map();
      counted.forEach((row, n) => { const who = i < 0 ? n : words(row[i]) || String(row[i]); each.set(who, (each.get(who) ?? 0) + (what === -1 ? 0 : Math.abs(row[what]))); });
      const all = [...each.values()];
      // One person who gave more than half would be seen in the sum.
      return each.size >= SMALL && (what === -1 || Math.max(...all) * 2 <= all.reduce((a, b) => a + b, 0));
    });
  };
  const all = [...groups.values()], small = all.filter(group => !safe(group)), good = all.filter(safe);
  let together = null;
  if (small.length) {
    together = { names: small.flatMap(group => group.names), rows: small.flatMap(group => group.rows) };
    const next = good.filter(group => total(group) !== 0).sort((a, b) => a.rows.length - b.rows.length || Math.abs(total(a)) - Math.abs(total(b)));
    while (!safe(together)) {
      const more = next.shift();
      if (!more) throw new Error('Too few people for a public copy. A total needs at least ' + SMALL + ' people, and no one person may make up more than half of a sum.');
      good.splice(good.indexOf(more), 1); together.names.push(...more.names); together.rows.push(...more.rows);
    }
  }
  const figure = group => { const sum = Math.round(total(group) * 100) / 100; return round ? Math.round(sum / 5) * 5 : sum; };
  const labels = good.map(group => group.names[0]);
  if (labels.some(value => EMAIL.test(value) || PHONE.test(value))) throw new Error('A group is named with a telephone number or an email address.');
  const measure = label.trim() || (what === -1 ? 'People' : columns[what]), joined = together && 'Small groups together (' + together.names.length + ')';
  return { table: { name: name.trim() || measure + ' by ' + columns[by], columns: [columns[by], measure === columns[by] ? measure + ' total' : measure], rows: [...good.map(group => [group.names[0], figure(group)]), ...(together ? [[joined, figure(together)]] : [])] }, together: together?.names.length ?? 0 };
}
// Two public copies of the same figure, grouped in two ways, can be subtracted from each other.
export const clashes = (gave, { by, what }) => gave.filter(x => x.what === what && x.by !== by);

const day = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) ? value : '';
const isTable = t => typeof t?.name === 'string' && Array.isArray(t.columns) && t.columns.every(c => typeof c === 'string') && Array.isArray(t.rows) && t.rows.every(r => Array.isArray(r) && r.length === t.columns.length && r.every(v => v === null || typeof v === 'string' || Number.isFinite(v)));
// What was kept is checked again when it is read, because an account file can come from another device.
export const cleanPrivate = list => (Array.isArray(list) ? list : []).filter(x => typeof x?.id === 'string' && isTable(x.table)).map(x => ({ id: x.id, table: x.table, kind: x.kind === 'totals' ? 'totals' : 'people', person: (Array.isArray(x.person) ? x.person : []).filter(i => x.table.columns[i] !== undefined), why: String(x.why ?? ''), came: day(x.came), until: day(x.until), gave: (Array.isArray(x.gave) ? x.gave : []).filter(g => Number.isInteger(g?.by) && Number.isInteger(g.what)).map(g => ({ by: g.by, what: g.what, when: day(g.when) })) }));
export const cleanPublic = list => (Array.isArray(list) ? list : []).filter(x => typeof x?.id === 'string' && isTable(x.table)).map(x => ({ id: x.id, table: x.table, from: String(x.from ?? ''), made: day(x.made), together: Number(x.together) || 0, round: x.round === true }));

// A made-up register, so that everybody can try the two rooms without a real one.
export function sampleRegister() {
  const first = ['Ana', 'Ben', 'Carla', 'Dino', 'Elsa', 'Fidel', 'Gina', 'Hugo'], last = ['Sample', 'Example', 'Madeup', 'Practice', 'Fiction', 'Pretend', 'Trial', 'Demo'], towns = [['Hope Town', 21], ['Riverside', 17], ['Hillview', 14], ['Lakeside', 8], ['Far Island', 3], ['North Pass', 1]], rows = [];
  for (const [town, many] of towns) for (let i = 0; i < many; i++) { const n = rows.length; rows.push([first[n % 8] + ' ' + last[(n >> 3) % 8], town, ['Youth', 'Adult', 'Senior'][(n * 5) % 7 % 3], 100 + (n * 37) % 23 * 20]); }
  return { id: 'sample', kind: 'people', person: [0], why: 'To try the two rooms', came: '2026-01-03', until: '2099-12-31', gave: [], table: { name: 'Sample register (made up)', columns: ['Name', 'Town', 'Age group', 'Offering'], rows } };
}
