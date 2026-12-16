// Provider-agnostic LLM client for Aura Farming, selection actions, and Taste synthesis.

const DEFAULT_MODELS = {
  gemini: 'gemini-3-flash-preview',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-sonnet-4-20250514'
};

const PROVIDER_MODELS = {
  gemini: ['gemini-3-flash-preview', 'gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-2.5-pro'],
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'o3-mini'],
  anthropic: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-20250219', 'claude-3-5-haiku-20241022']
};

/**
 * Fetch available model IDs from the selected provider, falling back to curated defaults.
 */
async function listModels({ provider = 'gemini', apiKey, fetchImpl = globalThis.fetch } = {}) {
  const prov = String(provider || 'gemini').toLowerCase();
  const fallback = PROVIDER_MODELS[prov] || PROVIDER_MODELS.gemini;
  const key = String(apiKey || '').trim();
  if (!key || typeof fetchImpl !== 'function') return { models: fallback, live: false };

  try {
    let ids = [];
    if (prov === 'gemini') {
      const res = await fetchImpl('https://generativelanguage.googleapis.com/v1beta/models', {
        headers: { 'x-goog-api-key': key }
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.models)) {
        ids = data.models
          .filter(m => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent'))
          .map(m => String(m.name || '').replace(/^models\//, ''))
          .filter(Boolean);
      }
    } else if (prov === 'openai') {
      const res = await fetchImpl('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${key}` } });
      const data = await res.json();
      if (res.ok && Array.isArray(data.data)) {
        ids = data.data
          .map(m => m.id)
          .filter(id => /^(gpt-|o[1-9]|chatgpt-)/i.test(id) && !/audio|realtime|transcribe|tts|image|embedding|moderation/i.test(id))
          .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      }
    } else if (prov === 'anthropic') {
      const res = await fetchImpl('https://api.anthropic.com/v1/models', {
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.data)) {
        ids = data.data.map(m => m.id).filter(Boolean);
      }
    }
    if (!ids.length) return { models: fallback, live: false };
    const merged = [...new Set([...fallback.filter(m => ids.includes(m)), ...ids])];
    return { models: merged, live: true };
  } catch (_) {
    return { models: fallback, live: false };
  }
}

/**
 * Send a prompt to the configured LLM provider (gemini, openai, or anthropic).
 */
function isTransientAiError(err) {
  if (!err) return false;
  if (err.status === 429 || err.status === 503 || err.status === 529) return true;
  return /high demand|overloaded|temporarily|rate limit|unavailable|resource exhausted/i.test(err.message || '');
}

function makeHttpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function parseDataUrl(imageDataUrl) {
  const raw = String(imageDataUrl || '').trim();
  const m = /^data:([^;]+);base64,(.+)$/i.exec(raw);
  if (!m) return null;
  return { mimeType: m[1], base64: m[2], dataUrl: raw };
}

async function askProviderOnce({ prov, mdl, key, sys, usr, imageDataUrl, maxTokens, fetchImpl }) {
  const img = imageDataUrl ? parseDataUrl(imageDataUrl) : null;
  if (prov === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mdl)}:generateContent`;
    const parts = [{ text: usr }];
    if (img) parts.push({ inlineData: { mimeType: img.mimeType, data: img.base64 } });
    const body = { contents: [{ role: 'user', parts }] };
    if (sys) body.systemInstruction = { parts: [{ text: sys }] };
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw makeHttpError((data.error && data.error.message) || `Gemini request failed (${res.status})`, res.status);
    const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
    if (!text) throw new Error('Gemini returned an empty response.');
    return text;
  }

  if (prov === 'openai') {
    const messages = [];
    if (sys) messages.push({ role: 'system', content: sys });
    const userContent = img
      ? [{ type: 'text', text: usr }, { type: 'image_url', image_url: { url: img.dataUrl } }]
      : usr;
    messages.push({ role: 'user', content: userContent });
    const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: mdl, messages })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw makeHttpError((data.error && data.error.message) || `OpenAI request failed (${res.status})`, res.status);
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('OpenAI returned an empty response.');
    return text;
  }

  if (prov === 'anthropic') {
    const userContent = img
      ? [{ type: 'image', source: { type: 'base64', media_type: img.mimeType, data: img.base64 } }, { type: 'text', text: usr }]
      : usr;
    const body = { model: mdl, max_tokens: maxTokens || 1024, messages: [{ role: 'user', content: userContent }] };
    if (sys) body.system = sys;
    const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw makeHttpError((data.error && data.error.message) || `Anthropic request failed (${res.status})`, res.status);
    const text = data.content?.map(c => c.text || '').join('').trim();
    if (!text) throw new Error('Anthropic returned an empty response.');
    return text;
  }

  throw new Error(`Unsupported AI provider: ${prov}`);
}

async function askAi({ provider = 'gemini', model, apiKey, system = '', prompt, imageDataUrl = '', maxTokens = 0, fetchImpl = globalThis.fetch, retryDelayMs = 500 }) {
  const key = String(apiKey || '').trim();
  if (!key) throw new Error('API key is not configured. Add one in Settings → AI & Aura Farming.');
  if (typeof fetchImpl !== 'function') throw new Error('Fetch API unavailable.');

  const prov = String(provider || 'gemini').toLowerCase();
  const mdl = String(model || DEFAULT_MODELS[prov] || DEFAULT_MODELS.gemini).trim();
  const sys = String(system || '').trim();
  const usr = String(prompt || '').trim();

  if (prov !== 'gemini' && prov !== 'openai' && prov !== 'anthropic') {
    throw new Error(`Unsupported AI provider: ${prov}`);
  }

  const candidates = [...new Set([mdl, ...(PROVIDER_MODELS[prov] || [])])];
  let lastErr;

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const attempts = i === 0 ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        return await askProviderOnce({ prov, mdl: candidate, key, sys, usr, imageDataUrl, maxTokens, fetchImpl });
      } catch (err) {
        lastErr = err;
        if (!isTransientAiError(err)) throw err;
        if (attempt + 1 < attempts && retryDelayMs > 0) {
          await new Promise(resolve => setTimeout(resolve, retryDelayMs));
        }
      }
    }
  }

  throw lastErr;
}

/**
 * Build system and user prompts for right-click / selection Explain, Summarize, or Translate.
 */
function buildSelectionPrompt(action, text, targetLang = 'English') {
  const clean = String(text || '').trim().slice(0, 6000);
  const act = String(action || 'explain').toLowerCase();
  const system = 'You are Aura, a concise design-aware browser assistant. Keep answers crisp, clear, and well-structured.';
  if (act === 'summarize') {
    return { system, prompt: `Summarize this selected text in 2–4 concise bullet points:\n\n${clean}` };
  }
  if (act === 'translate') {
    return { system, prompt: `Translate the following text accurately into ${targetLang}. Return only the natural translation:\n\n${clean}` };
  }
  return { system, prompt: `Explain this selected text clearly in plain language, noting any key concepts:\n\n${clean}` };
}

/**
 * Build system and user prompts for Aura Farming full-page summary / Q&A.
 */
function buildPageSummaryPrompt(title, url, text, question = '', history = []) {
  const clean = String(text || '').trim().slice(0, 12000);
  const system = 'You are Aura Farming, an analytical design & reading assistant inside Aura Browser. Be crisp, concrete, and insightful.';
  const turns = Array.isArray(history)
    ? history.filter(m => m && m.text && !m.error).slice(-6).map(m => `${m.role === 'user' ? 'User' : 'Aura'}: ${String(m.text).slice(0, 1200)}`).join('\n\n')
    : '';
  const historyBlock = turns ? `\n\nPrevious conversation:\n${turns}` : '';
  if (question && question.trim()) {
    return {
      system,
      prompt: `Page: ${title || url}\nURL: ${url}${historyBlock}\n\nQuestion: ${question.trim()}\n\nPage content:\n${clean}`
    };
  }
  return {
    system,
    prompt: `Page: ${title || url}\nURL: ${url}${historyBlock}\n\nProvide:\n1. A 2-sentence summary\n2. 3 key takeaways\n3. Design & UX notes (if relevant)\n\nPage content:\n${clean}`
  };
}

function parseAiJson(raw) {
  const txt = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try { return JSON.parse(txt); } catch (_) {}
  const m = /\{[\s\S]*\}/.exec(txt);
  if (!m) throw new Error('AI returned non-JSON classification.');
  return JSON.parse(m[0]);
}

function cleanAiTagList(list, max = 9) {
  const out = [];
  const seen = new Set();
  for (const item of (Array.isArray(list) ? list : [])) {
    const tag = String(item || '').trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 32);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
    if (out.length >= max) break;
  }
  return out;
}

const DEFAULT_AI_CATEGORIES = [
  'Portfolio', 'Design Studio', 'Product & Dev Tool', 'Product & SaaS',
  'Design Showcase', 'Editorial', 'Typography & Type', 'Commerce & Product',
  'Web App', '3D & Interactive', 'Web Reference'
];

/**
 * Classify and tag a saved Aura Library asset (website, image, illustration, area, type, colour)
 * using the user's configured LLM provider + optional screenshot vision input.
 */
async function classifyAssetWithAi({ aiConfig = {}, save = {}, imageDataUrl = '', categories = DEFAULT_AI_CATEGORIES, fetchImpl = globalThis.fetch, retryDelayMs = 300 } = {}) {
  const kind = String(save.kind || 'website');
  const look = save.look || {};
  const sig = look.signals || {};
  const faces = Array.isArray(look.faces) ? look.faces.slice(0, 4).map(f => f.family).filter(Boolean) : [];
  const colours = Array.isArray(look.colours) ? look.colours.slice(0, 5).map(c => `${c.hex} (${c.role || 'Swatch'})`) : [];
  const system = 'You are an expert design librarian inside Aura Browser. Classify saved web artifacts accurately and return ONLY raw valid JSON (no markdown fences, no prose).';

  let prompt = '';
  if (kind === 'website') {
    const catList = categories.join(' | ');
    prompt = [
      'Analyze this saved website using both its page details and attached screenshot.',
      'Rules:',
      '- Distinguish WHO/WHAT the site actually is from things merely mentioned (e.g. an independent designer listing Figma plugins or linking to GitHub is a "Portfolio", NOT "Product & Dev Tool" and NOT "Design Studio" unless it is an actual agency/studio).',
      '- Pick category strictly from: ' + catList,
      '- Pick 5 to 8 concise lowercase search tags describing role/topic, visual style, domain, polarity (dark/light), and key medium (e.g. ["portfolio", "digital designer", "personal site", "figma plugins", "minimal", "light"]). Never invent "serif" if fonts are sans-serif.',
      '- Return ONLY JSON matching: {"category":"...","styleName":"2-3 word visual style","madeBy":"creator or studio name or empty string","tags":["..."],"summary":"1 crisp sentence describing the site and visual aesthetic."}',
      '',
      `Title: ${save.title || ''}`,
      `URL: ${save.url || ''}`,
      `Host: ${save.host || ''}`,
      look.description ? `Meta description: ${look.description}` : '',
      sig.schemaType ? `Schema.org @type: ${sig.schemaType}` : '',
      (sig.navLabels && sig.navLabels.length) ? `Nav links: ${sig.navLabels.join(', ')}` : '',
      (sig.headings && sig.headings.length) ? `Headings: ${sig.headings.join(' | ')}` : '',
      sig.textSample ? `Visible copy excerpt: ${sig.textSample.slice(0, 420)}` : '',
      faces.length ? `Typography: ${faces.join(', ')}` : '',
      colours.length ? `Palette: ${colours.join(', ')}` : '',
      (look.techTags && look.techTags.length) ? `Detected tech: ${look.techTags.join(', ')}` : ''
    ].filter(Boolean).join('\n');
  } else if (kind === 'type') {
    const t = save.type || {};
    const m = save.typeMeta || {};
    prompt = [
      'Analyze this saved typeface specimen using its family name, CSS stack, and attached screenshot.',
      'Rules:',
      '- Identify the real typeface if known (foundry/designer, release year, license: free open-source vs commercial). If uncertain, leave creator/year as empty string rather than guessing.',
      '- Recommend 3 closest FREE open-source swaps on Google Fonts that match its EXACT classification (never suggest serif fonts for a sans-serif or mono, and vice versa), each with a short 3-6 word visual reason.',
      '- Recommend 3 complementary pairing typefaces (e.g. mono or serif with a sans-serif).',
      '- Return ONLY JSON matching: {"classification":"e.g. Neo-grotesk Sans-serif","creator":"designer or foundry or empty string","year":"4-digit year or empty string","whereToFind":"e.g. Google Fonts | Pangram Pangram | Dinamo | Commercial Foundry","free":false,"pairings":["Inter","Geist Mono","Newsreader"],"freeAlternatives":[{"name":"Inter","note":"Neutral neo-grotesk · OFL"}],"tags":["6-8 lowercase search tags"],"summary":"1 concise sentence on its character and best uses."}',
      `Family: ${m.family || t.family || save.title || ''}`,
      `CSS stack: ${t.stack || ''}`,
      `Classification: ${m.classification || ''}`,
      (t.weight || t.size || t.style) ? `Observed specimen style: weight ${t.weight || ''}, size ${t.size || ''}, style ${t.style || ''}` : '',
      m.creator ? `Foundry / creator: ${m.creator}` : '',
      `Found on: ${save.host || ''} (${save.title || ''})`,
      t.sample ? `Sample: ${t.sample}` : ''
    ].filter(Boolean).join('\n');
  } else if (kind === 'colour') {
    prompt = [
      'Describe this saved color swatch.',
      'Return ONLY JSON matching: {"tags":["4-6 lowercase mood/palette tags like warm coral, muted earth, neon accent, editorial"],"summary":"1 short sentence describing the color and where it works best."}',
      `Hex: ${save.colour || ''}`,
      save.cssVar ? `CSS variable token: ${save.cssVar}` : '',
      `Title: ${save.title || ''}`,
      `From site: ${save.host || ''}`
    ].filter(Boolean).join('\n');
  } else {
    const im = save.image || {};
    const il = save.illustration || {};
    const am = save.areaMeta || {};
    prompt = [
      `Analyze this saved visual asset (kind: ${kind}${save.fullPage ? ', full page' : ''}) from the attached image and metadata so the user can find it later by describing what is inside it.`,
      'Return ONLY JSON matching: {"title":"concise 2-6 word descriptive title if needed or empty string","style":"short visual style phrase","tags":["6-9 lowercase visual search tags: subject, objects, medium, art style, UI component if web section, colors, mood"],"summary":"1 short sentence describing what is shown visually."}',
      `Current title: ${save.title || ''}`,
      `Source host: ${save.host || ''}`,
      im.alt ? `Image alt text: ${im.alt}` : '',
      im.caption ? `Caption / heading: ${im.caption}` : '',
      im.aspect ? `Aspect / format: ${im.aspect} ${im.format || ''}` : '',
      (il.style || il.medium || il.caption) ? `Detected medium/style: ${[il.style, il.medium, il.caption].filter(Boolean).join(' · ')}` : '',
      (am.uiPattern || (am.regions && am.regions.length)) ? `Detected UI region: ${[am.uiPattern, ...(am.regions || [])].filter(Boolean).join(', ')}` : '',
      am.textSample ? `Visible UI text: ${am.textSample}` : '',
      colours.length ? `Page palette: ${colours.join(', ')}` : ''
    ].filter(Boolean).join('\n');
  }

  const reply = await askAi({
    provider: aiConfig.provider,
    model: aiConfig.model,
    apiKey: aiConfig.apiKey,
    system,
    prompt,
    imageDataUrl,
    maxTokens: 600,
    fetchImpl,
    retryDelayMs
  });
  const parsed = parseAiJson(reply);
  const pickedCat = categories.includes(parsed.category) ? parsed.category : '';
  const pairings = Array.isArray(parsed.pairings)
    ? parsed.pairings.map(p => String(p || '').trim()).filter(Boolean).slice(0, 4)
    : [];
  const freeAlternatives = Array.isArray(parsed.freeAlternatives)
    ? parsed.freeAlternatives.map(a => {
        const name = String((a && (a.name || a.family)) || a || '').trim();
        if (!name) return null;
        return {
          name,
          note: String((a && a.note) || 'Google Fonts · OFL').trim().slice(0, 64),
          url: 'https://fonts.google.com/specimen/' + encodeURIComponent(name).replace(/%20/g, '+')
        };
      }).filter(Boolean).slice(0, 3)
    : [];
  return {
    category: pickedCat,
    styleName: String(parsed.styleName || parsed.style || '').trim().slice(0, 48),
    madeBy: String(parsed.madeBy || '').trim().slice(0, 48),
    title: String(parsed.title || '').trim().slice(0, 72),
    tags: cleanAiTagList(parsed.tags, 9),
    summary: String(parsed.summary || '').trim().slice(0, 280),
    typeMeta: kind === 'type' ? {
      classification: String(parsed.classification || '').trim().slice(0, 48),
      creator: String(parsed.creator || '').trim().slice(0, 64),
      year: String(parsed.year || '').trim().slice(0, 12),
      whereToFind: String(parsed.whereToFind || '').trim().slice(0, 48),
      free: typeof parsed.free === 'boolean' ? parsed.free : undefined,
      pairings,
      freeAlternatives
    } : undefined
  };
}

module.exports = { askAi, buildSelectionPrompt, buildPageSummaryPrompt, DEFAULT_MODELS, PROVIDER_MODELS, listModels, classifyAssetWithAi, parseAiJson };
