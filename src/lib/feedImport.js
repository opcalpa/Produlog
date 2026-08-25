import { supabase } from './supabase';
import { feedToTable, applyKnownTypesToSuggestions } from '../agent/sourceAdapters/googleFeed';
import { inferColumnTypes } from '../utils/inferColumnTypes';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Klientsidan av feed-importen.
//
// Hämtningen MÅSTE gå via edge-funktionen: webbläsaren får inte hämta en
// godtycklig handlar-feed (CORS), och adressen användaren klistrar in är en
// SSRF-primitiv som ska grindas server-side. Tolkningen görs däremot här, med
// exakt samma parser som testerna kör — en andra parser i Deno hade blivit en
// andra bild av datat som börjar avvika i tysthet.
//
// Resultatet är MEDVETET samma form som CSV-vägens `pendingImport`:
// { headers, rows, suggestions } → kolumndoktorn. Feed-data är stökigare än en
// fil någon själv exporterat, så att rendera en katalog direkt hade betytt att
// första intrycket avgörs av hur välskött handlarens feed råkar vara.

/** Alla fel användaren kan orsaka har ett eget, begripligt besked. */
const MESSAGES = {
  OFFLINE: 'Kunde inte nå servern. Kontrollera din uppkoppling och försök igen.',
  EMPTY: 'Vi nådde adressen men hittade inga produkter i den. Kontrollera att det är feed-URL:en och inte butikens startsida.',
};

export async function importFromFeedUrl(url) {
  const clean = String(url || '').trim();
  if (!clean) return { error: 'Klistra in adressen till din produktfeed.' };

  // Hämtningen kräver ett riktigt konto (edge-funktionen grindar på `sub`).
  // En gäst ska INTE mötas av ett felmeddelande — hen ska mötas av samma
  // registreringsgrind som resten av appen använder för gästspärrade
  // handlingar, annars läser demon som trasig i stället för som begränsad.
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return { needsSignup: true };

  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/ingest-feed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ url: clean }),
    });
  } catch {
    return { error: MESSAGES.OFFLINE };
  }

  const data = await res.json().catch(() => ({}));
  // Serverns fel är redan skrivna för en människa (fel adress, för stor feed,
  // en webbsida i stället för en feed) — visa dem ordagrant hellre än att
  // ersätta dem med "något gick fel".
  if (!res.ok) return { error: data.error || `Servern svarade ${res.status}.` };

  const { headers, rows, format } = feedToTable(data.text || '');
  if (!headers.length || !rows.length) return { error: MESSAGES.EMPTY };

  const suggestions = applyKnownTypesToSuggestions(headers, inferColumnTypes(headers, rows));
  return { headers, rows, suggestions, format, bytes: data.bytes, finalUrl: data.finalUrl };
}
