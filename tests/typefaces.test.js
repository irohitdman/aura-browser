const test = require('node:test');
const assert = require('node:assert/strict');
const { complementaryHex, typefaceProfile, classifyWebsite } = require('../src/main/typefaces');

test('complementaryHex rotates hue 180 degrees for chromatic colors and returns contrast pair for neutrals', () => {
  const orangeComp = complementaryHex('#F57327');
  assert.equal(orangeComp.achromatic, false);
  assert.match(orangeComp.hex, /^#[0-9A-F]{6}$/);
  assert.notEqual(orangeComp.hex, '#F57327');

  const darkNeutral = complementaryHex('#121212');
  assert.equal(darkNeutral.achromatic, true);
  assert.match(darkNeutral.hex, /^#[0-9A-F]{6}$/);
});

test('typefaceProfile returns curated origin, classification tags, link, usage, and pairings', () => {
  const geist = typefaceProfile({ family: 'Geist', stack: 'Geist, sans-serif' });
  assert.equal(geist.family, 'Geist');
  assert.equal(geist.classification, 'Neo-grotesk Sans-serif');
  assert.ok(geist.creator.includes('Vercel'));
  assert.equal(geist.year, '2023');
  assert.ok(geist.url.startsWith('https://'));
  assert.ok(geist.usage.length > 20);
  assert.ok(Array.isArray(geist.pairings) && geist.pairings.length >= 2);
});

test('typefaceProfile synthesizes clean fallback metadata for unknown font families', () => {
  const custom = typefaceProfile({ family: 'Editorial Serif Custom', stack: 'Editorial Serif Custom, serif', licence: 'Web font' });
  assert.equal(custom.classification, 'Serif');
  assert.ok(custom.tags.includes('Serif'));
  assert.ok(custom.pairings.length >= 2);
  assert.ok(custom.url.startsWith('https://'));
  assert.ok(Array.isArray(custom.freeAlternatives) && custom.freeAlternatives.length >= 2);
});

test('classifyWebsite categorizes domains and produces an AI visual look summary', () => {
  const out = classifyWebsite({
    host: 'huxleysaga.com',
    title: 'Huxley Saga — Studio Freight',
    look: {
      dark: true,
      colours: [{ hex: '#0B0B0B', role: 'Background' }, { hex: '#F57327', role: 'Accent' }],
      faces: [{ family: 'Geist' }]
    }
  });
  assert.equal(out.category, 'Design Studio');
  assert.ok(out.aiSummary.length > 20);
});
