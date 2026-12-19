export function chartCanvas(series, title, context, { compact = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'chart';
  canvas.width = 1020;
  canvas.height = compact ? 310 : 410;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', title + '. ' + series.map(point =>
    point.label + ': ' + point.value + (point.approved ? ' approved' : ' in review')).join(', '));
  const pen = canvas.getContext('2d');
  const font = '"Instrument Sans", "Segoe UI", sans-serif';
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  if (!compact) {
    pen.fillStyle = '#171e2e';
    pen.font = 'bold 28px ' + font;
    pen.fillText(title, 56, 40);
    pen.fillStyle = '#515c70';
    pen.font = '19px ' + font;
    pen.fillText(context, 56, 69);
  }
  if (!series.length) {
    pen.fillStyle = '#515c70';
    pen.font = '24px ' + font;
    pen.textAlign = 'center';
    pen.fillText('No register counts for this metric yet.', canvas.width / 2, canvas.height / 2);
    return canvas;
  }

  const left = 68;
  const right = 990;
  const top = compact ? 28 : 108;
  const bottom = canvas.height - 65;
  const max = Math.max(4, Math.ceil(Math.max(...series.map(point => point.value)) / 4) * 4);
  const column = (right - left) / series.length;
  const bar = Math.min(118, column * 0.46);
  const barFill = pen.createLinearGradient(0, top, 0, bottom);
  barFill.addColorStop(0, '#375bb1');
  barFill.addColorStop(1, '#5578c4');
  pen.font = '19px ' + font;
  pen.textAlign = 'right';
  for (let step = 0; step <= 4; step++) {
    const y = bottom - (bottom - top) * step / 4;
    pen.strokeStyle = step ? '#e7eaf1' : '#cdd4e3';
    pen.beginPath();
    pen.moveTo(left, y);
    pen.lineTo(right, y);
    pen.stroke();
    pen.fillStyle = '#515c70';
    pen.fillText(String(max * step / 4), left - 12, y + 6, 47);
  }
  pen.textAlign = 'center';
  for (const [index, point] of series.entries()) {
    const center = left + column * (index + 0.5);
    const height = (bottom - top) * point.value / max;
    pen.fillStyle = point.approved ? barFill : '#a7b8df';
    if (height) {
      pen.beginPath();
      pen.roundRect(center - bar / 2, bottom - height, bar, height, [Math.min(10, height / 2), Math.min(10, height / 2), 0, 0]);
      pen.fill();
    }
    pen.fillStyle = '#21365e';
    pen.font = 'bold 23px ' + font;
    pen.fillText(String(point.value), center, bottom - height - 9, column - 6);
    pen.fillStyle = '#4c5a72';
    pen.font = '20px ' + font;
    pen.fillText(point.label, center, bottom + 26, column - 6);
    pen.font = '17px ' + font;
    pen.fillText(point.approved ? 'Approved' : 'In review', center, bottom + 49, column - 6);
  }
  return canvas;
}
