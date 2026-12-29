// Keeps the Builder's project safe in two places: this browser's own storage, and, when the
// person picks one, a file inside their Google Drive, OneDrive, Dropbox or iCloud folder.
// The cloud provider's own app uploads that file. Open Knots makes no network request.
let opening;
const database = () => opening ??= new Promise((resolve, reject) => {
  const request = indexedDB.open('open-knots', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('builder');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => { opening = null; reject(request.error); };
});
// Set when another tab replaces, moves or removes the work that this page holds, or when somebody chose to leave without it. Nothing is written from here after that.
let shut = false;
export const abandon = () => { shut = true; };
export const abandoned = () => shut;
async function run(mode, task) {
  if (shut && mode === 'readwrite') return new Promise(() => {});
  const db = await database();
  return new Promise((resolve, reject) => {
    // "strict" waits for the disk, so a power cut cannot undo a finished save.
    const change = db.transaction('builder', mode, { durability: 'strict' }), out = task(change.objectStore('builder'));
    change.oncomplete = () => resolve(out?.result);
    change.onerror = change.onabort = () => reject(change.error);
  });
}
// Whoever is signed in has a place of their own here. Figures, words and pictures in it are encrypted with a key that only the password opens.
// What the browser itself must be able to use, such as the link to a connected file or folder, cannot be encrypted, so its name stays readable.
let vault = null;
export const useVault = next => { vault = next; };
export const place = (key, v = vault) => v ? 'account/' + v.id + '/' + key : key;
const FIGURES = /^(church|territory|reports|feedback|project|damaged|mailbox|sendto|people|boardview|decisions|private|public|media\/.+)$/;
// The place is part of the lock, so one sealed thing cannot be put where another one stood.
async function seal(key, value, v = vault) {
  // A link to a file cannot be sealed, so no figures may stand beside it.
  if (value && key === 'links') value = Object.fromEntries(Object.entries(value).map(([id, { given, ...link }]) => [id, link]));
  if (!v || value === null || value === undefined || !FIGURES.test(key)) return value;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, sealed: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(place(key, v)) }, v.vault, new TextEncoder().encode(JSON.stringify(value)))) };
}
async function unseal(key, value, v = vault) {
  if (!v || !value || !FIGURES.test(key)) return value;
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: value.iv, additionalData: new TextEncoder().encode(place(key, v)) }, v.vault, value.sealed)));
}
export const readKey = async (key, v = vault) => unseal(key, await run('readonly', store => store.get(place(key, v))), v);
// What can point to a person is never kept without an account, whatever page asks for it.
const ONLY_LOCKED = new Set(['private', 'public']);
export async function writeKey(key, value, v = vault) {
  if (ONLY_LOCKED.has(key) && !v && value !== null) throw new Error('Private figures are kept only with an account.');
  const kept = await seal(key, value, v);
  return run('readwrite', store => value === null ? store.delete(place(key, v)) : store.put(kept, place(key, v)));
}
// The accounts on this device. Their secrets are locked, so this list can be read before anybody signs in.
export const accounts = async () => globalThis.indexedDB ? await readKey('accounts', null).catch(() => null) ?? [] : [];
export const keepAccounts = change => run('readwrite', store => { const asked = store.get('accounts'); asked.onsuccess = () => store.put(change(asked.result ?? []), 'accounts'); });
const names = async v => (await run('readonly', store => store.getAllKeys())).filter(key => v ? key.startsWith(place('', v)) : key !== 'accounts' && !key.startsWith('account/')).map(key => key.slice(place('', v).length));
export const holdsWork = async v => (await names(v)).some(key => FIGURES.test(key));
// Moves what was kept without an account. Nothing is taken away before all of it stands in its new place.
export async function moveIn(v) {
  const keys = await names(null), next = [];
  for (const key of keys) {
    let value = await readKey(key, null);
    // What was open on the board used to stand beside the link to its folder.
    if (key === 'board' && value?.org !== undefined) { const { org, shown, own, ...link } = value; next.push(['boardview', await seal('boardview', { org, shown, own }, v)]); value = link; }
    next.push([key, await seal(key, value, v)]);
  }
  await run('readwrite', store => { for (const [key, value] of next) { store.put(value, place(key, v)); store.delete(key); } });
}
export async function emptyAccount(v) {
  const keys = await names(v);
  await run('readwrite', store => { for (const key of keys) store.delete(place(key, v)); });
}
// Only sealed things leave this way, exactly as they are kept. Whoever carries the file cannot read them.
export async function sealedWork(v) {
  const out = [];
  for (const key of await names(v)) if (FIGURES.test(key)) out.push({ key, ...await run('readonly', store => store.get(place(key, v))) });
  return out;
}
// What somebody without the password finds when they look into the browser's storage: how many things, whether every one is sealed, and a piece of one.
export async function outsideView(v) {
  const all = await names(v), get = key => run('readonly', store => store.get(place(key, v))), found = await Promise.all(all.filter(key => FIGURES.test(key)).map(get)), sealed = found.filter(x => x?.sealed && x.iv && Object.keys(x).length === 2);
  // Connected files and folders cannot be sealed, so their names are told.
  const open = (await Promise.all(all.filter(key => !FIGURES.test(key)).map(get))).flatMap(x => x?.handle ? [x] : Object.values(x ?? {})).map(x => x?.handle?.name).filter(Boolean);
  return { open: [...new Set(open)], count: found.length, sealed: sealed.length, piece: sealed.length ? Array.from(new Uint8Array(sealed[0].sealed).subarray(0, 24), n => n.toString(16).padStart(2, '0')).join(' ') : '' };
}
export async function bringWork(v, kept) {
  // Everything is opened once before anything here is replaced.
  for (const { key, iv, sealed } of kept) { if (!FIGURES.test(key)) throw new Error('This account file is damaged.'); await unseal(key, { iv, sealed }, v).catch(() => { throw new Error('The work in this account file is damaged.'); }); }
  const old = (await names(v)).filter(key => FIGURES.test(key));
  await run('readwrite', store => { for (const key of old) store.delete(place(key, v)); for (const { key, iv, sealed } of kept) store.put({ iv, sealed }, place(key, v)); });
}
// Everything that still waits to be saved, before somebody signs out.
export const waiting = new Set();
// False when something could not be kept.
export const settle = async () => { let all = true; if (shut) return all; for (const save of waiting) if (await save() === false) all = false; await last.catch(() => {}); return all; };

// Media is stored apart from the slides, so moving a text box does not rewrite a video.
const stored = new Set();
let last = Promise.resolve();
// Saves run one after another, because each one needs to know which media the one before it kept.
export const saveLocal = project => last = last.catch(() => {}).then(() => save(project));
async function save(project) {
  const media = Object.fromEntries(Object.entries(project.media));
  // Sealing takes a moment, and the database does not wait, so it is done first.
  const fresh = [], head = await seal('project', { ...project, media: Object.keys(media) });
  for (const id of Object.keys(media)) if (!stored.has(id)) fresh.push(['media/' + id, await seal('media/' + id, media[id])]);
  await run('readwrite', store => {
    for (const [key, value] of fresh) store.put(value, place(key));
    for (const id of stored) if (!media[id]) store.delete(place('media/' + id));
    store.put(head, place('project'));
  });
  stored.clear();
  for (const id of Object.keys(media)) stored.add(id);
}
export async function loadLocal() {
  const project = await readKey('project');
  if (!project) return null;
  const media = {};
  for (const id of project.media) { media[id] = await readKey('media/' + id); stored.add(id); }
  return { ...project, media };
}

// Browsers may clear a site's storage when the disk is nearly full, unless the site asked to keep it.
// Null means this browser has no way to ask.
export const askToKeep = async () => navigator.storage?.persist ? await navigator.storage.persisted() || await navigator.storage.persist() : null;

export const cloudSupported = () => 'showSaveFilePicker' in globalThis;
// A file changed since we last read or wrote it was edited elsewhere, and is never overwritten silently.
export async function writeFile(target, content, force = false) {
  if (!force && target.seen !== undefined && (await target.handle.getFile()).lastModified !== target.seen) return false;
  const out = await target.handle.createWritable();
  await out.write(content);
  await out.close();
  target.seen = (await target.handle.getFile()).lastModified;
  return true;
}

// Keeps one page's figures on this device. One tab owns them, so two tabs cannot overwrite each other. A sample is never handed to it.
export function keeper(name, title) {
  let owner = false, mine = false, timer = 0, next = null, busy = 0, running = Promise.resolve();
  // A page from a file shares its storage with every other page from a file.
  const kept = () => vault ? 'Kept on this device, encrypted for your account' : globalThis.location?.protocol === 'file:' ? 'Kept in this browser. Another HTML file opened here could read it, so sign in or use the installed app for real figures.' : 'Kept on this device';
  const k = { note: '', tell: () => {},
    async open(read) {
      if (!globalThis.indexedDB || !navigator.locks) { k.note = 'This browser cannot keep your figures. Download a file before you close the page.'; return null; }
      await new Promise(done => navigator.locks.request('open-knots-' + place(name), { ifAvailable: true }, lock => { owner = mine = Boolean(lock); done(); return lock && new Promise(() => {}); }));
      if (!owner) { k.note = title + ' is open in another tab. Changes here are not kept.'; return null; }
      try { const text = await readKey(name); k.note = text ? kept() : ''; return text ? read(text) : null; }
      catch { owner = false; k.note = 'The kept copy could not be opened, so it was left alone and changes here are not kept. Download a file instead.'; return null; }
    },
    again: async read => { const text = owner && await readKey(name).catch(() => null); return text ? read(text) : null; },
    later(value) { next = value; if (owner) k.note = 'Keeping…'; k.tell(); timer ||= setTimeout(k.now, 400); },
    // One save after another. Whoever waits for this knows that the last change is kept, or that it still stands in "next".
    now() {
      clearTimeout(timer); timer = 0;
      if (!owner || !next) return running;
      const make = next, write = async () => {
        try { await writeKey(name, make()); k.note = kept(); } catch { next ??= make; k.note = 'Could not be kept on this device. Download a file.'; }
        busy--;
        k.tell();
      };
      next = null;
      return running = busy++ ? running.then(write) : write();
    },
    // Also removes a copy that could not be read. Another tab's figures are not touched, and the person is told.
    async forget() {
      await running; clearTimeout(timer); timer = 0; next = null;
      if (!globalThis.indexedDB || !navigator.locks) return;
      if (!mine) throw new Error(title + ' is open in another tab, so the figures kept on this device are still there. Clear them in that tab.');
      await writeKey(name, null); owner = true; k.note = '';
    },
  };
  waiting.add(async () => { await k.now(); return !(owner && next); });
  if (globalThis.document) for (const [target, type] of [[document, 'visibilitychange'], [globalThis, 'pagehide']]) target.addEventListener(type, () => { if (next) k.now(); });
  globalThis.document && addEventListener('beforeunload', event => { if (!shut && owner && (next || busy)) { event.preventDefault(); if (next) k.now(); } });
  return k;
}
