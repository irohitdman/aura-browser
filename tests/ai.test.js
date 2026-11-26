const test = require('node:test');
const assert = require('node:assert/strict');

const { askAi, buildSelectionPrompt, buildPageSummaryPrompt } = require('../src/main/ai');

test('askAi throws clear error when API key is missing', async () => {
  await assert.rejects(
    () => askAi({ provider: 'gemini', model: 'gemini-2.5-flash', apiKey: '', prompt: 'hi' }),
    /API key is not configured/i
  );
});

test('askAi formats Gemini, OpenAI, and Anthropic requests accurately', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    if (url.includes('generativelanguage.googleapis.com')) {
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Gemini reply' }] } }] }) };
    }
    if (url.includes('api.openai.com')) {
      return { ok: true, json: async () => ({ choices: [{ message: { content: 'OpenAI reply' } }] }) };
    }
    if (url.includes('api.anthropic.com')) {
      return { ok: true, json: async () => ({ content: [{ text: 'Claude reply' }] }) };
    }
    throw new Error('unexpected url ' + url);
  };

  const g = await askAi({ provider: 'gemini', model: 'gemini-2.5-flash', apiKey: 'g-key', system: 'sys', prompt: 'hello', fetchImpl: mockFetch });
  assert.equal(g, 'Gemini reply');
  assert.equal(calls[0].headers['x-goog-api-key'], 'g-key');

  const o = await askAi({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'o-key', system: 'sys', prompt: 'hello', fetchImpl: mockFetch });
  assert.equal(o, 'OpenAI reply');
  assert.equal(calls[1].headers.Authorization, 'Bearer o-key');

  const a = await askAi({ provider: 'anthropic', model: 'claude-sonnet-4-20250514', apiKey: 'a-key', system: 'sys', prompt: 'hello', fetchImpl: mockFetch });
  assert.equal(a, 'Claude reply');
  assert.equal(calls[2].headers['x-api-key'], 'a-key');
  assert.equal(calls[2].headers['anthropic-version'], '2023-06-01');
});

test('buildSelectionPrompt and buildPageSummaryPrompt include action, language, and content', () => {
  const tr = buildSelectionPrompt('translate', 'Bonjour le monde', 'English');
  assert.match(tr.prompt, /English/);
  assert.match(tr.prompt, /Bonjour le monde/);

  const pg = buildPageSummaryPrompt('Huxley Saga', 'https://huxleysaga.com', 'Sci-fi interactive universe.');
  assert.match(pg.prompt, /Huxley Saga/);
  assert.match(pg.prompt, /Sci-fi interactive universe/);
});
