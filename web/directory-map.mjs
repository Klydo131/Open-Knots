import { philippines } from './philippines.mjs';

// Address-derived office points from the General Conference Adventist Directory.
// Both identifiers must match the current OrgMast structure before a point is shown.
export const officeLocations = [
  { id: 54621, code: 'CAVE', lat: 14.2029, lon: 120.9881, offset: [-42, -30], updated: '2025-11-09' },
  { id: 13073, code: 'SCLM', lat: 14.0552, lon: 121.3298, offset: [39, -9], updated: '2024-12-16' },
  { id: 13078, code: 'SLZM', lat: 13.1383, lon: 123.7409, offset: [36, 12], updated: '2024-12-16' },
  { id: 20952, code: 'PAWA', lat: 9.8923, lon: 118.6811, offset: [-36, 6], updated: '2025-12-04' },
  { id: 13386, code: 'CVSC', lat: 10.2729, lon: 123.8429, offset: [35, 5], updated: '2025-12-01' },
  { id: 13113, code: 'SMDM', lat: 6.1602, lon: 125.1505, offset: [35, -3], updated: '2025-12-17' },
];

export function mappedOffices(organizations) {
  const byId = new Map(organizations.map(item => [item.id, item]));
  return officeLocations.flatMap(location => {
    const item = byId.get(location.id);
    return item?.code === location.code ? [{ ...item, ...location }] : [];
  });
}

export function officeMap(offices, selectedId, onSelect) {
  const canvas = document.createElement('canvas');
  canvas.className = 'directory-map';
  canvas.width = 620;
  canvas.height = 540;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Philippines map. ' + (offices.length
    ? 'Numbered office locations correspond to the office list.'
    : 'Office locations appear after the directory loads.'));
  const pen = canvas.getContext('2d');
  if (!pen) return canvas;

  const point = (lon, lat) => [310 + (lon - 122.1) * 29, 270 - (lat - 12.6) * 30];
  const water = pen.createLinearGradient(0, 0, 620, 540);
  water.addColorStop(0, '#edf4fc');
  water.addColorStop(1, '#d6e7f1');
  pen.fillStyle = water;
  pen.fillRect(0, 0, 620, 540);
  pen.strokeStyle = '#c4d9e7';
  pen.lineWidth = 1;
  pen.beginPath();
  for (let lon = 114; lon <= 130; lon += 2) {
    pen.moveTo(...point(lon, 22));
    pen.lineTo(...point(lon, 3));
  }
  for (let lat = 4; lat <= 22; lat += 2) {
    pen.moveTo(...point(111, lat));
    pen.lineTo(...point(133, lat));
  }
  pen.stroke();

  pen.fillStyle = '#fcfdfd';
  pen.strokeStyle = '#7c9ab0';
  pen.lineWidth = 1.3;
  for (const polygon of philippines) {
    pen.beginPath();
    for (const ring of polygon) {
      pen.moveTo(...point(...ring[0]));
      for (const coordinate of ring.slice(1)) pen.lineTo(...point(...coordinate));
      pen.closePath();
    }
    pen.fill('evenodd');
    pen.stroke();
  }

  pen.font = '700 22px "Segoe UI", sans-serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  for (const [index, office] of offices.entries()) {
    const [x, y] = point(office.lon, office.lat);
    const [dx, dy] = office.offset;
    const active = selectedId === office.id;
    pen.strokeStyle = '#304b9b';
    pen.lineWidth = active ? 3 : 1.5;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + dx, y + dy);
    pen.stroke();
    pen.fillStyle = '#304b9b';
    pen.beginPath();
    pen.arc(x, y, active ? 5 : 3, 0, Math.PI * 2);
    pen.fill();
    pen.beginPath();
    pen.arc(x + dx, y + dy, active ? 18 : 15, 0, Math.PI * 2);
    pen.fillStyle = active ? '#203678' : '#ffffff';
    pen.fill();
    pen.stroke();
    pen.fillStyle = active ? '#ffffff' : '#203678';
    pen.fillText(String(index + 1), x + dx, y + dy + 1);
  }
  if (offices.length) {
    canvas.classList.add('has-offices');
    canvas.addEventListener('click', event => {
      const box = canvas.getBoundingClientRect();
      const scale = box.width / canvas.width;
      const marker = offices.find(office => {
        const [x, y] = point(office.lon, office.lat);
        const [dx, dy] = office.offset;
        return Math.hypot(event.clientX - box.left - (x + dx) * scale,
          event.clientY - box.top - (y + dy) * scale) <= Math.max(14, 19 * scale);
      });
      if (marker) onSelect(marker.id);
    });
  }
  return canvas;
}
