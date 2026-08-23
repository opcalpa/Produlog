#!/usr/bin/env node
// TEMPLATE DNA — extrahera, jämför, grinda. Grind 2 i template-fabriken.
//
//   node evals/template-dna/run.mjs                 # baseline: DNA + distinkthetsmatris
//   node evals/template-dna/run.mjs --write         # skriv om dna.json (baseline-artefakten)
//   node evals/template-dna/run.mjs --check <id>    # grinda EN befintlig mall mot de övriga
//   node evals/template-dna/run.mjs --file <p.json> # grinda en KANDIDAT som ännu inte finns i koden
//   node evals/template-dna/run.mjs --verbose
//
// Grind-läget är själva poängen: innan en ny mall får byggas ska den bevisa att
// den är en EGEN mall och inte en omfärgning — minst 3 axlar från varenda
// befintlig, plus minst ett eget signaturdrag. Exit 1 när den inte gör det.
//
// --file är fabrikens regel (c): DNA-kortet skrivs INNAN en rad kod. Filen är
// ett mall-objekt ({id, name, styles:{…}}) — samma form som en post i
// CATALOG_TEMPLATES — så en godkänd kandidat kan klistras rakt in i biblioteket.
//
// Ingen LLM, ingen browser, ingen I/O utöver dna.json — ren dataanalys av
// src/data/catalogTemplates.js.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CATALOG_TEMPLATES } from '../../src/data/catalogTemplates.js';
import { AXES, SIGNATURE_TRAITS, dnaOf, axisDistance, signatureOf, unclassifiedFonts, renderabilityIssues, RULES } from './schema.mjs';
import { FONT_LIST } from '../../src/hooks/useGoogleFonts.js';

const here = dirname(fileURLToPath(import.meta.url));
const dnaPath = join(here, 'dna.json');

const args = process.argv.slice(2);
const write = args.includes('--write');
const verbose = args.includes('--verbose');
const check = args.includes('--check') ? args[args.indexOf('--check') + 1] : null;
const file = args.includes('--file') ? args[args.indexOf('--file') + 1] : null;

const library = CATALOG_TEMPLATES.map(dnaOf);
const traitLabel = Object.fromEntries(SIGNATURE_TRAITS.map((t) => [t.id, t.label]));

// — grind-läge: en kandidat mot resten —
if (check || file) {
  let candidate;
  let others;
  let candidateStyles = {};
  if (file) {
    let raw;
    try {
      raw = JSON.parse(readFileSync(file, 'utf8'));
    } catch (err) {
      console.error(`Kunde inte läsa kandidatfilen ${file}: ${err.message}`);
      process.exit(2);
    }
    if (!raw || !raw.styles) {
      console.error('Kandidatfilen måste vara ett mall-objekt med ett styles-fält, t.ex. {"id":"…","name":"…","styles":{…}}');
      process.exit(2);
    }
    candidate = dnaOf({ id: raw.id || 'kandidat', name: raw.name || raw.id || 'Kandidat', styles: raw.styles });
    candidateStyles = raw.styles;
    // En kandidat med samma id som en befintlig mall grindas mot de ÖVRIGA
    // (annars jämför man den med sig själv och får 0 axlars avstånd).
    others = library.filter((d) => d.id !== candidate.id);
  } else {
    candidate = library.find((d) => d.id === check);
    if (!candidate) {
      console.error(`Ingen mall med id "${check}". Finns: ${library.map((d) => d.id).join(', ')}`);
      process.exit(2);
    }
    others = library.filter((d) => d.id !== check);
    candidateStyles = CATALOG_TEMPLATES.find((t) => t.id === check)?.styles || {};
  }
  console.log(`template-dna · grindar "${candidate.name}" mot ${others.length} befintliga\n`);

  const errors = [];
  let closest = null;
  for (const other of others) {
    const { distance, differing } = axisDistance(candidate, other);
    if (!closest || distance < closest.distance) closest = { other, distance, differing };
    if (distance < RULES.minAxisDistance) {
      const shared = AXES.filter((a) => !differing.includes(a.id)).map((a) => a.id);
      errors.push(
        `för lik ${other.name}: skiljer bara på ${distance} axlar (krav ${RULES.minAxisDistance}) — delar ${shared.join(', ')}`
      );
    }
  }

  // Räkna unika drag mot kandidaten + de ÖVRIGA. (Att skicka `library` vore fel
  // åt två håll: en --file-kandidat med nytt id saknas där, så dess äkta
  // signatur skulle räknas som 0 hållare och falla bort; en --check-mall finns
  // där och skulle räknas dubbelt.)
  // Renderbarhet: lovar kortet något motorn inte kan bygga? Fäller, eftersom
  // en tyst fallback gör hela DNA-kortet osant.
  const rend = renderabilityIssues(candidateStyles, FONT_LIST);
  for (const issue of rend.errors) errors.push(`orenderbart: ${issue}`);

  const scope = [candidate, ...others];
  const sig = signatureOf(candidate, scope);
  if (sig.count < RULES.minSignature) {
    const shared = candidate.traits.map((t) => {
      const holders = others.filter((o) => o.traits.includes(t)).map((o) => o.name);
      return `${traitLabel[t]} (delas med ${holders.join(', ')})`;
    });
    errors.push(
      `inget eget uttryck — varken unikt drag eller unikt axelvärde${shared.length ? `; bär bara delade drag: ${shared.join('; ')}` : ''}`
    );
  }

  for (const w of rend.warnings) console.log(`      ⚠ ${w}`);
  if (rend.warnings.length) console.log('');

  if (!errors.length) {
    console.log(`  \u2713 ${candidate.name}`);
    console.log(`      närmast: ${closest.other.name} (${closest.distance} axlar isär)`);
    if (sig.traits.length) console.log(`      egna drag:  ${sig.traits.map((t) => traitLabel[t]).join(', ')}`);
    if (sig.axes.length) console.log(`      ensam om:   ${sig.axes.map((a) => `${a.label}=${a.value}`).join(', ')}`);
    process.exit(0);
  }
  console.log(`  ✗ ${candidate.name}`);
  for (const e of errors) console.log(`      ${e}`);
  process.exit(1);
}

// — baseline-läge: hela biblioteket —
console.log('template-dna · baseline för biblioteket\n');

for (const dna of library) {
  const sig = signatureOf(dna, library);
  const mark = sig.count >= RULES.minSignature ? '\u2713' : '!';
  console.log(`  ${mark} ${dna.name}`);
  if (verbose) {
    for (const axis of AXES) console.log(`      ${axis.label.padEnd(16)} ${dna.axes[axis.id]}`);
  }
  if (sig.traits.length) console.log(`      egna drag:  ${sig.traits.map((t) => traitLabel[t]).join(', ')}`);
  if (sig.axes.length) console.log(`      ensam om:   ${sig.axes.map((a) => `${a.label}=${a.value}`).join(', ')}`);
  if (!sig.count) console.log('      — INGET EGET UTTRYCK —');
}

// Distinkthetsmatris: minsta avstånd per mall = hur nära sin närmaste släkting.
console.log('\n  närmaste släkting (axel-avstånd):');
const tooClose = [];
for (const dna of library) {
  let nearest = null;
  for (const other of library) {
    if (other.id === dna.id) continue;
    const { distance, differing } = axisDistance(dna, other);
    if (!nearest || distance < nearest.distance) nearest = { other, distance, differing };
  }
  const flag = nearest.distance < RULES.minAxisDistance ? '  ← UNDER KRAVET' : '';
  console.log(`      ${dna.name.padEnd(18)} ${nearest.distance} från ${nearest.other.name}${flag}`);
  if (nearest.distance < RULES.minAxisDistance) tooClose.push([dna, nearest]);
}

// Axel-spridning: en axel där alla mallar har samma värde bär ingen information
// och är en blind fläck i biblioteket — den är värd att veta om.
console.log('\n  axel-spridning (unika värden av ' + library.length + '):');
for (const axis of AXES) {
  const values = library.map((d) => d.axes[axis.id]);
  const uniq = [...new Set(values)];
  const note = uniq.length === 1 ? '  ← alla lika, blind fläck' : '';
  console.log(`      ${axis.label.padEnd(16)} ${uniq.length}${note}`);
  if (verbose) console.log(`          ${uniq.join(' · ')}`);
}

// VITA FLÄCKAR — värden en formgivare rimligen kan sträcka sig efter men som
// INGEN mall i biblioteket använder. Det är fabrikens riktningsgivare: en ny
// mall som fyller flera vita fläckar är per konstruktion distinkt, och täcker
// en smak biblioteket i dag inte kan möta.
console.log('\n  vita fläckar (värden i domänen som ingen mall använder):');
const gaps = [];
for (const axis of AXES) {
  if (!axis.domain) continue;
  const used = new Set(library.map((d) => d.axes[axis.id]));
  const missing = axis.domain.filter((v) => !used.has(v));
  if (missing.length) {
    gaps.push({ axis, missing });
    console.log(`      ${axis.label.padEnd(16)} ${missing.join(' · ')}`);
  }
}
if (!gaps.length) console.log('      (inga — biblioteket täcker hela domänen)');

// Blind fläck i verktyget självt: en oklassad typsnittsfamilj gör
// typsnittspar-axeln oskarp, så den ska synas i stället för att tigas ihjäl.
const unclassified = unclassifiedFonts(CATALOG_TEMPLATES);
if (unclassified.length) {
  console.log(`\n  ⚠ oklassade typsnitt (faller på formbaserad gissning): ${unclassified.join(', ')}`);
}

const noSignature = library.filter((d) => signatureOf(d, library).count < RULES.minSignature);

if (write) {
  const payload = {
    _comment:
      'BASELINE-DNA för mallbiblioteket. Genererad av evals/template-dna/run.mjs --write. ' +
      'Läses av fabrikens grind 2: en ny mall måste skilja sig ' + RULES.minAxisDistance +
      ' axlar från varenda post här och bära minst ' + RULES.minSignature + ' eget uttryck.',
    rules: RULES,
    axes: AXES.map((a) => ({ id: a.id, label: a.label, why: a.why })),
    templates: library.map((d) => ({
      ...d,
      signature: signatureOf(d, library),
    })),
  };
  writeFileSync(dnaPath, JSON.stringify(payload, null, 2) + '\n');
  console.log(`\n  skrev ${dnaPath}`);
} else {
  // Driftvakt: om datan ändrats sedan baseline skrevs, säg till (inte fäll).
  try {
    const saved = JSON.parse(readFileSync(dnaPath, 'utf8'));
    const savedAxes = JSON.stringify(saved.templates.map((t) => t.axes));
    const nowAxes = JSON.stringify(library.map((t) => t.axes));
    if (savedAxes !== nowAxes) {
      console.log('\n  ⚠ dna.json är inaktuell (mall-datan har ändrats) — kör med --write');
    }
  } catch { /* ingen baseline ännu */ }
}

console.log(
  `\n${library.length} mallar · ${noSignature.length} utan eget uttryck · ${tooClose.length} under axel-kravet`
);
// Baseline-läget rapporterar, det fäller inte: de 7 befintliga är shippade och
// levande. Grinden (--check) är det som fäller, och den gäller nya kandidater.
process.exit(0);
