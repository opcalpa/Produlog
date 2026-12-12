import { describe, it, expect } from 'vitest';
import { hasAiKey } from '../../src/utils/aiImageAnalyzer';

// Kort `lib-small-fixes`: AI-analysen kräver inloggning (analyzeImage faller
// tillbaka på filnamnsgissning utan session). En utloggad ska aldrig erbjudas
// "analysera med AI" och sedan få gissningen.
describe('AI-analys erbjuds bara den som är inloggad', () => {
  it('utloggad: aldrig', () => {
    expect(hasAiKey(false)).toBe(false);
    expect(hasAiKey()).toBe(false);
  });

  it('inloggad: när appen har en server att fråga', () => {
    expect(hasAiKey(true)).toBe(!!import.meta.env.VITE_SUPABASE_URL);
  });
});
