// Shared by Aura's own pages: theme from the current Space, icons and small helpers.
const A = window.aura;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r = document) => r.querySelector(s);
const isMac = navigator.platform.startsWith('Mac');

async function applyTheme() {
  const t = await A.call('theme');
  if (!t) return;
  const r = document.documentElement.style;
  ['body', 'plate', 'key', 'keylit', 'keyhov', 'well', 'alu', 'ink', 'mute', 'line', 'accent', 'accent30', 'onaccent', 'pop', 'savebg', 'savefg', 'savehi'].forEach(k => t[k] && r.setProperty('--' + k, t[k]));
  document.documentElement.classList.toggle('lightmode', !!t.light);
  document.documentElement.classList.toggle('ts-normal', t.textSize === 'normal');
  document.documentElement.classList.toggle('ts-large', t.textSize === 'large');
}
applyTheme();
A.on(w => { if (w === 'theme') applyTheme(); });

const PATHS = {
  search: 'M11 4.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM20 20l-4.2-4.2',
  x: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  drop: 'M12 3.5c3.5 4.2 6 7.6 6 10.8a6 6 0 0 1-12 0c0-3.2 2.5-6.6 6-10.8z',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
  ext: 'M14.5 5.2h4.3v4.3M18.8 5.2L11 13M17 13.5v3.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3.5',
  library: 'M6 4.5h3.2a1.5 1.5 0 0 1 1.5 1.5v3.2a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 9.2V6A1.5 1.5 0 0 1 6 4.5zM14.8 4.5H18A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5h-3.2a1.5 1.5 0 0 1-1.5-1.5V6a1.5 1.5 0 0 1 1.5-1.5zM6 13.3h3.2a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18v-3.2a1.5 1.5 0 0 1 1.5-1.5z',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM12 7.5V12l3 2',
  download: 'M12 4.5v10.2M7.5 10.8L12 15.3l4.5-4.5M5.5 19.2h13',
  folder: 'M5 6.2h3.8l1.8 1.8H19a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.2a2 2 0 0 1 2-2z',
  trash: 'M5.5 7h13M10 7V5.4a.9.9 0 0 1 .9-.9h2.2a.9.9 0 0 1 .9.9V7M7.2 7l.9 10.5a1.6 1.6 0 0 0 1.6 1.5h4.6a1.6 1.6 0 0 0 1.6-1.5L16.8 7',
  copy: 'M10.5 8.5h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2',
  globe: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM3.5 12h17M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5s1.1-6.1 3.5-8.5z',
  info: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM12 11v5M12 7.8v.4',
  camera: 'M4 7.5h3l1.8-2.5h6.4L17 7.5h3V19H4zM12 9.8a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4z',
  plus: 'M12 5v14M5 12h14',
  play: 'M7 4.5v15l12.5-7.5z',
  reload: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4.2h-4.2',
  eye: 'M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
  key: 'M14.5 4a5.5 5.5 0 1 1-4.6 8.5L4 18.5V21h3v-2h2v-2h2l1.4-1.4A5.5 5.5 0 0 1 14.5 4zM16 8.5v.1',
  puzzle: 'M9 4.5h3.5a2 2 0 1 1 4 0H19V9a2 2 0 1 1 0 4v6.5h-4a2 2 0 1 0-4 0H5V15a2 2 0 1 0 0-4V4.5z',
  sparkles: 'M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6zM19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8z',
  sun: 'M12 16a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41',
  moon: 'M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.8 6.8 0 0 0 9.7 9.7z',
  dice: 'M7 4.5h10a2.5 2.5 0 0 1 2.5 2.5v10a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 17V7A2.5 2.5 0 0 1 7 4.5zM8.8 8a.8.8 0 1 0 0 1.6a.8.8 0 1 0 0-1.6zM12 11.2a.8.8 0 1 0 0 1.6a.8.8 0 1 0 0-1.6zM15.2 14.4a.8.8 0 1 0 0 1.6a.8.8 0 1 0 0-1.6z',
  heart: 'M12 20.3s-6.8-4.4-9-8.5C1.5 8.8 3.2 5.2 6.6 5.2c1.9 0 3.6 1 5.4 2.9 1.8-1.9 3.5-2.9 5.4-2.9 3.4 0 5.1 3.6 3.6 6.6-2.2 4.1-9 8.5-9 8.5z',
  arrowDown: 'M12 5v14M6.5 13.5L12 19l5.5-5.5'
};
function icon(n, size = 16) { return `<svg class="i" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${PATHS[n] || PATHS.globe}"/></svg>`; }

function ago(ts) {
  const d = new Date(ts), now = new Date();
  const m = Math.round((now - d) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  if (d.toDateString() === now.toDateString()) return 'today, ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'yesterday';
  return d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'short' }) + (d.getFullYear() !== now.getFullYear() ? ' ' + d.getFullYear() : '');
}
function bytes(n) { if (!n) return '0 KB'; const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1024 && i < 3) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 1 : 0) : n) + ' ' + u[i]; }
