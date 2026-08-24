// Delad CORS-lista för alla edge-funktioner.
//
// BAKGRUND: varje funktion bar sin EGEN kopia av listan och de hade drivit isär
// — agent-route hade Produlogs riktiga dev-port :5003, medan analyze-image,
// analyze-design och pixabay-search fortfarande listade :5174-5176 från en
// gammal port-uppsättning. Lokal utveckling mot :5003 föll därför igenom till
// fallbacken i tre av fyra funktioner.
//
// ⚠️ CORS ÄR INTE ETT ÅTKOMSTSKYDD. Det är webbläsarens regel, och en angripare
// med curl bryr sig inte om den. Den enda riktiga grinden är auth-kontrollen i
// _shared/usage.ts. Listan här finns för att legitima webbläsarklienter ska
// funka, ingenting annat — lägg aldrig till en origin i tron att det skyddar.
//
// Fallback-semantiken är MEDVETET bevarad från originalkoden: en okänd origin
// får listans första post (en localhost-adress), som per definition inte matchar
// anroparen → webbläsaren blockerar svaret. Flytta inte upp en prod-domän hit.

export const ALLOWED_ORIGINS = [
  'http://localhost:5003', // Produlogs dev-port (portschemat: projekt 3)
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
  'http://localhost:3000',
  'https://getprodulog.com',
  'https://www.getprodulog.com',
  'https://produlog.pages.dev',
];

export function getCorsHeaders(req: Request, methods = 'POST, OPTIONS') {
  const origin = req.headers.get('origin') || '';
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': methods,
  };
}

export function jsonResponse(req: Request, obj: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json', ...extraHeaders },
  });
}
