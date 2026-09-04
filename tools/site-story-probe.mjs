import { onRequestPost } from '../functions/api/site-story.js';
const sites = process.argv.slice(2);
for (const s of sites) {
  const req = new Request('https://x/api/site-story', {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://getprodulog.com' },
    body: JSON.stringify({ url: s }),
  });
  const res = await onRequestPost({ request: req });
  const d = await res.json();
  const st = d.story;
  console.log(`\n=== ${s}`);
  console.log('  about:', d.aboutUrl || '—');
  console.log('  story:', st ? `${st.text.length} tecken · rubrik: "${(st.heading||'').slice(0,42)}"` : '—');
  console.log('  bilder:', (d.images||[]).length, (d.images||[])[0] ? '· 1a: ' + d.images[0].split('/').pop().slice(0,40) : '');
  console.log('  webb:', d.website, '| social:', Object.keys(d.social||{}).join(',') || '—');
  console.log('  adress:', d.address ? Object.values(d.address).filter(Boolean).join(', ') : '—', '| mejl:', d.email || '—');
}
