// How calm the app looks and moves, and the small mark that every download carries.
// The two choices stay in this browser. A device that asks for less motion always gets still pictures.
const KEY = 'open-knots-comfort', CHOICES = { motion: { full: 'Full', gentle: 'Gentle', still: 'Still' }, colors: { bright: 'Bright', soft: 'Soft' } };
const chosen = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
export function useComfort(now = chosen()) {
  for (const [name, choices] of Object.entries(CHOICES)) document.documentElement.dataset[name] = Object.hasOwn(choices, now[name]) ? now[name] : Object.keys(choices)[0];
}
export const calm = () => document.documentElement.dataset.motion === 'still' || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const pace = () => document.documentElement.dataset.motion === 'gentle' ? 1.8 : 1;

export function comfort({ element, button }) {
  const dialog = element('dialog', 'ask comfort'), now = document.documentElement.dataset;
  const pick = (name, title, note) => {
    const set = element('div', 'comfort-row');
    for (const [value, label] of Object.entries(CHOICES[name])) {
      const input = Object.assign(element('input'), { type: 'radio', name: 'comfort-' + name, value, checked: now[name] === value });
      input.onchange = () => { useComfort({ ...now, [name]: value }); try { localStorage.setItem(KEY, JSON.stringify({ motion: now.motion, colors: now.colors })); } catch { /* It still counts until the page closes. */ } };
      set.append(element('label', '', input, element('span', '', label)));
    }
    return element('fieldset', 'comfort-choice', element('legend', '', title), set, element('p', 'hint', note));
  };
  dialog.setAttribute('aria-label', 'Comfort');
  dialog.append(element('div', 'panel-body builder', element('h2', '', 'Easier on the eyes'),
    pick('motion', 'Movement', 'Gentle slows things down and fades instead of sliding. Still stops movement everywhere, also in a presentation.'),
    pick('colors', 'Colors', 'Soft makes white warmer and strong colors quieter. Files you download keep their own colors.'),
    element('p', 'hint', 'For larger letters, press Ctrl and + (on a Mac, Command and +).'), button('Done', () => dialog.close(), true)));
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

// Two knotted loops, as in the app's own header.
export const MARK = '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';
export const MADE = 'Made with Open Knots';
export const markSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="10" fill="#2b45e0"/><g fill="none" stroke="#d9e7ff" stroke-width="1.5"><rect x="8.75" y="7.15" width="10.5" height="14.5" rx="5.25" transform="rotate(43 14 14.4)"/><rect x="12.75" y="10.75" width="10.5" height="14.5" rx="5.25" transform="rotate(43 18 18)"/></g></svg>';
export function madeWith() {
  const node = document.createElement('p');
  node.className = 'made-with';
  node.append(document.importNode(new DOMParser().parseFromString(markSvg, 'image/svg+xml').documentElement, true), MADE);
  return node;
}
// Every file says where it came from, also when the title is the user's own.
export const fileNamed = name => /open.?knots/i.test(name) ? name : 'Open-Knots-' + name;
// The mark sits in the bottom right corner of a picture, small enough to leave the figures alone.
export async function stamped(canvas) {
  // Not as a data address, which the app's own safety rules refuse.
  const image = await createImageBitmap(new Blob([Uint8Array.from(atob(MARK), c => c.charCodeAt(0))], { type: 'image/png' }));
  const out = document.createElement('canvas'), ctx = out.getContext('2d'), size = Math.round(canvas.width * .02), edge = Math.round(size * .5);
  out.width = canvas.width; out.height = canvas.height;
  ctx.drawImage(canvas, 0, 0);
  ctx.drawImage(image, out.width - size - edge, out.height - size - edge, size, size);
  return out;
}
