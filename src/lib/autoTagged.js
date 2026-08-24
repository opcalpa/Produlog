// Avgör om en granskad bildrad ska bära auto-tagged-märket.
//
// Bruten ur AiAnalysisDialog.handleApply 2026-08-25 för att den går att testa
// här men inte där. Regeln är liten men konsekvensen är inte: märket styr
// vilken hink bilden hamnar i när användaren filtrerar katalogen, och en
// felaktigt märkt rad ser pålitlig ut precis där den gör mest skada.
//
// HISTORIK — två fel, ett år isär i samma tre rader:
// 1. Ursprungligen märktes allt som hade en tagg. En tom eller osäker
//    gissning bar då märket. Åtgärdat med konfidenströskeln 0.5.
// 2. Tröskeln släppte ändå igenom FILNAMNSGISSNINGAR: när AI:n inte kunde
//    nås föll koden tillbaka på fallbackAnalysis, som sätter confidence 0.6
//    om filnamnet innehåller en känd SKU — alltså över tröskeln. Resultatet
//    var att heuristik gick in i katalogen märkt som AI-analys. Det upptäcktes
//    först när projektet visade sig sakna OPENAI_API_KEY och alltså ALDRIG
//    ha kört någon AI-analys i prod.
//
// Läxan i regeln: konfidens är inte samma sak som proveniens. En hög siffra
// från fel källa är farligare än en låg siffra från rätt.

export const AUTO_TAG_CONFIDENCE_THRESHOLD = 0.5;

/**
 * @param {object} row
 * @param {string} [row.imageRole]
 * @param {string} [row.productSku]
 * @param {string} [row.productCategory]
 * @param {number} [row.confidence]
 * @param {boolean} [row.fallback]  true = raden kom från filnamnet, inte AI:n
 * @returns {boolean}
 */
export function shouldAutoTag(row = {}) {
  const hasTag = !!(row.imageRole || row.productSku || row.productCategory);
  if (!hasTag) return false;
  if (row.fallback) return false;
  return (row.confidence ?? 0) >= AUTO_TAG_CONFIDENCE_THRESHOLD;
}
