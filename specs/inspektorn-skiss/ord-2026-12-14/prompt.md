You are a senior product designer and UX writer who has shipped inspector panels in pro design tools (Figma, Canva, Keynote, Framer, Webflow, Shopify admin). Review the terminology and structure of a right-hand inspector panel in Produlog, a B2B SaaS that turns a brand's product data (CSV or web shop) into a premium product catalog (PDF / share link). Users are non-technical founders of small premium brands, often Swedish, the UI exists in English and Swedish.

THE PANEL TODAY (measured in the running app, Swedish UI, English keys in brackets):

Top of panel: breadcrumb "Hela katalogen › … › … › Produktnamn" (Whole catalog › … › … › Product name) when something is selected; "HELA KATALOGEN" when nothing is.

Row of two tabs (new, built yesterday):
- "Vad visas" [EN: "What shows"] with a funnel icon
- "Utseende" [EN: "Look"] with a palette icon, default tab

Tab "What shows" contains folds:
- "Uppgifter 4 av 7" [Fields 4 of 7]: one toggle chip per data column (Name, SKU, Category, Fabric, Color, Price, Subcategory). Tap = hide/show that field in the catalog. Then "Fler val" [More choices] which opens the old Filter menu.
- "Produkter 8 av 8" [Products]: one chip per category group (Bedroom 2, Dining 2...), tap = hide/show the group. When a product is clicked in the catalog, that group's products appear as chips too. Hint: "Klicka på en produkt i katalogen för att se gruppens produkter här." Then "Fler val".
- "Kapitel" [Chapters]: chapter picker.
- "På sidan 2 av 4" [On the page]: toggles for parts of the product page.
- When one cell is selected, a row on top: "Lina Bedlinen Set · Name" with two buttons (eye-off icon): hide the field "Name", hide the "Product".
- The clicked field, group and product get an accent ring.

Tab "Look" contains: when nothing selected "Gäller hela katalogen" [Applies to the whole catalog] + template gallery ("Mall", tone Light/Dark, 11 templates). When something is selected: scope buttons "ALLA 8" / "BARA DETTA" [All 8 / Only this], then ANOTHER tab row "STIL" / "UPPGIFTER" [EN: Style / Details] where Uppgifter/Details edits the product's data values, then sections like "PRODUKTTEXTER · 100 %", "TYPOGRAFI" with Family, Size, Weight, Colour, Case, Tracking. Until today the Look tab also listed hidden columns/products ("Hidden · 2 — Name  Column"), which the founder found wrong: "why does it say Hidden columns when I look at Look? That belongs in What shows". That list is now moved; Look only shows one line "2 dolda · visa i Vad visas" [2 hidden · show in What shows] that switches tab.

Planned next (approved): a small black bar next to a clicked cell with a funnel icon (hide this field / hide this product / show more) and a palette icon (text size, more in panel); search at the top of the panel; Look split into six "doors": Colours, Fonts, Images, Spacing, Page, Card and table, each with "Fine-tune"; inherited values marked with a reset ↺.

The founder asks: "Are these even good terms, and professional?" He thinks the panel is not 100%.

House rules for UI text (must follow): say what HAPPENS, not how it works; everyday words, no jargon; a clickable list says what the click does; test: would the founder's mother understand it without explanation. No em dashes.

Please answer in Swedish, compact, with these sections:
1. DOM in three sentences: is the current naming professional, what is the biggest problem.
2. Term table: current SV / current EN / problem / your proposal SV / proposal EN / which pro tool does it this way (be honest, say "unsure" if you do not know). Cover at least: the two tabs, Uppgifter (both meanings), Stil/Uppgifter inner tabs, Fler val, På sidan, Kapitel, the hidden pointer line, the breadcrumb with two ellipses, ALLA 8 / BARA DETTA, the hint text.
3. Structure: is "what is shown" vs "how it looks" the right split at all, or should it be something else (e.g. Content / Design, or Show / Style)? Give your recommendation and the strongest argument against it.
4. Top 5 changes ranked by effect for a first-time user, one line each, "do X, so that Y".
