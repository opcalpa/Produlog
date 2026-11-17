import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { TOUR_TARGETS, targetsForRoute, routeOfPath, routeForTarget } from '../../src/components/layout/tourTargets';
import { matchHelpTopic, routeCommand } from '../../src/agent/commandRules';
import { getHelperFaq } from '../../src/components/layout/helperContent';
import { normalizeProposals, buildUserMessage, allowedTargets } from '../../supabase/functions/agent-route/prompt.js';

// Kort `kaisa-knowledge-from-registry`: registret är Kaisas enda lista över
// ställen. De här testerna fäller bygget när registret och ytan glider isär —
// det var exakt så hon blev fyra månader efter (spec kaisa-roll-2026-11-16).

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(jsx?|tsx?)$/.test(f)) out.push(p);
  }
  return out;
}
const SRC = walk('src').filter((p) => !p.endsWith('tourTargets.js')).map((p) => readFileSync(p, 'utf8')).join('\n');
const LABELS = readFileSync('src/i18n/translations.js', 'utf8') + readFileSync('src/components/customizer/strings.js', 'utf8');

describe('platsregistret', () => {
  it('varje ankare finns som data-tour i koden', () => {
    const missing = Object.entries(TOUR_TARGETS)
      .filter(([, t]) => t.anchor !== false)
      .map(([id]) => id)
      .filter((id) => !SRC.includes(`data-tour="${id}"`) && !SRC.includes(`tour="${id}"`)
        && !SRC.includes(`'data-tour': '${id}'`) && !SRC.includes(`'${id}' : undefined`));
    expect(missing).toEqual([]);
  });

  it('varje etikett är den text som syns i appen, på båda språken', () => {
    const missing = [];
    for (const [id, t] of Object.entries(TOUR_TARGETS)) {
      if (t.labelIsDescription) continue;
      for (const lg of ['sv', 'en']) {
        if (!LABELS.includes(`'${t.label[lg]}'`)) missing.push(`${id}.${lg}: ${t.label[lg]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('varje post har vad den gör på båda språken och en sida', () => {
    for (const [id, t] of Object.entries(TOUR_TARGETS)) {
      expect(t.does?.sv, id).toBeTruthy();
      expect(t.does?.en, id).toBeTruthy();
      expect(['data', 'catalog', 'images', 'brand', 'studio', 'current'], id).toContain(t.surface);
    }
  });

  it('sidans egna ställen kommer först i Kaisas lista', () => {
    const list = targetsForRoute('studio', 'sv');
    const firstOther = list.findIndex((x) => x.page !== 'studio' && x.page !== 'every page');
    const lastStudio = list.map((x) => x.page).lastIndexOf('studio');
    expect(lastStudio).toBeLessThan(firstOther);
    expect(list).toHaveLength(Object.keys(TOUR_TARGETS).length);
  });

  it('demo och vanlig app hamnar på samma sida', () => {
    expect(routeOfPath('/demo/custom')).toBe('studio');
    expect(routeOfPath('/catalog')).toBe('catalog');
    expect(routeOfPath('/demo')).toBe('data');
    expect(routeForTarget('studio-share', true)).toBe('/demo/custom');
    expect(routeForTarget('brand-fetch', false)).toBe('/profile');
  });

  it('hjälpens FAQ läser svaret ur registret (inga gamla flik-namn)', () => {
    for (const lg of ['sv', 'en']) {
      const text = getHelperFaq(lg).map((f) => `${f.a} ${f.chips[0].label}`).join(' ');
      expect(text).not.toMatch(/\bTabeller\b|\bTables\b|Design-läget|Design mode/);
    }
  });
});

describe('regelroutern pekar ur samma register', () => {
  const cases = [
    ['var ändrar jag textstorleken?', 'section-format'],
    ['hur byter jag klubb?', 'studio-customer'],
    ['hur delar jag skissen med kunden?', 'studio-share'],
    ['var hittar jag mina skisser?', 'studio-sketches'],
    ['hur väljer jag bort produkter i katalogen?', 'catalog-products'],
    ['hur ändrar jag omslaget?', 'cover'],
    ['hur grupperar jag i kapitel?', 'group-by'],
    ['how do I export a pdf?', 'export'],
    ['hur byter jag mall?', 'section-template'],
    // Allmänna verb får inte vinna över ett riktigt ställe.
    ['hur ändrar jag loggan?', 'section-brand'],
    ['hur ändrar jag färgerna?', 'section-brand'],
    ['hur ändrar jag mallen?', 'section-template'],
    ['hur lägger jag till en produkt?', 'add-row'],
  ];
  for (const [q, target] of cases) {
    it(`"${q}" → ${target}`, () => expect(matchHelpTopic(q)).toBe(target));
  }

  it('lika läge avgörs av sidan hon står på', () => {
    // "dela" är både katalogens export och studions Dela.
    expect(matchHelpTopic('hur delar jag?', 'studio')).toBe('studio-share');
    expect(matchHelpTopic('hur delar jag?', 'catalog')).toBe('export');
  });

  it('routeCommand använder sidan i kontexten', () => {
    const p = routeCommand('hur delar jag?', { headers: [], products: [], route: 'studio' }, 'sv');
    expect(p[0]?.action?.target).toBe('studio-share');
  });
});

describe('AI-routerns vakt läser kontextens lista', () => {
  const targets = targetsForRoute('studio', 'sv');
  it('ett mål ur registret släpps igenom', () => {
    const out = normalizeProposals({ proposals: [{ type: 'show_me', target: 'studio-customer', text: 'x' }] }, { targets });
    expect(out[0]?.target).toBe('studio-customer');
  });
  it('ett påhittat mål stoppas', () => {
    const out = normalizeProposals({ proposals: [{ type: 'show_me', target: 'studio-magic', text: 'x' }] }, { targets });
    expect(out).toHaveLength(0);
  });
  it('en klient utan lista får de gamla sju', () => {
    expect(allowedTargets({})).toContain('section-template');
    expect(allowedTargets({})).not.toContain('studio-customer');
  });
  it('sidan och listan når prompten', () => {
    const msg = buildUserMessage({ text: 'hej', lang: 'sv', context: { route: 'studio', targets } });
    expect(msg).toContain('"route":"studio"');
    expect(msg).toContain('studio-customer');
  });
});
