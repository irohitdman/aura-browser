// Settings: general, Spaces, passwords, extensions, privacy and shortcuts.
/* global A, esc, icon, $, isMac, ago */
const SECTIONS = [['general', 'General'], ['ai', 'Aura AI'], ['spaces', 'Spaces'], ['history', 'History'], ['passwords', 'Passwords'], ['extensions', 'Extensions'], ['privacy', 'Privacy'], ['shortcuts', 'Shortcuts'], ['feedback', 'Help & Feedback'], ['about', 'About Aura']];
const AI_DEFAULTS = {
  gemini: { model: 'gemini-3-flash-preview', models: ['gemini-3-flash-preview', 'gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-2.5-pro'], keyUrl: 'https://aistudio.google.com/apikey', label: 'Google AI Studio' },
  openai: { model: 'gpt-4o-mini', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'o3-mini'], keyUrl: 'https://platform.openai.com/api-keys', label: 'OpenAI Platform' },
  anthropic: { model: 'claude-sonnet-4-20250514', models: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-20250219', 'claude-3-5-haiku-20241022'], keyUrl: 'https://console.anthropic.com/settings/keys', label: 'Anthropic Console' }
};
const SPACE_PATHS = {
  home: 'M4.5 11L12 4.5l7.5 6.5M6.5 9.5v10h11v-10', briefcase: 'M4 8h16v11H4zM9 8V5.5h6V8M4 13h16',
  compass: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM15.5 8.5l-2 5-5 2 2-5z', star: 'M12 4l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z'
};
let S = null, pw = [], pwLocked = false, pwCount = 0, exts = [], hist = [], histQ = '', revealed = {}, pwTimers = {}, extDraft = '', extBusy = false, extMsg = null, aiDraft = null, aiShowKey = false, aiBusy = false, aiMsg = null, aiModelsByProv = {}, aiModelsBusy = false;

async function fetchAiModels() {
  const ai = aiDraft || (S && S.settings && S.settings.ai) || { provider: 'gemini', apiKey: '' };
  const prov = ai.provider || 'gemini';
  aiModelsBusy = true;
  draw();
  try {
    const res = await A.call('ai:models', { ai: { provider: prov, apiKey: ai.apiKey } });
    if (res && Array.isArray(res.models) && res.models.length) {
      aiModelsByProv[prov] = res.models;
    }
  } catch (_) {}
  aiModelsBusy = false;
  draw();
}

async function load() {
  S = await A.call('settings:get');
  if (!aiDraft) aiDraft = Object.assign({ provider: 'gemini', model: '', apiKey: '', translateTo: 'English' }, (S && S.settings && S.settings.ai) || {});
  const pwRes = await A.call('pw:list');
  if (pwRes && Array.isArray(pwRes.items)) {
    pwLocked = !!pwRes.locked;
    pwCount = pwRes.count || pwRes.items.length;
    pw = pwRes.items;
  } else {
    pwLocked = false;
    pw = Array.isArray(pwRes) ? pwRes : [];
    pwCount = pw.length;
  }
  exts = await A.call('ext:list') || [];
  hist = await A.call('hist:query', { q: histQ, limit: 80 }) || [];
  draw();
  if (aiDraft && aiDraft.apiKey && !aiModelsByProv[aiDraft.provider]) fetchAiModels();
}
const tog = (on, key) => `<button class="tog ${on ? 'on' : ''}" data-tog="${key}" role="switch" aria-checked="${on}"><i></i></button>`;
const seg = (key, val, opts) => `<div class="seg">${opts.map(([v, n]) => `<button class="${val === v ? 'on' : ''}" data-seg="${key}" data-v="${v}">${n}</button>`).join('')}</div>`;

function draw() {
  $('#nav').innerHTML = SECTIONS.map(([id, n]) => `<a href="#${id}" data-nav="${id}">${n}</a>`).join('');
  const s = S.settings, ui = S.ui;
  let h = `<div><h1>Settings</h1></div>`;

  h += `<section id="general"><h2>General</h2><p>How Aura opens and searches.</p>
    <div class="set"><span><b>Default browser</b><small>${S.isDefault ? 'Links you open from other apps open in Aura.' : S.packaged ? 'macOS asks you to confirm.' : 'Works from the installed Aura.app, not a development run.'}</small></span>${S.isDefault ? `<span class="ok">${icon('check', 14)}Aura is your default</span>` : `<button class="btn pri" data-act="default">Make Aura the default</button>`}</div>
    <div class="set"><span><b>Search engine</b><small>Used by the command bar, Daily and the address.</small></span><select data-sel="search">${S.engines.map(e => `<option value="${e.id}" ${s.search === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></div>
    <div class="set"><span><b>Chrome</b><small>Websites keep their own colours.</small></span>${seg('theme', ui.theme, [['dark', 'Dark'], ['light', 'Light'], ['system', 'Match macOS']])}</div>
    <div class="set"><span><b>Text size</b><small>Scale the browser interface and Aura pages for easier reading.</small></span>${seg('textSize', ui.textSize || 'sleek', [['sleek', 'Sleek'], ['normal', 'Normal'], ['large', 'Bumped Up']])}</div>
    <div class="set"><span><b>Sidebar</b><small>${ui.toolbar === false ? (isMac ? 'Toolbar hidden: toggles between Hidden and Sticky (⌘⇧1 / ⌘⇧3).' : 'Toolbar hidden: toggles between Hidden and Sticky.') : (isMac ? 'Click the sidebar icon to cycle Hidden → Collapsed → Sticky, or use ⌘⇧1–3.' : 'Click the sidebar icon to cycle Hidden → Collapsed → Sticky.')}</small></span>${seg('sidebar', ui.toolbar === false && ui.sidebar === 'icons' ? 'full' : ui.sidebar, ui.toolbar === false ? [['hidden', 'Hidden'], ['full', 'Sticky']] : [['hidden', 'Hidden'], ['icons', 'Collapsed'], ['full', 'Sticky']])}</div>
    <div class="set"><span><b>Toolbar</b><small>Hide the top bar to manage URL, navigation &amp; tools in the sidebar (${isMac ? '⌥⌘B' : 'Alt+Ctrl+B'}).</small></span>${seg('toolbar', ui.toolbar === false ? 'hide' : 'show', [['show', 'Show'], ['hide', 'Hide (Sidebar only)']])}</div>
    <div class="set"><span><b>Auto Picture-in-Picture</b><small>Float playing videos or music in PiP when switching to another app.</small></span>${tog(s.autoPip !== false, 'settings.autoPip')}</div>
  </section>`;

  const ai = aiDraft || s.ai || { provider: 'gemini', model: '', apiKey: '', translateTo: 'English' };
  const aiMeta = AI_DEFAULTS[ai.provider] || AI_DEFAULTS.gemini;
  const baseModels = aiModelsByProv[ai.provider] || aiMeta.models;
  const activeModel = (ai.model && baseModels.includes(ai.model)) ? ai.model : (ai.model || baseModels[0] || aiMeta.model);
  const modelOpts = baseModels.includes(activeModel) ? baseModels : [activeModel, ...baseModels];
  h += `<section id="ai"><h2>Aura AI</h2><p>Powers Aura Farming (⌘J): page summaries, design &amp; style lessons, illustration prompts, and selection translation. Keys stay on this Mac.</p>
    <div class="set"><span><b>Provider</b><small>Choose which AI service Aura Farming calls.</small></span><select id="aiProv"><option value="gemini" ${ai.provider === 'gemini' ? 'selected' : ''}>Google Gemini</option><option value="openai" ${ai.provider === 'openai' ? 'selected' : ''}>OpenAI</option><option value="anthropic" ${ai.provider === 'anthropic' ? 'selected' : ''}>Anthropic Claude</option></select></div>
    <div class="set"><span><b>Model</b><small>Available models for ${esc(aiMeta.label)}.</small></span><span class="a"><select id="aiModel" style="width:220px" aria-label="AI Model">${modelOpts.map(m => `<option value="${esc(m)}" ${activeModel === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select><button class="btn sm" data-act="aiRefreshModels" ${aiModelsBusy ? 'disabled' : ''}>${aiModelsBusy ? 'Loading…' : 'Refresh'}</button></span></div>
    <div class="set"><span><b>API Key</b><small>Get a key from <a href="${esc(aiMeta.keyUrl)}" data-open="${esc(aiMeta.keyUrl)}">${esc(aiMeta.label)}</a>.</small></span><span class="a"><input id="aiKey" class="q" type="${aiShowKey ? 'text' : 'password'}" style="width:220px;height:34px;padding:0 10px" value="${esc(ai.apiKey || '')}" placeholder="Paste API key…" spellcheck="false"><button class="btn sm" data-act="aiToggleKey">${aiShowKey ? 'Hide' : 'Show'}</button></span></div>
    <div class="set"><span><b>Translate to</b><small>Target language when right-clicking text → Translate.</small></span><input id="aiLang" class="q" style="width:160px;height:34px;padding:0 10px" value="${esc(ai.translateTo || 'English')}" placeholder="English" spellcheck="false"></div>
    <div class="row"><button class="btn pri" data-act="aiSave" ${aiBusy ? 'disabled' : ''}>Save AI Settings</button><button class="btn" data-act="aiTest" ${aiBusy ? 'disabled' : ''}>${aiBusy ? 'Testing…' : 'Test Key'}</button></div>
    ${aiMsg ? `<div class="ext-msg ${aiMsg.err ? 'err' : 'ok'}" style="margin-top:10px">${esc(aiMsg.text)}</div>` : ''}
  </section>`;

  h += `<section id="spaces"><h2>Spaces</h2><p>Each Space keeps its own tabs, logins and theme, like a separate account. ⌃1 to ⌃4 switch between the first four. Right-click a Space in the sidebar to delete it.</p>
    ${S.spaces.map(sp => `<div class="sp"><span class="bd" style="color:${S.colours[sp.color]}"><svg class="i" viewBox="0 0 24 24"><path d="${SPACE_PATHS[sp.icon] || SPACE_PATHS.star}"/></svg></span>
      <input type="text" value="${esc(sp.name)}" data-spname="${sp.id}" maxlength="40" spellcheck="false">
      <div class="dots">${Object.entries(S.colours).map(([k, hex]) => `<button class="${sp.color === k ? 'on' : ''}" style="background:${hex}" data-spcol="${sp.id}" data-v="${k}" title="${k}"></button>`).join('')}</div>
      <span style="color:var(--mute);font-size:12px;width:70px;text-align:right">${sp.color === 'graphite' ? 'No tint' : 'Tint ' + (sp.tint ?? 24)}</span></div>`).join('')}
  </section>`;

  h += `<section id="history"><h2>History</h2><p>Pages you visited on this Mac (kept out of the main toolbar; press ⌘Y anytime to open full History).</p>
    <div class="row" style="margin-top:0;margin-bottom:12px"><input id="histQ" class="q" style="flex:1;height:36px;padding:0 12px;font-size:13px" value="${esc(histQ)}" placeholder="Search visited pages…" spellcheck="false"><button class="btn sm" data-act="histHour">Clear last hour</button><button class="btn sm" data-act="clearHist">Clear all</button></div>
    ${hist.length ? hist.slice(0, 12).map(v => { let host = v.url; try { host = new URL(v.url).hostname.replace(/^www\./, ''); } catch (e) {} return `<div class="pw"><a href="${esc(v.url)}" data-open="${esc(v.url)}" class="trunc" style="text-decoration:none;font-weight:500">${esc(v.title || v.url)}</a><span class="trunc">${esc(host)}</span><span class="a"><span style="min-width:56px;text-align:right">${new Date(v.ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span><button class="btn sm" data-hdel="${esc(v.url)}" title="Remove">${icon('x', 13)}</button></span></div>`; }).join('') : `<div class="note">${histQ ? 'No matching history.' : 'No history yet.'}</div>`}
  </section>`;

  const extAllowCount = Object.keys(s.externalApps || {}).length;
  h += `<section id="passwords"><h2>Passwords</h2><p>Saved sites, usernames, and passwords are encrypted with a key in your macOS Keychain and never leave this Mac. Autofill and vault access require Touch ID while enabled.</p>
    ${S.pwOk ? '' : `<div class="note"><b>Keychain isn't available.</b> Aura can't store passwords safely right now, so it won't offer to.</div>`}
    <div class="set"><span><b>Offer to save passwords</b><small>Turn off if you use Apple Passwords, 1Password, or Bitwarden exclusively.</small></span>${tog(s.savePasswords !== false, 'settings.savePasswords')}</div>
    <div class="set"><span><b>Require Touch ID to unlock &amp; autofill</b><small>Locks saved logins when Aura launches or your Mac locks, and prompts before autofilling.</small></span>${tog(s.pwRequireAuth !== false, 'settings.pwRequireAuth')}</div>
    ${pwLocked
      ? `<div class="set"><span><b>Saved logins are locked (${pwCount})</b><small>Verify with Touch ID or your Mac password to view, copy, or remove entries.</small></span><button class="btn pri" data-act="pwUnlock">Unlock Vault</button></div>`
      : (pw.length
        ? pw.map(p => { let host = p.origin; try { host = new URL(p.origin).hostname; } catch (e) {} return `<div class="pw"><b class="trunc">${esc(host)}</b><span class="trunc">${esc(p.username || '(no username)')}</span><span class="a"><span style="min-width:110px;text-align:right">${revealed[p.id] ? esc(revealed[p.id]) : '••••••••'}</span><button class="btn sm" data-pw="reveal" data-id="${p.id}">${revealed[p.id] ? 'Hide' : 'Show'}</button><button class="btn sm" data-pw="copy" data-id="${p.id}">${icon('copy', 13)}</button><button class="btn sm" data-pw="remove" data-id="${p.id}">${icon('trash', 13)}</button></span></div>`; }).join('')
        : `<div class="note" style="margin-top:12px">No saved passwords yet.</div>`)}
    <div class="row">${!pwLocked && s.pwRequireAuth !== false ? `<button class="btn" data-act="pwLock">Lock Vault</button>` : ''}<button class="btn" data-act="import">Import from a CSV…</button></div>
    <div class="note" style="margin-top:14px"><b>High-stakes accounts (Google, GitHub, banking):</b> Keep those in Apple Passwords, 1Password, or Bitwarden with 2FA enabled. Local browser vaults protect credentials at rest with macOS Keychain, but dedicated password managers provide stronger vault isolation and passkey support.</div>
  </section>`;

  h += `<section id="extensions"><h2>Extensions</h2><p>Paste a Chrome Web Store link or 32-character Extension ID, or pick a <code>.crx</code> / <code>.zip</code> package. Aura unpacks it into <code>extensions/</code> and loads it automatically. Electron supports a subset of Chrome extension APIs.</p>
    <div class="ext-bar">
      <input id="extIn" type="text" placeholder="https://chromewebstore.google.com/detail/... or 32-char ID" value="${esc(extDraft)}" ${extBusy ? 'disabled' : ''}>
      <button class="btn primary" data-act="extInstall" ${extBusy ? 'disabled' : ''}>${extBusy ? 'Installing…' : 'Install'}</button>
    </div>
    ${extMsg ? `<div class="ext-msg ${extMsg.err ? 'err' : 'ok'}">${esc(extMsg.text)}</div>` : ''}
    ${exts.length ? exts.map(x => `<div class="set"><span><b>${esc(x.name)} ${x.version ? `<span style="color:var(--mute);font-weight:400">${esc(x.version)}</span>` : ''}</b><small class="trunc">${esc(x.path)}${x.loaded ? '' : ' · couldn’t load'}</small></span><button class="btn sm" data-ext="${esc(x.path)}">Remove</button></div>`).join('') : `<div class="note">No extensions added.</div>`}
    <div class="row">
      <button class="btn" data-act="extFile" ${extBusy ? 'disabled' : ''}>Install .crx / .zip…</button>
      <button class="btn" data-act="ext" ${extBusy ? 'disabled' : ''}>Add unpacked folder…</button>
    </div>
  </section>`;

  h += `<section id="privacy"><h2>Privacy</h2><p>Aura remembers saves, never what you browse, unless you keep history on. Everything is stored on this Mac in ${esc(S.userData)}.</p>
    <div class="set"><span><b>Keep history</b><small>Used by History (⌘Y) and the command bar's suggestions.</small></span>${tog(s.keepHistory, 'settings.keepHistory')}</div>
    ${extAllowCount ? `<div class="set"><span><b>Always-allowed desktop app redirects (${extAllowCount})</b><small>Sites permitted to hand off OAuth/deep links directly to desktop apps like Paper.</small></span><button class="btn" data-act="clearExtApps">Reset</button></div>` : ''}
    <div class="set"><span><b>Clear history and cache</b><small>Logins and saves stay.</small></span><button class="btn" data-act="clearHist">Clear</button></div>
    <div class="set"><span><b>Clear cookies and site data in every Space</b><small>Signs you out of every site.</small></span><button class="btn" data-act="clearSites">Clear…</button></div>
  </section>`;

  const K = (k, d) => `<div><kbd>${k}</kbd></div><div>${d}</div>`;
  h += `<section id="shortcuts"><h2>Shortcuts</h2><p>Shown at the end of each tab row when the pointer is over the sidebar.</p><div class="keys">
    ${K('⌘T', 'New tab (Daily)')}${K('⌘W', 'Close tab')}${K('⌘⇧T', 'Reopen closed tab')}${K('⌘1 to ⌘9', 'Go to tab 1 to 9, top to bottom')}${K('⌃1 to ⌃4', 'Switch Space')}
    ${K('⌘K', 'Find: address, tabs or a save described in words')}${K('⌘L', 'Edit the address')}${K('⌘F', 'Find in page')}${K('⌘[ and ⌘]', 'Back and forward')}${K('⌘R', 'Reload')}
    ${K('⌘S', 'Save to Library…')}${K('⌘⇧S', 'Save website')}${K('⌥⌘T', 'Save a typeface')}${K('⌥⌘C', 'Save a colour')}${K('⌘⇧A', 'Save an area')}${K('⌘I', 'This page panel')}${K('⌘J', 'Aura Farming (AI)')}${K('⇧⌘I', 'Inspiration Zone')}${K('⌘⇧O', 'Library')}
    ${K('⌘D', 'Pin or unpin the tab')}${K('⌘⇧\\', 'Toggle Split View')}${K('⌥⌘B', 'Toggle toolbar')}${K('⌘⇧1 / 2 / 3', 'Sidebar: sticky, collapsed, hidden')}${K('⌘\\', 'Show or hide the sidebar')}${K('⌘⇧N', 'New Space')}
    ${K('⌘Y', 'History')}${K('⌥⌘L', 'Downloads')}${K('⌥⌘I', 'Developer tools')}${K('⌘,', 'Settings')}</div></section>`;

  h += `<section id="feedback"><h2>Help &amp; Feedback</h2><p>Get oriented with the guide, request a feature, or report a bug in Aura Version 2.</p>
    <div class="set"><span><b>Welcome &amp; Aura guide</b><small>Walk through Spaces, Library saving, Inspect and shortcuts.</small></span><button class="btn" data-act="replayWelcome">Open guide</button></div>
    <div class="set"><span><b>Type</b><small>Choose whether you are asking for a new feature or reporting a bug.</small></span><select id="fbType"><option value="Feature Request">Feature Request</option><option value="Bug Report">Bug Report</option><option value="Design / UX Feedback">Design / UX Feedback</option></select></div>
    <div class="set"><span><b>Summary</b><small>Short title for your request or issue.</small></span><input id="fbTitle" class="q" style="width:260px;height:34px;padding:0 10px" placeholder="e.g. Add tab groups or custom zoom…" spellcheck="true"></div>
    <div style="margin-top:10px"><textarea id="fbBody" class="q" style="width:100%;min-height:86px;padding:10px 12px;resize:vertical" placeholder="Describe what you’d like to see or what happened…"></textarea></div>
    <div class="row"><button class="btn pri" data-act="fbGithub">Submit on GitHub Issues</button><button class="btn" data-act="fbCopy">Copy Diagnostics</button></div>
  </section>`;

  h += `<section id="about"><h2>About Aura</h2><p>Why we made Aura, and the design behind it.</p>
    <div class="about-hero">
      <img src="/assets/icon.png" width="44" height="44" alt="Aura Earthrise icon">
      <div>
        <h3>Aura Version ${esc(S.version)}</h3>
        <p>A Mac browser for designers, named for the ring of light around the moon. Its icon is the view from the moon’s surface, with the Earth coming up over the horizon.</p>
        <div class="about-meta">Icon: Earthrise · Electron ${esc(S.electron)} · Chromium ${esc(S.chrome)}</div>
        <div class="row" style="margin-top:10px"><button class="btn sm" data-act="replayWelcome">Welcome &amp; Aura guide</button></div>
      </div>
    </div>
    <div class="about-grid">
      <div class="about-card">
        <b>The name</b>
        <p>On some nights, thin high cloud catches the moonlight and spreads it into a soft ring around the moon. That ring is often called the moon’s aura, or a lunar halo. It is light you only notice when you look up from what you are doing. That is the job of the browser too: quiet around the page, and there when you need it.</p>
      </div>
      <div class="about-card">
        <b>The icon</b>
        <p>Earthrise puts you on the moon and has you look back at home. The view comes from the 1968 Apollo 8 photograph of the same name, the first time people saw the Earth rise over another world. For Aura it stands for the work itself: you stand on your own ground, your Spaces and your saves, and the whole web comes up in front of you.</p>
      </div>
      <div class="about-card">
        <b>The dots</b>
        <p>The moon is set in halftone, the dots of a printed picture. The dots grow and shrink with the light, so the horizon, the craters and the curve of the moon come from dot size alone. Aura remembers what you save by how it looks, and the halftone says so: this is a browser that reads images.</p>
      </div>
      <div class="about-card">
        <b>The one colour</b>
        <p>The blue Earth is the only colour in the icon. It plays the same part as the accent signal light in the browser. Inside the app, the Earth stays in the icon while the chrome keeps its quiet charcoal and aluminium so the page stays loud.</p>
      </div>
    </div>
  </section>`;
  $('#in').innerHTML = h;
  if (location.hash) { const el = document.querySelector(location.hash); if (el) el.scrollIntoView(); }
  spy();
}

function spy() {
  const ids = SECTIONS.map(x => x[0]);
  let cur = ids[0];
  for (const id of ids) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < 140) cur = id; }
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === cur));
}
$('#main').addEventListener('scroll', spy);

async function installExt(payload) {
  if (extBusy) return;
  extBusy = true;
  extMsg = null;
  draw();
  const r = await A.call('ext:install', payload);
  extBusy = false;
  if (!r) { draw(); return; }
  if (r.error) {
    extMsg = { err: true, text: r.error };
    draw();
    return;
  }
  extDraft = '';
  extMsg = r.loadError
    ? { err: true, text: `Unpacked ${r.name || 'extension'}, but Electron could not load it: ${r.loadError}` }
    : { err: false, text: `Installed ${r.name || 'extension'}${r.version ? ' ' + r.version : ''}.` };
  await load();
}
async function setv(path, v) {
  const [grp, key] = path.split('.');
  await A.call('settings:set', { [grp]: { [key]: v } });
  await load();
}
document.addEventListener('click', async (e) => {
  const op = e.target.closest('[data-open]');
  if (op) { e.preventDefault(); return A.call('open', { url: op.dataset.open, newTab: true }); }
  const t = e.target.closest('[data-tog]');
  if (t) { const [g, k] = t.dataset.tog.split('.'); return setv(t.dataset.tog, !S[g][k]); }
  const sg = e.target.closest('[data-seg]');
  if (sg) {
    if (sg.dataset.seg === 'toolbar') return setv('ui.toolbar', sg.dataset.v !== 'hide');
    return setv('ui.' + sg.dataset.seg, sg.dataset.v);
  }
  const c = e.target.closest('[data-spcol]');
  if (c) { await A.call('space:update', { id: c.dataset.spcol, color: c.dataset.v }); return load(); }
  const p = e.target.closest('[data-pw]');
  if (p) {
    const id = p.dataset.id;
    if (p.dataset.pw === 'reveal') {
      if (revealed[id]) {
        clearTimeout(pwTimers[id]);
        revealed[id] = null;
        draw();
      } else {
        const res = await A.call('pw:reveal', { id });
        if (res && res.ok && res.password != null) {
          revealed[id] = res.password;
          clearTimeout(pwTimers[id]);
          pwTimers[id] = setTimeout(() => { revealed[id] = null; draw(); }, 30000);
          draw();
        }
      }
    }
    if (p.dataset.pw === 'copy') {
      const res = await A.call('pw:copy', { id });
      if (res && res.ok) {
        p.innerHTML = icon('check', 13);
        setTimeout(() => { p.innerHTML = icon('copy', 13); }, 1800);
      }
    }
    if (p.dataset.pw === 'remove') { if (confirm('Delete this saved password?')) { await A.call('pw:remove', { id }); load(); } }
    return;
  }
  const x = e.target.closest('[data-ext]');
  if (x) { await A.call('ext:remove', { path: x.dataset.ext }); return load(); }
  const hd = e.target.closest('[data-hdel]');
  if (hd) { await A.call('hist:remove', { url: hd.dataset.hdel }); return load(); }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  if (a.dataset.act === 'default') { await A.call('default:set'); setTimeout(load, 1500); }
  if (a.dataset.act === 'pwUnlock') { await A.call('pw:unlock'); return load(); }
  if (a.dataset.act === 'pwLock') { revealed = {}; await A.call('pw:lock'); return load(); }
  if (a.dataset.act === 'clearExtApps') { await A.call('settings:set', { settings: { externalApps: {} } }); return load(); }
  if (a.dataset.act === 'import') { const n = await A.call('pw:import'); if (n) alert(n + (n === 1 ? ' password' : ' passwords') + ' imported.'); load(); }
  if (a.dataset.act === 'ext') { const r = await A.call('ext:add'); if (r && r.error) extMsg = { err: true, text: r.error }; load(); }
  if (a.dataset.act === 'extInstall') {
    const val = ($('#extIn') && $('#extIn').value || extDraft).trim();
    if (!val) { extMsg = { err: true, text: 'Paste a Chrome Web Store link or 32-character Extension ID.' }; draw(); return; }
    extDraft = val;
    await installExt({ input: val });
  }
  if (a.dataset.act === 'extFile') { await installExt({ pickFile: true }); }
  if (a.dataset.act === 'histHour') { await A.call('hist:clear', { since: 3600e3 }); load(); }
  if (a.dataset.act === 'clearHist') { await A.call('hist:clear', { cache: true }); load(); }
  if (a.dataset.act === 'clearSites') { if (confirm('Clear cookies and site data in every Space? You’ll be signed out of every site.')) { await A.call('clear-site-data'); a.textContent = 'Cleared'; } }
  if (a.dataset.act === 'aiToggleKey') { aiShowKey = !aiShowKey; draw(); }
  if (a.dataset.act === 'aiRefreshModels') { fetchAiModels(); return; }
  if (a.dataset.act === 'aiSave') {
    if (aiDraft) {
      if ($('#aiProv')) aiDraft.provider = $('#aiProv').value;
      if ($('#aiModel')) aiDraft.model = $('#aiModel').value;
      if ($('#aiKey')) aiDraft.apiKey = $('#aiKey').value;
      if ($('#aiLang')) aiDraft.translateTo = $('#aiLang').value;
    }
    await A.call('settings:set', { settings: { ai: aiDraft } });
    aiMsg = { err: false, text: 'AI settings saved.' };
    await load();
  }
  if (a.dataset.act === 'aiTest') {
    if (aiDraft) {
      if ($('#aiProv')) aiDraft.provider = $('#aiProv').value;
      if ($('#aiModel')) aiDraft.model = $('#aiModel').value;
      if ($('#aiKey')) aiDraft.apiKey = $('#aiKey').value;
      if ($('#aiLang')) aiDraft.translateTo = $('#aiLang').value;
    }
    aiBusy = true; aiMsg = null; draw();
    await A.call('settings:set', { settings: { ai: aiDraft } });
    const r = await A.call('ai:test', { ai: aiDraft });
    aiBusy = false;
    aiMsg = r && r.ok ? { err: false, text: `Connected (${r.model || aiDraft.model || 'ok'}): ${r.reply || 'OK'}` } : { err: true, text: (r && r.error) || 'Connection test failed.' };
    draw();
  }
  if (a.dataset.act === 'fbGithub') {
    const kind = ($('#fbType') && $('#fbType').value) || 'Feature Request';
    const title = (($('#fbTitle') && $('#fbTitle').value) || '').trim() || `[${kind}] `;
    const details = (($('#fbBody') && $('#fbBody').value) || '').trim();
    const diag = `Aura Version: ${S.version}\nElectron: ${S.electron}\nChromium: ${S.chrome}\nPlatform: ${navigator.platform}`;
    const body = `${details}\n\n---\n${diag}`;
    const url = `https://github.com/irohitdman/aura-browser-2/issues/new?title=${encodeURIComponent('[' + kind + '] ' + title)}&body=${encodeURIComponent(body)}`;
    A.call('open', { url, newTab: true });
  }
  if (a.dataset.act === 'fbCopy') {
    const diag = `Aura Version: ${S.version}\nElectron: ${S.electron}\nChromium: ${S.chrome}\nPlatform: ${navigator.platform}`;
    A.call('copy', { text: diag });
    a.textContent = 'Copied';
    setTimeout(() => { if (a.isConnected) a.textContent = 'Copy Diagnostics'; }, 1500);
  }
  if (a.dataset.act === 'replayWelcome') { A.call('open', { url: 'aura://welcome/', newTab: false }); }
});
document.addEventListener('input', async (e) => {
  if (e.target.id === 'aiKey' && aiDraft) { aiDraft.apiKey = e.target.value; return; }
  if (e.target.id === 'aiLang' && aiDraft) { aiDraft.translateTo = e.target.value; return; }
  if (e.target.id === 'extIn') { extDraft = e.target.value; return; }
  if (e.target.id === 'histQ') {
    histQ = e.target.value;
    hist = await A.call('hist:query', { q: histQ, limit: 80 }) || [];
    const pos = e.target.selectionStart;
    draw();
    const inp = $('#histQ');
    if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
  }
});
document.addEventListener('change', (e) => {
  if (!aiDraft) aiDraft = Object.assign({ provider: 'gemini', model: '', apiKey: '', translateTo: 'English' }, (S && S.settings && S.settings.ai) || {});
  if (e.target.id === 'aiProv') { aiDraft.provider = e.target.value; aiDraft.model = ''; aiMsg = null; draw(); if (aiDraft.apiKey) fetchAiModels(); return; }
  if (e.target.id === 'aiKey' && e.target.value.trim()) { aiDraft.apiKey = e.target.value; fetchAiModels(); return; }
  if (e.target.id === 'aiModel') { aiDraft.model = e.target.value; return; }
  if (e.target.dataset.sel) setv('settings.' + e.target.dataset.sel, e.target.value);
});
document.addEventListener('focusout', async (e) => { if (e.target.dataset.spname) { await A.call('space:update', { id: e.target.dataset.spname, name: e.target.value.trim() || 'Space' }); } });
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'extIn' && e.key === 'Enter') {
    e.preventDefault();
    const val = e.target.value.trim();
    if (val) { extDraft = val; installExt({ input: val }); }
    return;
  }
  if (e.target.dataset && e.target.dataset.spname && e.key === 'Enter') e.target.blur();
});
A.on(w => { if (w === 'theme') load(); });
load();
