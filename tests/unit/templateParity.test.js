// Handarbetsgrindens tänder (kort `tpl-parity-gate`).
//
// "En mall är ett sparat handarbete": varje nyckel en inbyggd mall sätter måste
// kunna skrivas av en synlig kontroll, med värdet inom kontrollens alternativ
// eller intervall — annars byggs kontrollen först eller värdet stryks.
//
// Testet läser registret `src/data/templateKeyRegistry.js` och fäller:
//   1. en nyckel utan klass (ny nyckel som smugit in)
//   2. ett värde utanför sin kontroll
//   3. en nyckel som dör i mapTemplateToDocumentStyles (når aldrig katalogen)
//   4. en känd lucka vars backlog-kort är stängt (registret har blivit inaktuellt)
//
// Bakgrund och mätning: specs/mall-verktyg-paritet-2026-08-28.md

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../src/data/catalogTemplates';
import {
  META_TEMPLATE_KEYS,
  META_STYLE_KEYS,
  CONTROLLED_STYLE_KEYS,
  CONTROLLED_TEMPLATE_KEYS,
  KNOWN_GAPS,
  PARTIAL_GAPS,
} from '../../src/data/templateKeyRegistry';

// Exporterad så grinden går att köra på en KANDIDAT (ett DNA-kort) innan mallen
// skrivs in i catalogTemplates.js — det är hela poängen med grind 0.
// `reg` byter ut registren — bara för A/B-proven här nedanför. Undantags-
// mekanismen (en känd lucka som släpper igenom EXAKT sina listade värden) måste
// gå att bevisa även när den riktiga lucklistan är tom, annars faller beviset
// bort i samma stund som sista luckan stängs — och då är grinden bara grön.
export function auditTemplate(template, reg = {}) {
  const CONTROLLED = reg.controlled || CONTROLLED_STYLE_KEYS;
  const GAPS = reg.gaps || KNOWN_GAPS;
  const PARTIAL = reg.partial || PARTIAL_GAPS;
  const problems = [];
  const styles = template.styles || {};
  const ds = mapTemplateToDocumentStyles(template);

  for (const key of Object.keys(template)) {
    if (META_TEMPLATE_KEYS.includes(key)) continue;
    if (CONTROLLED_TEMPLATE_KEYS[key]) continue;
    problems.push(`${template.id}.${key}: toppnivå-nyckel utan klass — registrera i templateKeyRegistry.js`);
  }

  for (const [key, value] of Object.entries(styles)) {
    if (META_STYLE_KEYS.includes(key)) continue;

    const control = CONTROLLED[key];
    const gap = GAPS[key];
    const partial = PARTIAL[key];

    // 1. klassad?
    if (!control && !gap && !partial) {
      problems.push(
        `${template.id}.styles.${key}: ny nyckel utan klass — registrera i templateKeyRegistry.js ` +
        `(METADATA, KONTROLLERAD med yta·gest·fil:rad, eller KÄND LUCKA med backlog-id)`
      );
      continue;
    }

    // En hel nyckel som är en känd lucka: inget värde att kontrollera.
    if (gap && !gap.values) continue;

    if (control) {
      // 2. värdet inom kontrollen
      const exempt = gap?.values?.includes(value);
      if (!exempt) {
        if (control.values && !control.values.includes(value)) {
          problems.push(
            `${template.id}.styles.${key} = ${JSON.stringify(value)} finns inte i kontrollen ` +
            `(${control.where}). Tillåtna: ${control.values.map((v) => JSON.stringify(v)).join(', ')}`
          );
        }
        if (control.accepts && !control.accepts(value)) {
          problems.push(
            `${template.id}.styles.${key} = ${JSON.stringify(value)} går inte att uttrycka i kontrollen (${control.where})`
          );
        }
        if (typeof value === 'number' && (control.min != null || control.max != null)) {
          const lo = control.min ?? -Infinity;
          const hi = control.max ?? Infinity;
          if (value < lo || value > hi) {
            problems.push(
              `${template.id}.styles.${key} = ${value} ligger utanför reglaget [${control.min}, ${control.max}] ` +
              `(${control.where}) — reglaget klämmer, så mallens värde går förlorat vid första beröring`
            );
          }
        }
      }

      // 3. når nyckeln katalogen?
      // Ett FALSKT värde får saknas: mappningen har en truthy-vakt och "av" ser
      // likadant ut som "inte satt" i renderaren.
      const target = control.mapsTo === null ? null : (control.mapsTo ?? key);
      if (target && value && !(target in ds)) {
        problems.push(
          `${template.id}.styles.${key}: dör i mapTemplateToDocumentStyles — når aldrig katalogen. ` +
          `Antingen mappas den, eller stryks ur mallen.`
        );
      }
    }
  }
  return problems;
}

describe('Handarbetsgrinden — mall ↔ verktyg-paritet', () => {
  it('varje nyckel i varje inbyggd mall är klassad, uttryckbar och når katalogen', () => {
    const problems = CATALOG_TEMPLATES.flatMap(auditTemplate);
    expect(problems).toEqual([]);
  });

  it('varje känd lucka pekar på ett ÖPPET backlog-kort', () => {
    const backlog = readFileSync(resolve(process.cwd(), 'BACKLOG.md'), 'utf8');
    const status = {};
    for (const m of backlog.matchAll(/^id: (\S+)\s*$[\s\S]*?^status: (\S+)\s*$/gm)) {
      status[m[1]] = m[2];
    }
    const problems = [];
    for (const [key, gap] of Object.entries({ ...KNOWN_GAPS, ...PARTIAL_GAPS })) {
      const st = status[gap.card];
      if (!st) {
        problems.push(`${key}: kortet ${gap.card} finns inte i BACKLOG.md`);
      } else if (st === 'done' || st === 'archived') {
        problems.push(`${key}: kortet ${gap.card} är ${st} — ta bort nyckeln ur KNOWN_GAPS och lägg den i CONTROLLED_STYLE_KEYS`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('registret listar ingen lucka som inte längre finns i någon mall', () => {
    const used = new Set(CATALOG_TEMPLATES.flatMap((t) => Object.keys(t.styles || {})));
    const stale = Object.keys({ ...KNOWN_GAPS, ...PARTIAL_GAPS }).filter((k) => !used.has(k));
    expect(stale, 'luckor för nycklar ingen mall sätter längre — städa registret').toEqual([]);
  });

  // ── A/B: grinden måste kunna bli RÖD, annars bevisar den ingenting ──────────
  describe('grinden fäller det den ska (A/B)', () => {
    const base = CATALOG_TEMPLATES[0];
    const withStyles = (patch) => ({ ...base, id: 'probe', styles: { ...base.styles, ...patch } });

    it('RÖD på en påhittad nyckel', () => {
      const p = auditTemplate(withStyles({ frobnicate: 'yes' }));
      expect(p.join('\n')).toMatch(/probe\.styles\.frobnicate: ny nyckel utan klass/);
    });

    it('RÖD på ett tal utanför reglaget', () => {
      const p = auditTemplate(withStyles({ sectionSpacing: 99 }));
      expect(p.join('\n')).toMatch(/sectionSpacing = 99 ligger utanför reglaget \[0, 60\]/);
    });

    it('RÖD på ett enum-värde kontrollen inte har', () => {
      const p = auditTemplate(withStyles({ coverLayout: 'foo' }));
      expect(p.join('\n')).toMatch(/coverLayout = "foo" finns inte i kontrollen/);
    });

    it('RÖD på ett bildförhållande som inte går att välja', () => {
      const p = auditTemplate(withStyles({ productImageRatio: '5:7' }));
      expect(p.join('\n')).toMatch(/productImageRatio = "5:7" finns inte i kontrollen/);
    });

    it('RÖD på en nyckel som dör i mappningen (regressionen tpl-thumbnail-truth)', () => {
      const p = auditTemplate(withStyles({ tableStripeBg: '#eeeeee' }));
      expect(p.join('\n')).toMatch(/tableStripeBg: ny nyckel utan klass/);
    });

    it('GRÖN på dagens elva mallar', () => {
      expect(CATALOG_TEMPLATES.flatMap(auditTemplate)).toEqual([]);
    });

    it('luckans undantag gäller BARA de listade värdena', () => {
      // Bevisas mot ett SYNTETISKT register: den riktiga lucklistan är tom sedan
      // de fem tpl-korten stängde alla tio, men mekanismen måste ändå ha tänder
      // för nästa mall som behöver den.
      const reg = {
        controlled: { ...CONTROLLED_STYLE_KEYS, coverLayout: { where: 'prov', values: ['center-low'] } },
        gaps: { coverLayout: { card: 'tpl-cover-archetypes-selectable', values: ['type-led'] } },
      };
      expect(auditTemplate(withStyles({ coverLayout: 'type-led' }), reg)).toEqual([]);
      expect(auditTemplate(withStyles({ coverLayout: 'bogus' }), reg).length).toBe(1);
    });

    it('de tre kompositionerna som saknades går nu att VÄLJA, inte bara undantas', () => {
      // Skillnaden mot testet ovan: här används det RIKTIGA registret. Blir
      // någon av dem borttagen ur PAGE_LAYOUTS.front faller det här.
      for (const v of ['type-led', 'band-bottom', 'frame']) {
        expect(auditTemplate(withStyles({ coverLayout: v })), v).toEqual([]);
      }
      expect(auditTemplate(withStyles({ coverLayout: 'bogus' })).length).toBe(1);
    });

    it('RÖD på ett skiftläge som inte finns i kontrollen', () => {
      const p = auditTemplate(withStyles({ productNameTransform: 'lowercase' }));
      expect(p.join('\n')).toMatch(/productNameTransform = "lowercase" finns inte i kontrollen/);
    });

    it('RÖD på en opacitet under reglagets golv', () => {
      const p = auditTemplate(withStyles({ descOpacity: 10 }));
      expect(p.join('\n')).toMatch(/descOpacity = 10 ligger utanför reglaget \[30, 100\]/);
    });
  });
});
