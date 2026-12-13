/**
 * Ett planbeslut på appens språk. Planen (buildCatalogPlan) är ren och
 * språklös i sin kärna: den bär svenska standardtexter (label/value) plus
 * nycklar (labelKey/valueKey/valueArgs). Ytan översätter här, så en engelsk
 * användare inte får "Gruppering: Ingen (platt lista)" (Cowork-fynd 25 aug).
 * Saknas en nyckel eller översättning står den svenska texten kvar.
 */
export function decisionText(d, t, lang) {
  const tr = (key, args, fallback) => {
    if (!key || typeof t !== 'function') return fallback;
    const out = t(key, ...(args || []));
    return out && out !== key ? out : fallback;
  };
  const value = lang === 'en' && d.valueEn ? d.valueEn : tr(d.valueKey, d.valueArgs, d.value);
  return { label: tr(d.labelKey, null, d.label), value };
}
