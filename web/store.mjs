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
async function run(mode, task) {
  const db = await database();
  return new Promise((resolve, reject) => {
    // "strict" waits for the disk, so a power cut cannot undo a finished save.
    const change = db.transaction('builder', mode, { durability: 'strict' }), out = task(change.objectStore('builder'));
    change.oncomplete = () => resolve(out?.result);
    change.onerror = change.onabort = () => reject(change.error);
  });
}
export const readKey = key => run('readonly', store => store.get(key));
export const writeKey = (key, value) => run('readwrite', store => value === null ? store.delete(key) : store.put(value, key));

// Media is stored apart from the slides, so moving a text box does not rewrite a video.
const stored = new Set();
let last = Promise.resolve();
// Saves run one after another, because each one needs to know which media the one before it kept.
export const saveLocal = project => last = last.catch(() => {}).then(() => save(project));
async function save(project) {
  const media = Object.fromEntries(Object.entries(project.media));
  await run('readwrite', store => {
    for (const id of Object.keys(media)) if (!stored.has(id)) store.put(media[id], 'media/' + id);
    for (const id of stored) if (!media[id]) store.delete('media/' + id);
    store.put({ ...project, media: Object.keys(media) }, 'project');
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
  let owner = false, timer = 0, next = null;
  const k = { note: '', tell: () => {},
    async open(read) {
      if (!globalThis.indexedDB || !navigator.locks) { k.note = 'This browser cannot keep your figures. Download a file before you close the page.'; return null; }
      await new Promise(done => navigator.locks.request('open-knots-' + name, { ifAvailable: true }, lock => { owner = Boolean(lock); done(); return lock && new Promise(() => {}); }));
      if (!owner) { k.note = title + ' is open in another tab. Changes here are not kept.'; return null; }
      try { const text = await readKey(name); k.note = text ? 'Kept on this device' : ''; return text ? read(text) : null; }
      catch { owner = false; k.note = 'The kept copy could not be opened, so it was left alone and changes here are not kept. Download a file instead.'; return null; }
    },
    again: async read => { const text = owner && await readKey(name).catch(() => null); return text ? read(text) : null; },
    later(value) { next = value; if (owner) k.note = 'Keeping…'; k.tell(); clearTimeout(timer); timer = setTimeout(k.now, 400); },
    async now() {
      clearTimeout(timer); timer = 0;
      if (!owner || !next) return;
      const make = next; next = null;
      try { await writeKey(name, make()); k.note = 'Kept on this device'; } catch { k.note = 'Could not be kept on this device. Download a file.'; }
      k.tell();
    },
    async forget() { clearTimeout(timer); timer = 0; next = null; if (owner) { await writeKey(name, null); k.note = ''; } },
  };
  if (globalThis.document) for (const [target, type] of [[document, 'visibilitychange'], [globalThis, 'pagehide']]) target.addEventListener(type, () => { if (next) k.now(); });
  return k;
}
