// Runs in every tab. Aura's own pages (aura://) get the Aura API.
// Websites get only the password bridge, which the main process checks against the frame's real origin.
const { contextBridge, ipcRenderer } = require('electron');

addEventListener('mouseup', () => ipcRenderer.send('web:mouseup'), true);

if (location.protocol === 'aura:') {
  contextBridge.exposeInMainWorld('aura', {
    call: (type, arg) => ipcRenderer.invoke('aura', type, arg),
    on: (fn) => ipcRenderer.on('aura:changed', (_e, what) => fn(what))
  });
} else if (location.protocol === 'https:' || location.protocol === 'http:') {
  // ---- Passwords: offer to save on sign-in, fill when we know the site ----
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const userField = (pw) => {
    const scope = pw.form || document;
    const inputs = [...scope.querySelectorAll('input')].filter(i => visible(i) && /^(text|email|tel|)$/.test(i.type) && i !== pw);
    const before = inputs.filter(i => i.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING);
    const pick = before.find(i => /user|email|login|name|account/i.test(i.name + i.id + i.autocomplete)) || before[before.length - 1] || inputs[0];
    return pick || null;
  };
  let lastUser = '';
  const offer = (pw) => {
    if (!pw || !pw.value || pw.value.length < 3 || /new-password/.test(pw.autocomplete || '')) return;
    const u = userField(pw);
    const username = (u && u.value) || lastUser || '';
    ipcRenderer.send('web:pw-offer', { username, password: pw.value });
  };
  const findPw = (root) => [...(root || document).querySelectorAll('input[type=password]')].filter(visible);
  document.addEventListener('input', (e) => { const t = e.target; if (t && t.tagName === 'INPUT' && t.type !== 'password' && /user|email|login/i.test(t.name + t.id + t.autocomplete + t.type)) lastUser = t.value; }, true);
  document.addEventListener('submit', (e) => { const pw = findPw(e.target)[0]; if (pw) offer(pw); }, true);
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('button,input[type=submit],[role=button]');
    if (!b) return;
    const pw = findPw(b.form || document).find(p => p.value);
    if (pw) setTimeout(() => offer(pw), 0);
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.type === 'password') offer(e.target); }, true);

  const setVal = (el, v) => {
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    proto.set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  let pwMeta = null, pwMetaPromise = null, pwPill = null, pwTarget = null, filled = false;
  const hidePwPill = () => { if (pwPill) pwPill.style.display = 'none'; };
  const ensurePwPill = () => {
    if (pwPill) return pwPill;
    const host = document.createElement('div');
    host.id = '__aura-pw-host';
    host.style.cssText = 'position:fixed;z-index:2147483647;display:none;pointer-events:auto;';
    const shadow = host.attachShadow({ mode: 'closed' });
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = 'display:flex;align-items:center;gap:6px;height:30px;padding:0 11px;border-radius:9px;background:#141414;border:1px solid #2E2E2E;box-shadow:0 10px 26px rgba(0,0,0,.45);font:500 12px -apple-system,BlinkMacSystemFont,sans-serif;color:#F2F2F2;cursor:pointer;white-space:nowrap;';
    const ico = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ico.setAttribute('viewBox', '0 0 24 24');
    ico.setAttribute('width', '13');
    ico.setAttribute('height', '13');
    ico.setAttribute('fill', 'none');
    ico.setAttribute('stroke', '#9EB8D9');
    ico.setAttribute('stroke-width', '1.8');
    ico.setAttribute('stroke-linecap', 'round');
    ico.setAttribute('stroke-linejoin', 'round');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M14.5 4a5.5 5.5 0 1 1-4.6 8.5L4 18.5V21h3v-2h2v-2h2l1.4-1.4A5.5 5.5 0 0 1 14.5 4zM16 8.5v.1');
    ico.appendChild(path);
    const label = document.createElement('span');
    label.textContent = 'Fill saved password';
    btn.appendChild(ico);
    btn.appendChild(label);
    host.addEventListener('aura-meta', (ev) => {
      const m = (ev && ev.detail) || {};
      label.textContent = m.requireAuth === false ? 'Fill saved password' : 'Fill saved password · Touch ID';
    });
    btn.addEventListener('mouseenter', () => { btn.style.background = '#242424'; });
    btn.addEventListener('mouseleave', () => { btn.style.background = '#141414'; });
    btn.addEventListener('mousedown', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const pw = pwTarget && document.contains(pwTarget) ? pwTarget : findPw()[0];
      if (!pw) { hidePwPill(); return; }
      const creds = await ipcRenderer.invoke('web:pw-get');
      if (!creds || !creds.length) { hidePwPill(); return; }
      const c = creds[0];
      const u = userField(pw);
      if (u && !u.value && c.username) setVal(u, c.username);
      if (!pw.value) setVal(pw, c.password);
      filled = true;
      hidePwPill();
    });
    shadow.appendChild(btn);
    (document.body || document.documentElement).appendChild(host);
    pwPill = host;
    return host;
  };
  const showPwPill = (anchor, pw, meta) => {
    if (filled || !anchor || !pw || location.protocol !== 'https:') return;
    pwTarget = pw;
    const el = ensurePwPill();
    const r = anchor.getBoundingClientRect();
    if (!r || (!r.width && !r.height)) return;
    el.dispatchEvent(new CustomEvent('aura-meta', { detail: meta }));
    const top = Math.min(window.innerHeight - 38, r.bottom + 6);
    const left = Math.max(8, Math.min(window.innerWidth - 220, r.left));
    el.style.top = Math.round(top) + 'px';
    el.style.left = Math.round(left) + 'px';
    el.style.display = 'block';
  };
  const onFieldGesture = async (e) => {
    if (filled || !e.isTrusted || location.protocol !== 'https:') return;
    const t = e.target;
    if (!t || t.tagName !== 'INPUT') return;
    const pw = findPw()[0];
    if (!pw) return;
    if (t !== pw && t !== userField(pw)) return;
    if (!pwMeta) {
      if (!pwMetaPromise) pwMetaPromise = ipcRenderer.invoke('web:pw-has').catch(() => ({ has: false }));
      pwMeta = await pwMetaPromise;
    }
    if (!pwMeta || !pwMeta.has) return;
    showPwPill(t, pw, pwMeta);
  };
  document.addEventListener('focusin', onFieldGesture, true);
  document.addEventListener('click', onFieldGesture, true);
  document.addEventListener('mousedown', (e) => { if (pwPill && e.target !== pwPill) hidePwPill(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hidePwPill(); }, true);
  window.addEventListener('scroll', hidePwPill, true);

  // ---- Floating selection toolbar: Explain / Summarize / Translate ----
  let selPill = null, selText = '';
  const ensureSelPill = () => {
    if (selPill) return selPill;
    const host = document.createElement('div');
    host.id = '__aura-selection-host';
    host.style.cssText = 'position:fixed;z-index:2147483647;display:none;pointer-events:auto;';
    const shadow = host.attachShadow({ mode: 'closed' });
    const bar = document.createElement('div');
    bar.style.cssText = 'display:flex;align-items:center;gap:2px;padding:4px;border-radius:10px;background:#141414;border:1px solid #2A2A2A;box-shadow:0 12px 32px rgba(0,0,0,.55);font:500 12px -apple-system,BlinkMacSystemFont,sans-serif;color:#F2F2F2;user-select:none;';
    const badge = document.createElement('span');
    badge.textContent = '✦';
    badge.style.cssText = 'color:#9EB8D9;padding:0 5px 0 7px;font-size:12px;';
    bar.appendChild(badge);
    for (const [action, label] of [['explain', 'Explain'], ['summarize', 'Summarize'], ['translate', 'Translate']]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.style.cssText = 'height:26px;padding:0 9px;border-radius:7px;border:0;background:transparent;color:#F2F2F2;font:inherit;font-weight:500;cursor:pointer;';
      btn.addEventListener('mouseenter', () => { btn.style.background = '#262626'; });
      btn.addEventListener('mouseleave', () => { btn.style.background = 'transparent'; });
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (selText) {
          ipcRenderer.send('web:aura-selection', { action, text: selText });
          host.style.display = 'none';
        }
      });
      bar.appendChild(btn);
    }
    shadow.appendChild(bar);
    (document.body || document.documentElement).appendChild(host);
    selPill = host;
    return host;
  };
  const updateSelPill = () => {
    const sel = window.getSelection();
    const txt = sel ? sel.toString().trim() : '';
    if (txt.length < 3 || !sel.rangeCount) {
      if (selPill) selPill.style.display = 'none';
      return;
    }
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (!r || (r.width === 0 && r.height === 0)) return;
    selText = txt.slice(0, 1200);
    const el = ensureSelPill();
    el.style.display = 'block';
    const top = r.top > 44 ? r.top - 40 : r.bottom + 8;
    const left = Math.max(8, Math.min(window.innerWidth - 260, r.left));
    el.style.top = Math.round(top) + 'px';
    el.style.left = Math.round(left) + 'px';
  };
  document.addEventListener('mouseup', () => setTimeout(updateSelPill, 20), true);
  document.addEventListener('keyup', () => setTimeout(updateSelPill, 20), true);
  document.addEventListener('mousedown', (e) => {
    if (selPill && e.target !== selPill) selPill.style.display = 'none';
  }, true);
}
