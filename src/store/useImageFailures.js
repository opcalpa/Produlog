import { create } from 'zustand';

// Bilder som inte gick att LADDA — skilt från bilder som inte FINNS
// (kortet `ur-goatlane-image-fail-placeholder`).
//
// BEVISET (Calle, 2026-09-01): han importerade en riktig butik, fick
// bokstavscirklar i stället för produktbilder och rapporterade det som "bilderna
// blir såhär?". Mätningen visade att feeden hade bilder på 76 av 76 produkter
// och att två omkörningar renderade allihop — hans session hade helt enkelt
// tappat hämtningarna. En omladdning hade räckt. Det kunde han omöjligt veta,
// för renderarna ritar EXAKT samma bokstavscirkel i båda fallen:
//
//   · produkten saknar bild        → cirkel med initialen   (korrekt, lugnt)
//   · bilden gick inte att ladda   → cirkel med initialen   (en lögn genom tystnad)
//
// Panelen ljuger alltså genom att inte säga något — samma defektklass som
// kryssrutan som ljög och miniatyren som visade färger sidan aldrig gjorde.
//
// 🔑 TRÖSKELN ÄR POÄNGEN. En enstaka trasig bild-URL är vardag i en handlares
// data och ska INTE ta över skärmen — den hör hemma på sitt eget kort. Först när
// felet är SYSTEMISKT (flera bilder på en gång, dvs. nätverket och inte datan)
// är det värt en gemensam väg tillbaka. Därför räknar den här storen, i stället
// för att varje kort skriker för sig.
const SYSTEMIC = 3;

const useImageFailures = create((set, get) => ({
  /** { [src]: true } — bilder vars <img> gav onError. */
  failed: {},
  /** Räknare som tvingar om-montering av <img> vid ett nytt försök. */
  retryToken: 0,

  /** En bild gav onError. Idempotent — samma src räknas en gång. */
  note(src) {
    if (!src || get().failed[src]) return;
    set({ failed: { ...get().failed, [src]: true } });
  },

  /** En bild laddade. Rensar den ur listan (t.ex. efter ett lyckat omförsök). */
  noteOk(src) {
    if (!src || !get().failed[src]) return;
    const next = { ...get().failed };
    delete next[src];
    set({ failed: next });
  },

  /**
   * Försök igen — utan att ladda om sidan.
   *
   * Att nollställa listan OCH bumpa token gör att varje <img> monteras om och
   * hämtar på nytt. Lyckas det försvinner rutan av sig själv; misslyckas det
   * fylls listan på igen och rutan kommer tillbaka. Ingen timer, inget
   * gissande — tillståndet berättar sanningen i båda fallen.
   */
  retry() {
    set({ failed: {}, retryToken: get().retryToken + 1 });
  },

  /** Rensa allt (byte av katalog/varumärke). */
  reset() {
    set({ failed: {}, retryToken: 0 });
  },
}));

/** Antal bilder som inte kunde laddas. */
export function failureCount(state) {
  return Object.keys(state.failed).length;
}

/** Är felet systemiskt — alltså nätverket och inte handlarens data? */
export function isSystemic(state) {
  return failureCount(state) >= SYSTEMIC;
}

export { SYSTEMIC };
export default useImageFailures;
