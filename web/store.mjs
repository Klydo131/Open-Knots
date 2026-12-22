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
