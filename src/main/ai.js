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

async function askProviderOnce({ prov, mdl, key, sys, usr, fetchImpl }) {
  if (prov === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mdl)}:generateContent`;
    const body = { contents: [{ role: 'user', parts: [{ text: usr }] }] };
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
    messages.push({ role: 'user', content: usr });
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
    const body = { model: mdl, max_tokens: 1024, messages: [{ role: 'user', content: usr }] };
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

async function askAi({ provider = 'gemini', model, apiKey, system = '', prompt, fetchImpl = globalThis.fetch, retryDelayMs = 500 }) {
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
        return await askProviderOnce({ prov, mdl: candidate, key, sys, usr, fetchImpl });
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

module.exports = { askAi, buildSelectionPrompt, buildPageSummaryPrompt, DEFAULT_MODELS, PROVIDER_MODELS, listModels };
