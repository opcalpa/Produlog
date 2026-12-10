# Mallen ska bära märket, inte tvätta bort det (2026-12-10)

- **Action:** butiksimporten av tonnfurniture.com mättes led för led (vad lästes, vad sparades, vad nådde sidan), i alla elva mallar.
- **Goal:** Calle kan säga ja eller nej till tre regler som gör att en importerad katalog ser ut som butiken den kom från, och arbetshästen kan bygga dem utan fler beslut.
- **Evidence:** Calles syster provade Tonn och kände inte igen märket (upplevt). Mätningen nedan (sett, 10 dec, localhost mot prod-API, gäst i eget fönster).
- **Measure:** samma import efter bygget: krämfärgat papper, bilderna i färg, det gröna som yta. Calle och systern ser det utan att få det utpekat.
- **Plan B:** känns det fortfarande inte som märket när de tre reglerna är inne ligger felet i formen (layout, typsnitt), inte i färgen. Då ritas ett förslag på en startmall som utgår från butikens förstasida, och vi slutar justera paletten.

Källa: https://tonnfurniture.com/
Bilder: `specs/bilder/2026-12-10-tonn-sajt.png` och `specs/bilder/2026-12-10-tonn-katalog.png`.

## 1. Mätningen

Importen läser rätt. Det som går förlorat går förlorat i mallen.

| Det som bär märket | På tonnfurniture.com | Läst och sparat | Når katalogen (Nordic Minimal, förvald) |
|---|---|---|---|
| Papper | krämvitt `#f5efe8` på hela sidan | ja, `#f5efe8` | nej, sidan är `#ffffff` |
| Märkesfärg | mörkt mossgrön `#3b3900` som fyllda ytor (band, knappar) | ja, `#3b3900` | bara som pristext 9 pt, ett streck och 10 % kantlinje. Ingen yta |
| Bilder | miljöbilder i färg | ja, tre stycken (omslag, varumärkessida, kollektionssida) | alla tre svartvita: `grayscale(1) contrast(1.05)` |
| Typsnitt | Jost i rubrik och text (står i temat) | nej, fälten är tomma | Playfair Display och DM Sans |
| Logga | ordmärke | ja | ja |

En av fem når sidan hel. Det förklarar känslan: sidan är korrekt men kunde vara vems som helst.

Samma tre färger genom alla elva mallar (räknat med `templateApplyPatch`, inte ritat):

| Mall | Papper | Bildfilter |
|---|---|---|
| Nordic Minimal, Tokyo Precision, Rayon Pro | `#ffffff` | svartvitt |
| Monochrome Lookbook | `#fdfdfd` | svartvitt |
| Warm Sand | `#eae6df` | svartvitt + sepia |
| Editorial Bold | `#f5f0eb` | inget |
| Aesop Clean | `#d9d3cc` | inget |
| Luxury Noir | `#121212` | inget (omslagets mörkning är inte mätt) |
| Swiss Index, Nordic Grid, Japanese Margin | `#e8eef3`, `#fbfbfa`, `#f3f4f2` | inget |

Ingen mall ger butikens papper. Fem av elva, och tre av de sex startmallarna, tar färgen ur bilderna.

Inte mätt: hur Editorial, Noir och Aesop faktiskt ritar omslagsbilden (systern upplevde alla som tonade), och varför Jost inte sparades.

## 2. Domen

Modellen är redan bestämd och står i `src/lib/applyTemplate.js`: mallen äger formen, varumärket äger identiteten (papper, text, accent, typsnitt). Koden följer den inte på tre punkter, och alla tre är samma fel: mallens stämning behandlas som form.

**Bildernas färg är identitet.** Filtret (`src/lib/coverTreatments.js`) byggdes för att en dålig bild inte ska fälla omslaget. Det skälet håller för en okänd bild. Det håller inte för bilden märket självt valt till sin förstasida, för den är redan art-directad av dem. För ett möbelmärke är bilden dessutom paletten: Tonns färg sitter i väggarna och bokryggarna, inte i temat.

**Pappret är identitet, och den största ytan.** Strategin "Tyst" behåller mallens vita duk "för läsbarhet", men butikens papper är en färg hon redan läser text på. Åtta av elva mallar slänger den, tre blandar in 14 %.

**En märkesfärg som bara är text syns inte.** På sajten är det gröna en yta. I katalogen är det ett pris. En mörk märkesfärg kan ta platsen där mallen har sina mörka neutrala ytor.

Typsnittet är den fjärde. Där finns ett tidigare beslut (13 nov: ett typsnitt en avläsning gissat ska inte platta ut mallens typografi). Jost står uttryckligen i butikens tema, det är ingen gissning. Frågan till Calle står i §4.

## 3. Reglerna

1. **Bilderna följer samma val som färgerna.** Katalogen har redan valet Färger: Mallens eller Varumärkets (`brandColours`). Står det på Varumärkets visas specialsidornas bilder i sina egna färger. Mallens filter gäller när hon valt Mallens, och i en katalog utan importerat märke (som i dag). Undantag: Monochrome Lookbook, där svartvitt är mallens form och står i namnet. Kontrollen finns redan (Färg på bilden → Alla sidor), så hon kan alltid välja tillbaka.
2. **Butikens papper blir katalogens papper** när det är ljust och mallen är ljus. Mallens övriga ytor flyttas till det nya pappret med samma styrka som förut. Räknaren finns: `tonedStyles` gör precis det för ljus och mörk ton. Mörka mallar förankras som i dag.
3. **En mörk märkesfärg tar mallens mörka neutrala ytor** (kapitelband, baksida) när vit text håller 4,5:1 mot den. Ritas som förslag först: den ändrar mer än de två andra.

Nollregression: en katalog utan importerade färger får exakt det den får i dag.

## 4. Öppet för Calle

- Typsnitt: ska ett typsnitt som står uttryckligen i butikens tema räknas som märkets vid en färsk import? Det ändrar beslutet från 13 nov. Min bedömning: ja, för att Jost mot Playfair är halva skillnaden på bilden, men bara när temat säger det rakt ut och typsnittet går att ladda.
- Ordning: regel 1 och 2 är små och ligger på vägen till första WOW:et, som är det utskicken leder till. De går före nya förmågor men efter samtalen (`specs/lagesanalys-traction-2026-11-11.md`).

## 5. Calles beslut samma dag

EN växel för hela utseendet (papper, färger, ytor, typsnitt, bildernas färg), förvald på Varumärkets efter varje butiksimport som läst något, mallen som fallback per del, ett klick tillbaka. Typsnittsfrågan i §4 är därmed besvarad med ja, och regel 3 byggs i samma följd i stället för att ritas först. Ingen domare av bildernas skönhet byggs: skälet och stegen står i kortet `brand-identity-from-store-url`, läget 10 dec. Mallarnas art direction och vägen utan butik är parkerade i `templates-art-direction-bar`.
