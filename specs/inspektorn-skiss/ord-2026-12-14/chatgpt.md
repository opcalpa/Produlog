**1. DOM.** Utifrån beskrivningen är namnen begripliga, men helheten känns ännu inte konsekvent professionell. Det största problemet är strukturen: att välja vad som visas och att ändra produktuppgifter ligger på olika ställen, samtidigt som ”Uppgifter” betyder båda sakerna. Behåll vardagligheten i ”Utseende”, men gör det tydligt vad varje klick ändrar och vilka produkter ändringen gäller.

**2. Termtabell.** Verktygsjämförelserna nedan gäller belagda mönster, inte nödvändigtvis samma ord eller flikpar.

| Nuvarande SV | Nuvarande EN | Problem | Förslag SV | Förslag EN | Proffsverktyg |
|---|---|---|---|---|---|
| Vad visas | What shows | Beskriver bara synlighet; engelskan känns ofärdig. | **Innehåll** | **Content** | [Shopify](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview) skiljer innehållsstruktur från övergripande temainställningar. Annat flikpar. |
| Utseende | Look | Svenskan fungerar. Engelskan är mindre precis. | **Utseende** | **Design** | [Figma](https://help.figma.com/hc/en-us/articles/360039832014-Design-prototype-and-explore-layer-properties-in-the-right-sidebar) använder Design. |
| Uppgifter · 4 av 7 | Fields · 4 of 7 | Oklart om man väljer uppgifter eller ändrar deras värden. | **Visa produktuppgifter** · 4 av 7 visas | **Show product details** · 4 of 7 shown | unsure för exakt motsvarighet. |
| Uppgifter, värderedigering | Details | Samma svenska ord för en annan handling. | **Ändra produktuppgifter** | **Edit product details** | unsure för exakt etikett. |
| Stil / Uppgifter, inre flikar | Style / Details | Innehåll ligger under Utseende; ytterligare ett vägval. | **Ta bort den inre flikraden.** Flytta värderedigeringen till Innehåll. | Flytta till **Content**; ingen extra flikrad. | unsure för exakt struktur. |
| Fler val | More choices | Man måste öppna för att förstå destinationen. | **Välj produktuppgifter…** respektive **Välj produkter…** | **Choose product details…** / **Choose products…** | unsure; förslag utifrån respektive meny. |
| På sidan · 2 av 4 | On the page | Kan läsas som sidnummer och antyder en enda sida. | **Visa på produktsidorna** · 2 av 4 delar visas | **Show on product pages** · 2 of 4 parts shown | [Shopify](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/customizing-sections) har synlighet per namngiven sidodel. |
| Kapitel | Chapters | Bra substantiv, men valet bestämmer indelningen. | **Dela in i kapitel** | **Group into chapters** | unsure. |
| 2 dolda · visa i Vad visas | 2 hidden · show in What shows | Vad är dolt? Betyder ”visa” återställa eller navigera? | Exempel: **Dolda: 1 produkt, 1 uppgift · Öppna Innehåll** | **Hidden: 1 product, 1 detail · Open Content** | unsure för denna hänvisning. |
| Hela katalogen › … › … › Produktnamn | Whole catalog › … › … › Product name | Två anonyma nivåer hjälper inte användaren att orientera sig. | **Lina Bedlinen Set › Produktnamn**, med separat **Hela katalogen**. Övriga nivåer i en öppningsbar lista. | **Lina Bedlinen Set › Product name** + **Whole catalog** | unsure för exakt lösning. |
| ALLA 8 / BARA DETTA | All 8 / Only this | Åtta vad? Gäller det texten, utseendet eller produkterna? | **Ändringar gäller:** Alla 8 produktnamn / Bara detta namn | **Changes apply to:** All 8 product names / This name only | [Webflow](https://help.webflow.com/hc/en-us/articles/33961362040723-Style-panel-overview) visar antalet berörda element, men med annan kontroll. |
| Klicka på en produkt i katalogen för att se gruppens produkter här. | Engelsk lydelse ej angiven | Kräver en omväg för att öppna en lista som redan hör hemma här. | Ersätt med en separat öppningsknapp: **Välj produkter i Bedroom** | **Choose products in Bedroom** | [Shopify](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/customizing-sections) låter grupper öppnas direkt i panelen. |

**3. Struktur.** Jag rekommenderar **Innehåll / Utseende**, på engelska **Content / Design**, med bara en flikrad. Innehåll samlar vilka produkter och uppgifter som kommer med, deras värden och kapitelindelningen. Utseende samlar hur detta presenteras. Att flytta listan över dolda saker var rätt; den korta hänvisningen kan finnas kvar.

Det starkaste argumentet emot är att **Innehåll inte uttryckligen säger ”dölj och visa”**. Därför behöver kontrollerna säga exempelvis ”Visa pris”, ”Dölj produktnamn för alla produkter” och ”Dölj Lina Bedlinen Set”. Om fliken enbart ska hantera synlighet är **Visa och dölj / Show and hide** tydligare, men då återstår en begriplig plats för värderedigeringen.

De sex planerade ingångarna fungerar som sektioner under Utseende, med några justeringar: **Text** är bredare och bättre än Typsnitt, **Produktkort och tabell** är tydligare än Kort och tabell, och **Fler textinställningar** säger mer än Finjustera. Markera ärvda värden med exempelvis **Följer katalogen**; visa ↺ vid en egen ändring, med texten **Använd katalogens inställning**. En tratt bör inte ensam få betyda ”dölj”.

**4. Fem ändringar, rangordnade efter bedömd effekt för en förstagångsanvändare.**

1. **Samla innehållsval och värderedigering under Innehåll och ta bort innerflikarna**, så att användaren hittar rätt utan att förstå panelens historia.
2. **Skriv ut vad ”Alla 8” faktiskt omfattar**, så att användaren vågar ändra utan att överraska resten av katalogen.
3. **Gör synlighetsval till tydliga på/av-kontroller med namngivna handlingar**, så att ett klick inte förväxlas med markering eller navigering.
4. **Låt varje produktgrupp öppnas direkt i panelen med en separat knapp**, så att användaren kan välja produkter utan omvägen via katalogen.
5. **Visa produktens namn och den valda delen i stället för två ellipser**, så att användaren hela tiden vet vad hen arbetar med.