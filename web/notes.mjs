// What a feedback note holds, and what it may never hold. Nothing here sends anything.
export const VERSION = '1.0.0-rc.1';
export const KINDS = ['Something is wrong', 'Hard to understand', 'An idea', 'This helped me'], EASE = ['Very hard', 'Hard', 'In between', 'Easy', 'Very easy'];
export const PAGES = { home: 'Home', studio: 'Studio', builder: 'Builder', church: 'My church', territory: 'Territory', board: 'Union board', reviews: 'Review', sources: 'Import data', learn: 'Learn', overview: 'Overview', report: 'Overview', directory: 'Map & sources', institutions: 'Map & sources', model: 'Data model', library: 'Library & history', account: 'Account', rooms: 'Private and public', feedback: 'Feedback' };
export const COLUMNS = ['Date', 'Version', 'Page', 'Kind', 'Ease', 'Wanted to', 'What happened', 'Steps', 'Device'];
// Only these buttons are remembered by name. Any other button could carry the name of a church, so it is written as "a button".
const KNOWN = new Set(['Find', 'Use the comparison in Builder', 'Write down a decision', 'Keep this decision', 'Follow this plan', 'Present live', 'Present these figures', 'Make the file for me', 'Type them during the show', 'Choose my Excel or CSV file', 'Make slides of the decisions', 'Show me how', 'Show me', 'Back to my presentation', 'Use these words', 'Add as a new table', 'Go to slide', 'It is right', 'Use a clear color', 'Add to my calendar', 'Print the handover page', 'Plan it again', 'Keep a private table', 'Keep it locked', 'Show', 'Show for two minutes', 'Cover now', 'Make a public copy', 'Put it in the Public room', 'All slides', 'Make an account', 'I forgot my password', 'Print the paper', 'I have it on paper', 'Show the words again', 'Print the cards', 'New paper', 'New cards', 'Make the cards', 'Try it', 'Try them', 'Try', 'Turn it on', 'Turn it off', 'Check my protection', 'Check again', 'Open my work', 'Use fingerprint, face or device PIN', 'Bring an account here', 'Sign in', 'Sign out', 'Continue without signing in', 'Download the request', 'Open the confirmation', 'Confirm an account', 'Confirm', 'Stop trusting', 'Download my account file', 'Change password', 'Change it', 'Finish', '3D shape', '2D figures', 'Movement', '3D and 2D', 'Gather', 'Connect', 'Put this on a slide', 'Explore', 'Back to the tour', 'See a sample', 'Close the sample', 'Make slides', 'Open files', 'Connect a folder', 'Show on screen', 'Use in Builder', 'Copy a reminder', 'Lock a report', 'Comfort', 'Template by quarter', 'Template by date', 'Download', 'Cancel', 'Open', 'Open it', 'Open them', 'Make a mailbox', 'Make it', 'I have a mailbox key', 'Download the mailbox file', 'Choose a mailbox file', 'Slides for the church board', 'Slides for the whole church', 'Our territory', 'Send this territory', 'Next town', 'Clear everything', 'Each quarter', 'Each month: remittance', 'Print to sign', 'Add a Sabbath', 'Download for the Union board', 'Download monthly totals', 'Save a locked file', 'Play history', 'Undo', 'Redo', 'Present']);
export const stepName = label => KNOWN.has(label.trim()) ? label.trim() : 'a button';
// Where a fault is, never what it said: a message can quote a line of somebody's file.
export const faultName = error => {
  const at = String(error?.stack ?? '').match(/([\w-]+\.(?:mjs|js|html)):(\d+):(\d+)/), kind = String(error?.name ?? '');
  return (/^[A-Z][A-Za-z]{2,30}$/.test(kind) ? kind : 'Error') + (at ? ' at ' + at[1] + ':' + at[2] + ':' + at[3] : '');
};
export function deviceName(agent, wide, high) {
  const browser = [['Edg/', 'Edge'], ['Firefox/', 'Firefox'], ['SamsungBrowser/', 'Samsung Internet'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']].find(([key]) => agent.includes(key))?.[1] ?? 'Other browser';
  const system = /Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iPhone or iPad' : /Windows/.test(agent) ? 'Windows' : /Mac OS/.test(agent) ? 'Mac' : /Linux|CrOS/.test(agent) ? 'Linux' : 'Other system';
  // Only a rough size, so that a note does not single out one device.
  return browser + ', ' + system + ', ' + (wide < 600 ? 'phone size' : wide < 1100 ? 'tablet size' : 'computer size') + (high > wide ? ', upright' : '');
}
const words = (value, most) => typeof value === 'string' ? value.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, most) : '';
export const cleanNote = raw => {
  const kind = KINDS.includes(raw?.kind) ? raw.kind : '', ease = EASE.includes(raw?.ease) ? raw.ease : '', note = { date: typeof raw?.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(raw.date) ? raw.date : '', version: words(raw?.version, 30), page: words(raw?.page, 40), kind, ease, wanted: words(raw?.wanted, 1500), happened: words(raw?.happened, 1500), steps: words(raw?.steps, 900), device: words(raw?.device, 100) };
  return note.wanted || note.happened || note.ease ? note : null;
};
const FIELDS = ['date', 'version', 'page', 'kind', 'ease', 'wanted', 'happened', 'steps', 'device'];
export const notesTable = notes => ({ name: 'Feedback', columns: COLUMNS, rows: notes.map(n => FIELDS.map(f => n[f] || null)) });
export const noteText = n => COLUMNS.map((c, i) => n[FIELDS[i]] && c + ': ' + n[FIELDS[i]]).filter(Boolean).join('\n');
export function readNotes(table) {
  const at = COLUMNS.map(c => table.columns.findIndex(x => String(x).trim().toLowerCase() === c.toLowerCase()));
  if (at[2] < 0 || at[5] < 0 || at[6] < 0) throw new Error('This is not a file of feedback notes.');
  // A sheet program or our own export may put a mark before a sign such as "=".
  return table.rows.slice(0, 5000).map(row => cleanNote(Object.fromEntries(FIELDS.map((f, i) => [f, String(row[at[i]] ?? '').replace(/^'(?=\s*[=+\-@]|\t)/, '')])))).filter(Boolean);
}
// The same note sent twice counts once.
export const joinNotes = (...lists) => [...new Map(lists.flat().map(n => [JSON.stringify(n), n])).values()];
// Which page to work on first: the one where most people struggled. A share of two answers proves nothing, so counts are given.
export function sumNotes(notes) {
  const pages = new Map();
  for (const n of notes) { const p = pages.get(n.page || 'Not said') ?? { page: n.page || 'Not said', notes: 0, wrong: 0, hard: 0, rated: 0 }; p.notes++; p.wrong += n.kind === KINDS[0]; if (n.ease) { p.rated++; p.hard += EASE.indexOf(n.ease) < 2; } pages.set(p.page, p); }
  return [...pages.values()].sort((a, b) => b.wrong + b.hard - a.wrong - a.hard || b.notes - a.notes || a.page.localeCompare(b.page));
}
