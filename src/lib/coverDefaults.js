// Omslagets FÄRDIGA text — inte en halvtransparent platshållare.
//
// Calle 2026-09-08: *"det ska ju vara en känsla, inspiration för vad man kan
// göra … så inte bara halvtransparent placeholder utan faktiskt text menar
// jag."* En platshållare säger "fyll i mig"; en riktig rad säger "så här kan
// det se ut" — och den går att redigera, flytta och stryka som vilken text som
// helst, vilket en platshållare aldrig gjorde.
//
// 🔑 VARFÖR INTE "FALL/WINTER 2026" (Calles egen invändning, och den håller):
// en säsong blir fel två gånger om året och pinsam i mars. Den kräver antingen
// en uträkning vid render eller en städning vi kommer glömma. `Volume One`
// åldras aldrig, och bär dessutom rätt betydelse för det Produlog faktiskt
// gör: sortimentskataloger för skönhet, mode och FMCG — inte bara modesäsonger.
export const DEFAULT_COVER_EYEBROW = 'Volume One';

// Titeln komponeras av varumärkets eget namn när vi känner det (URL-importen
// gör det alltid) — annars står den för sig själv. Aldrig "Brandname" som ord:
// en platshållartext som läcker ut i en delad PDF är värre än en tom rad.
export function defaultCoverTitle(brandName = '') {
  const brand = String(brandName || '').trim();
  return brand ? `${brand} — The Collection` : 'The Collection';
}
