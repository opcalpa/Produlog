# Användarfeedback: Thor Olof Philogène, 2026-08-26 (brief till Produlog-agenten)

*Källa: Calles egna anteckningar samma kväll (inspelningen blev 0 byte), 30 min video.
Vem: medgrundare/VD Stravito (Comcast, Electrolux, Danone som kunder), tidigare CRO på iZettle
där han byggde growth-organisationen från 1 till 200 personer. Kommersiell ledare som blev
grundare-VD, alltså exakt den typ av person som avgör om ett bygge kan bli ett bolag.
Referat, inte citat. Ordnat efter hur hårt han tryckte.*

## Vad han sa (gäller båda produkterna)

1. **Sluta koda. Inte en rad till.** Ersättningen är samtal med användare, tio i veckan.
   "Det ger guld." Religionen ska vara användare, inte features.
2. **Välj EN produkt.** Produlog och Renofine samtidigt går inte.
3. **Välj EN kund inom den.** Prislapp är inte hela kalkylen: många små som churnar mot få
   stora som stannar. Volym mot uthållighet.
4. **Vitamin eller smärtstillande?** Det ena är nödvändigt, det andra trevligt. Vet vilket du bygger.
5. **Testet för nödvändighet:** vad är alternativet till appen? Hur lätt byter kunden om appen
   försvinner i morgon? Hur ont gör det? Litet svar = vitamin.
6. **Vem på kundbolaget säljer jag TILL?** Salesforce säljs inte till säljare utan till
   sales managers. Skillnaden styr hela produkten.
7. **PMF är inte ett par betalande kunder.** PMF är när förfrågningarna inte går att hinna med.
8. Y Combinator, starkt rekommenderat.
9. Kapital förutsätter svar på allt ovan.

## Det som var specifikt för Produlog

- Produlog **stack ut visuellt**: öga för detaljer, helhet, kommersiellt tänk. Det är på riktigt,
  och det är inte det som avgör.
- Calle primade frågan "finns en kil in hos Electrolux/Danone-typen av kund, eller är det ett
  småbolagsverktyg?" **Thor svarade inte på den.** Han bytte nivå: innan kilen spelar roll måste
  Calle veta VEM kunden är och om produkten är nödvändig. Kil-frågan står alltså kvar obesvarad,
  medvetet.
- På frågan vem den typiska användaren är svarade Calle "SMB och startups", med motiveringen att
  han själv satt där när idén kom. Thor: rätt sätt att HITTA ett problem, men **egen smärta är
  inte bevis för vem som betalar.** Ett urval på en person, som dessutom är byggaren, är inte
  validering. **"SMB/startup" är en hypotes tills tio samtal säger något annat**, och ska
  behandlas som en hypotes i varje pitch och varje deck.

## Calles egen slutsats (viktigast)

"Han dyrkar användare och det gör jag med, men jag har inte vågat eller orkat jobba för det.
Bekvämare att bygga features och rätta buggar med Claude Code." Råden är kända sanningar;
erkännandet är nytt. Det är det som ska ändra hur den här agenten jobbar.

## Vad det betyder för Produlog-agenten, konkret

- **Det här är samma slutsats som `specs/launch-readiness-2026-08-27.md` nådde oberoende:**
  ingen extern användare som återkommer, noll hand-raises på /pricing, ett bevisproblem och
  inte ett funktionsproblem. Två källor, samma dom. Läs dem ihop.
- **Inga nya feature-kort ur den här briefen.** Allt agenten föreslår härifrån går som
  BACKLOG-kort taggade `user-research`, aldrig som tysta byggen. PLG-grinden gäller fortfarande
  för det som redan ligger i "NÄSTA ORDNING", men ordningen bör omprövas av Calle mot detta.
- **Vanessa-personan är en hypotes.** Målet "premium nog att Vanessa betalar utan tvekan" bygger
  på en person Calle konstruerat, inte pratat med. Skriv ner de fem frågorna som avgör om hon
  finns (alternativlösning i dag: Excel+PowerPoint+InDesign eller byrå? bytesbenägenhet, vem
  betalar, vem beslutar, vad gör ont vid säsongsskiftet) och var svaren ska loggas.
- **Vem köper.** Hos ett litet varumärke är grundaren allt i ett. Hos Electrolux-typen är det
  en marknadschef eller e-com-chef som köper, och en produktkoordinator som använder. Avgör
  vilken av dem Produlog säljs TILL. Det avgör också om enterprise-kilen ens är en fråga.
- **Vitamin/smärtstillande-testet per värdestund.** Butiks-URL→katalog, CSV→katalog, export,
  delning: vilken av dem skulle någon få ont av att förlora i morgon? Etikettera ärligt.
- **Intervjukit utan kod.** Manus för ett 20-minuters samtal, lista på var kandidaterna finns
  (Shopify-/WooCommerce-butiker i Norden, demo-brandsen som förebilder, de 14–16 externa
  kontona i prod), mall för att logga varje samtal så hypoteserna uppdateras. Lägg det i `specs/`.
- **Siffrorna som ramar allt** (PostHog 2026-08-23): 295 unika besökare sedan juni, 5 konton,
  2 exporter, 2 delningar, 3 besökare senaste 30 dagarna. Det är utgångsläget.

## Öppet, för Calle att besluta (inte agenten)

- Löftet att inte koda gavs aldrig i rummet. Beslut krävs.
- Vilken produkt som väljs. Den här briefen ligger i båda repona av det skälet.
- Enterprise-kilen: obesvarad, och ska förbli det tills användarfrågan är besvarad.
