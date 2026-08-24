// Vakt för auto-tagged-märket på AI-granskade bildrader.
//
// Märket styr vilken hink bilden hamnar i när katalogen filtreras. En rad som
// bär det ser pålitlig ut. Regeln har haft två separata buggar (se
// src/lib/autoTagged.js), varav den andra levde ända tills det visade sig att
// AI-analysen aldrig hade körts i prod — filnamnsgissningar hade märkts som
// AI-analys hela tiden.
//
// Kör: node --test tests/auto-tagged.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldAutoTag, AUTO_TAG_CONFIDENCE_THRESHOLD } from '../src/lib/autoTagged.js';

test('AI-rad med tagg och god konfidens märks', () => {
  assert.equal(shouldAutoTag({ imageRole: 'main', confidence: 0.9 }), true);
  assert.equal(shouldAutoTag({ productSku: 'NB-201', confidence: 0.75 }), true);
  assert.equal(shouldAutoTag({ productCategory: 'Pendants', confidence: 0.5 }), true);
});

test('FILNAMNSGISSNING märks ALDRIG — det här är hela buggen', () => {
  // fallbackAnalysis sätter exakt det här: confidence 0.6 när filnamnet
  // innehåller en känd SKU. Över tröskeln, alltså osynlig för den gamla vakten.
  assert.equal(shouldAutoTag({ productSku: 'NB-201', confidence: 0.6, fallback: true }), false);
  // Och inte heller när den är hög av andra skäl.
  assert.equal(shouldAutoTag({ imageRole: 'main', confidence: 0.99, fallback: true }), false);
});

test('låg konfidens märks inte, ens från AI:n', () => {
  assert.equal(shouldAutoTag({ imageRole: 'other', confidence: 0.49 }), false);
  assert.equal(shouldAutoTag({ imageRole: 'other', confidence: 0 }), false);
  assert.equal(shouldAutoTag({ imageRole: 'other' }), false); // confidence saknas
});

test('utan tagg spelar konfidensen ingen roll', () => {
  assert.equal(shouldAutoTag({ confidence: 1 }), false);
  assert.equal(shouldAutoTag({ imageRole: '', productSku: '', productCategory: '', confidence: 1 }), false);
  assert.equal(shouldAutoTag({}), false);
  assert.equal(shouldAutoTag(), false);
});

test('tröskeln är inklusiv och exporterad', () => {
  assert.equal(AUTO_TAG_CONFIDENCE_THRESHOLD, 0.5);
  assert.equal(shouldAutoTag({ imageRole: 'main', confidence: AUTO_TAG_CONFIDENCE_THRESHOLD }), true);
  assert.equal(shouldAutoTag({ imageRole: 'main', confidence: AUTO_TAG_CONFIDENCE_THRESHOLD - 0.01 }), false);
});
