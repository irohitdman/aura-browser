const p = new URLSearchParams(location.search);
const rawUrl = p.get('url') || '', code = Number(p.get('code')), desc = p.get('desc') || '';
const safeUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
let host = rawUrl; try { host = new URL(rawUrl).hostname; } catch (e) {}
const offline = [-106, -21, -130].includes(code) || !navigator.onLine;
const title = offline ? 'You’re offline' : code === -105 ? 'Can’t find ' + host : code === -102 ? host + ' refused to connect' : /CERT|SSL/.test(desc) ? 'This connection isn’t private' : 'Page didn’t load';
const body = offline ? 'Check your Wi‑Fi or network, then try again.' : code === -105 ? 'The address may be mistyped, or the site may be down.' : /CERT|SSL/.test(desc) ? 'The site’s certificate couldn’t be verified, so Aura stopped before sending anything.' : 'Something went wrong between Aura and the site.';
$('#b').innerHTML = `${icon(offline ? 'globe' : 'info', 28)}<h1>${esc(title)}</h1><p>${esc(body)}</p><code>${esc(desc)} (${code})</code>${safeUrl ? `<div class="row"><button class="btn pri" id="retry">${icon('reload', 14)}Try again</button></div>` : ''}`;
document.title = title;
if (safeUrl) {
  $('#retry').onclick = () => { location.href = safeUrl; };
  addEventListener('online', () => { location.href = safeUrl; });
}
