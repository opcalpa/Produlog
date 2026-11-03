// Static FAQ content for the in-app helper (HelperButton / FeedbackButton).
// Deliberately LLM-free: these are hand-written answers, so the helper costs
// nothing per use. Steps reference real, verified UI labels.
//
// Each item may carry guided-spotlight wiring:
//   show   — the data-tour target the "Show me →" button drives to
//   chips  — inline action chips: { label, target }. Hover highlights the
//            control in place (if visible); click navigates there + rings it.
// Targets resolve through tourTargets.js. To add a question, drop a full
// { q, a, show, chips } into both languages.

const FAQ = {
  en: [
    {
      q: 'Import products from Excel or CSV',
      a: 'Open Tables (top left), then "Import / save" in the table toolbar and choose "Import a spreadsheet (CSV)". Columns are recognized automatically, so your spreadsheet maps itself onto the catalog.',
      show: 'csv-menu',
      chips: [{ label: 'Import / save', target: 'csv-menu' }],
    },
    {
      q: 'Add or edit products',
      a: 'In Data mode the product table works like a spreadsheet — type in cells, and use the + row at the bottom to add products. Copy/paste works as you’d expect.',
      show: 'add-row',
      chips: [{ label: '+ row', target: 'add-row' }],
    },
    {
      q: 'Add product images',
      a: 'Open Images (the picture icon in the top bar) to upload your photos, then assign them to products by role. Filenames that match your SKUs link up automatically.',
      show: 'images',
      chips: [{ label: 'Images', target: 'images' }],
    },
    {
      q: 'Change the catalog template / look',
      a: 'Switch to Design mode (top toggle), then open the Template section in the left sidebar to pick another look. The whole catalog re-flows into it.',
      show: 'section-template',
      chips: [{ label: 'Template', target: 'section-template' }],
    },
    {
      q: 'Change brand colors, logo or fonts',
      a: 'In Design mode, open the Brand section in the left sidebar. Set your logo, colors and fonts there and the entire catalog updates to match.',
      show: 'section-brand',
      chips: [{ label: 'Brand', target: 'section-brand' }],
    },
    {
      q: 'Export a PDF or shareable link',
      a: 'Click Export (top-right of the editor). One dialog gives you a high-quality PDF download, a Print / Save as PDF fallback, and a shareable link.',
      show: 'export',
      chips: [{ label: 'Export', target: 'export' }],
    },
  ],
  sv: [
    {
      q: 'Importera produkter från Excel eller CSV',
      a: 'Öppna Tabeller (uppe till vänster), sedan "Läs in / spara" i tabellens verktygsrad och välj "Läs in ett kalkylark (CSV)". Kolumnerna känns igen automatiskt, så ditt kalkylark mappas själv mot katalogen.',
      show: 'csv-menu',
      chips: [{ label: 'Läs in / spara', target: 'csv-menu' }],
    },
    {
      q: 'Lägga till eller ändra produkter',
      a: 'I Data-läget fungerar produkttabellen som ett kalkylark — skriv i cellerna och använd + rad längst ner för att lägga till produkter. Kopiera/klistra in funkar som du förväntar dig.',
      show: 'add-row',
      chips: [{ label: '+ rad', target: 'add-row' }],
    },
    {
      q: 'Lägga till produktbilder',
      a: 'Öppna Bilder (bild-ikonen uppe i baren) för att ladda upp foton och koppla dem till produkter per roll. Filnamn som matchar dina SKU:er kopplas automatiskt.',
      show: 'images',
      chips: [{ label: 'Bilder', target: 'images' }],
    },
    {
      q: 'Byta mall / utseende',
      a: 'Gå till Design-läget (växeln uppe) och öppna sektionen Mall i vänstermenyn för att välja en annan look. Hela katalogen flödar om i den.',
      show: 'section-template',
      chips: [{ label: 'Mall', target: 'section-template' }],
    },
    {
      q: 'Ändra varumärkesfärger, logga eller typsnitt',
      a: 'I Design-läget, öppna sektionen Varumärke i vänstermenyn. Ställ in logga, färger och typsnitt där så uppdateras hela katalogen.',
      show: 'section-brand',
      chips: [{ label: 'Varumärke', target: 'section-brand' }],
    },
    {
      q: 'Exportera PDF eller delbar länk',
      a: 'Klicka på Export uppe till höger i editorn. I samma ruta får du PDF-nedladdning, ett Skriv ut / Spara som PDF-alternativ, och en delbar länk.',
      show: 'export',
      chips: [{ label: 'Export', target: 'export' }],
    },
  ],
};

export function getHelperFaq(lang) {
  return FAQ[lang] || FAQ.en;
}
