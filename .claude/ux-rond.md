# UX-rond: Produlogs fakta

Rutinen är den globala skillen `ux-rond`. Den här filen är bara det som är sant för Produlog.
Spelregler och rapportformat för testaren: `HANDOVER.md` i Drive-mappen nedan.

- **Adress:** https://getprodulog.com/demo (utloggad). Aldrig localhost.
- **Personas:** Vanessa (katalogen, grundare av litet premiumvarumärke, inte teknisk), Håkan (Excel till katalog-PDF), Fabian (custom-studion: en skiss per klubb, van vid Figma, flaskhals logga och klubbfärg).
- **Väg in till custom-studion:** /demo → välj "Maja Linen Studio" → /demo/custom → "Example shoe".
- **Gränser:** allt i /demo. Spara inget som produkt, dela ingen länk, logga inte in, rör inga riktiga konton.
- **Betalda handlingar:** AI-finishen i studion ("Make it a real product" / "Redo with AI"), högst två körningar per rond.
- **Känsligt:** klubbloggor är klubbarnas varumärken. Bilder med dem får bara ligga i outbox och i rondmappen, aldrig publiceras.
- **Uppdrag och rapport:** `~/Library/CloudStorage/GoogleDrive-*/Min enhet/CoworkLoops/produlog/` — uppdraget i `inbox/` (flyttas till `working/`, sedan `done/`), rapport och skärmbilder i `outbox/` med prefix `<datum>-kansla-`.
- **Rondmapp:** `~/PA/Documents/Projekt/Produlog/Tester/ux-rond-<datum>/`.
- **Arkiv:** rapportens text flyttas från `outbox/` till `done/` när ronden stängs.
- **Vakt:** `produlog-loop-cowork-vakt` gör backlog-kort av nya rapporter i `outbox/` varje timme. Stryk rondens rapport genom att lägga filnamnet i `.cowork/processed-reports.txt` och en rad i `.cowork/vakt-log.md`, och pusha direkt efter domen.
