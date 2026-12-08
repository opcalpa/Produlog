import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';
import { applySource, claimForUser, forgetSource, withSeedSources, brandFieldOfProfileKey } from '../lib/brandSources';

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.profile));
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore parse errors
  }
  return null;
}

function persist(get) {
  const {
    companyName, companyAddress, addressLine2, postalCode, city, country, brandName, brandLogo, customFonts, brandColors,
    brandSources, brandFieldSources,
    websiteUrl, email, instagram, facebook, twitter, linkedin, youtube, tiktok, pinterest,
    brandStory, brandImage, tagline,
    seasonTitle, seasonSubtitle, seasonImage, seasonDescription, seasonBgColor,
    phone, contacts, headingFont, bodyFont,
  } = get();
  const data = {
    companyName, companyAddress, addressLine2, postalCode, city, country, brandName, brandLogo, customFonts, brandColors,
    brandSources, brandFieldSources,
    websiteUrl, email, instagram, facebook, twitter, linkedin, youtube, tiktok, pinterest,
    brandStory, brandImage, tagline,
    seasonTitle, seasonSubtitle, seasonImage, seasonDescription, seasonBgColor,
    phone, contacts, headingFont, bodyFont,
  };
  const key = wsKey(BASE_KEYS.profile);
  // 🔑 KVOTEN FÅR INTE VARA EN TYST DÖD (kortet `ur-cover-logo-missing-goatlane`).
  // Loggan är en data-URL på 100+ kB och ligger i SAMMA nyckel som resten av
  // profilen: slår `setItem` i taket tar felet med sig HELA profilskrivningen,
  // och tidigare kastade det rakt upp i anroparen. Nu returneras utfallet i
  // stället, så den som skrev kan säga det till användaren ("loggan hittades
  // men kunde inte sparas") i stället för att visa ett tomt omslag.
  let ok = true;
  let error = null;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    ok = false;
    error = err;
  }
  // Molnkopian försöks ändå: den har en egen kvot och kan lyckas när disken
  // är full — och är hon inloggad är det den som räddar arbetet.
  saveStore(key, data);
  return { ok, error };
}

const stored = loadFromStorage();

const useProfileStore = create((set, get) => ({
  companyName: stored?.companyName ?? '',
  companyAddress: stored?.companyAddress ?? '',
  addressLine2: stored?.addressLine2 ?? '',
  postalCode: stored?.postalCode ?? '',
  city: stored?.city ?? '',
  country: stored?.country ?? '',
  brandName: stored?.brandName ?? '',
  brandLogo: stored?.brandLogo ?? '',
  customFonts: stored?.customFonts ?? [],
  brandColors: stored?.brandColors ?? [
    { name: 'Primary', hex: '#1a1a2e' },
    { name: 'Secondary', hex: '#c9a96e' },
    { name: 'Accent', hex: '#e94560' },
  ],
  // Källboken: varifrån varje del av identiteten kom. Se src/lib/brandSources.js
  // — utan den skriver varje ny dörr över den förra, och Calle vill kunna
  // kombinera URL + mapp + moln.
  brandSources: stored?.brandSources ?? [],
  brandFieldSources: stored?.brandFieldSources ?? {},
  websiteUrl: stored?.websiteUrl ?? '',
  email: stored?.email ?? '',
  // Kort profile-drawer-everywhere-and-polished: telefon, säljkontakt och typsnitt
  // är varumärkets egna (per varumärke, som allt annat här).
  phone: stored?.phone ?? '',
  contacts: Array.isArray(stored?.contacts) ? stored.contacts : [],
  headingFont: stored?.headingFont ?? '',
  bodyFont: stored?.bodyFont ?? '',
  instagram: stored?.instagram ?? '',
  facebook: stored?.facebook ?? '',
  twitter: stored?.twitter ?? '',
  linkedin: stored?.linkedin ?? '',
  youtube: stored?.youtube ?? '',
  tiktok: stored?.tiktok ?? '',
  pinterest: stored?.pinterest ?? '',
  // Brand introduction
  brandStory: stored?.brandStory ?? '',
  // Butikens slogan (kort brand-tagline-harvested-but-dropped): importen skrev den, men
  // den sparades inte och försvann vid omladdning.
  tagline: stored?.tagline ?? '',
  brandImage: stored?.brandImage ?? '',
  // Season / Collection
  seasonTitle: stored?.seasonTitle ?? '',
  seasonSubtitle: stored?.seasonSubtitle ?? '',
  seasonImage: stored?.seasonImage ?? '',
  seasonDescription: stored?.seasonDescription ?? '',
  seasonBgColor: stored?.seasonBgColor ?? '',

  setField(field, value) {
    set({ [field]: value });
    persist(get);
  },

  // Ångra i katalogen (kort undo-covers-text-and-brand): profilens fält som ritas i
  // katalogen ligger i samma ögonblicksbild som katalogen, och skrivs tillbaka här.
  restoreFromUndo(patch) {
    if (!patch || !Object.keys(patch).length) return;
    set(patch);
    persist(get);
  },

  // Molnets värden vid start på en ny enhet (src/lib/cloudMerge.js räknar ut vilka):
  // EN skrivning och EN sparning, i stället för en setField per fält.
  applyCloudProfile(patch) {
    if (!patch || !Object.keys(patch).length) return;
    set(patch);
    persist(get);
  },

  // A HAND edit (drawer, catalog panel, inspector, studio). Same write as setField,
  // plus the source book marks the field as hers so the next import leaves it
  // (kort profile-drawer-everywhere-and-polished, punkt 2). Imports keep calling
  // setField/setBrandLogo; only people call these.
  setFieldByUser(field, value) {
    const word = brandFieldOfProfileKey(field);
    set({ [field]: value, ...(word ? claimForUser(get(), word) : {}) });
    return persist(get);
  },

  setBrandLogoByUser(dataUrl) {
    set({ brandLogo: dataUrl || '', ...claimForUser(get(), 'logo') });
    return persist(get);
  },

  // Wipe a previous demo brand's identity + content back to a blank profile,
  // KEEPING brandName (the caller sets the new one). Symmetric with the catalog
  // store's resetPagesForGuest — used by the demo onboarding generate flow so a
  // freshly generated catalog never inherits the loaded demo brand's logo,
  // story, socials, address OR its season/collection cover (title, image,
  // description) — the leak cowork fynd 2 caught (Maja's "slow cloth" linen
  // cover on a skincare catalog). Lives here so new profile fields are cleared
  // in one place, next to where they're declared. Never touched by members.
  resetForGuest() {
    set({
      companyName: '', companyAddress: '', addressLine2: '', postalCode: '', city: '', country: '',
      brandLogo: '', brandImage: '', brandStory: '', tagline: '',
      websiteUrl: '', email: '', instagram: '', facebook: '', twitter: '', linkedin: '', youtube: '', tiktok: '', pinterest: '',
      seasonTitle: '', seasonSubtitle: '', seasonImage: '', seasonDescription: '', seasonBgColor: '',
      phone: '', contacts: [], headingFont: '', bodyFont: '',
      brandColors: [
        { name: 'Primary', hex: '#1a1a2e' },
        { name: 'Secondary', hex: '#c9a96e' },
        { name: 'Accent', hex: '#e94560' },
      ],
    });
    persist(get);
  },

  // Instantiate a demo seed's brand profile into a member's own workspace
  // ("start from an example"). Identity-preserving: any IDENTITY field the user
  // has ALREADY set (e.g. they named a new brand before starting from a sample)
  // is kept — only the seed's DESIGN/collection fields (palette, fonts, season
  // cover story) and any still-empty identity fields are applied. This makes
  // the door non-destructive for BOTH a fresh account (empty identity → seed
  // fills everything, incl. brand name) and a new named brand (name kept, look
  // filled in). Persists like any real profile edit.
  loadSeedProfile(profileSeed, opts = {}) {
    if (!profileSeed) return;
    const IDENTITY_FIELDS = [
      'brandName', 'companyName', 'brandLogo', 'brandStory', 'brandImage',
      'websiteUrl', 'email', 'instagram', 'facebook', 'twitter', 'linkedin', 'youtube', 'tiktok', 'pinterest',
      'companyAddress', 'addressLine2', 'postalCode', 'city', 'country', 'phone', 'contacts',
    ];
    const cur = get();
    const patch = { ...profileSeed };
    // The user's chosen brand name can live OUTSIDE the profile: when they name
    // a new brand, the name is stored on the team (team.name) while this
    // profile's brandName is still empty (seedEmptyWorkspace never sets it). The
    // caller passes that name as opts.brandName. Its presence also means the
    // brand ALREADY HAS a user-chosen identity, so the sample must contribute
    // DESIGN + content only and NEVER the seed's identity — its logo, story,
    // company, address and socials all spell/depict the demo brand and would
    // otherwise flood this profile's still-empty identity fields (e.g. Maja's
    // wordmark logo on the cover of a brand the user named "Aurora Ceramics").
    // Palette / fonts / season framing are NOT identity → they still flow in.
    const keepBrandName = (opts.brandName || '').trim();
    const ownIdentity = Boolean(keepBrandName);
    for (const k of IDENTITY_FIELDS) {
      const existing = cur[k];
      const isSet = Array.isArray(existing)
        ? existing.length > 0
        : existing != null && String(existing).trim() !== '';
      if (isSet || ownIdentity) delete patch[k]; // keep the user's own identity
    }
    if (ownIdentity) patch.brandName = keepBrandName; // pin the team name chosen
    // Bär seedens logga in, så märk den som VÅR i källboken — annars låser den
    // ute en riktig avläsning senare (`ur-cover-logo-missing-goatlane`). Mergas
    // in i den befintliga boken, aldrig som en ersättning: hennes andra fält
    // ska behålla sina källor.
    if (String(patch.brandLogo || '').trim()) {
      patch.brandFieldSources = withSeedSources(patch, cur.brandFieldSources);
    }
    set(patch);
    persist(get);
  },

  // Returnerar persist-utfallet ({ok, error}) — `adoptSiteLogo` gör en misslyckad
  // disk-skrivning till en synlig kvittorad i stället för ett tomt omslag.
  setBrandLogo(dataUrl) {
    set({ brandLogo: dataUrl });
    return persist(get);
  },

  clearBrandLogo() {
    set({ brandLogo: '' });
    persist(get);
  },

  addCustomFont(font) {
    const current = get().customFonts || [];
    if (current.some((f) => f.name === font.name)) return;
    set({ customFonts: [...current, font] });
    persist(get);
  },

  removeCustomFont(fontName) {
    const current = get().customFonts || [];
    set({ customFonts: current.filter((f) => f.name !== fontName) });
    persist(get);
  },

  setBrandColors(colors) {
    set({ brandColors: colors });
    persist(get);
  },

  // ── Källboken (src/lib/brandSources.js) ────────────────────────────────
  // Storen håller bara state; ALL logik om vem som vinner bor i den rena
  // modulen, där tester når den.
  recordBrandSource(source, fields) {
    set(applySource(get(), source, fields));
    persist(get);
  },

  // Användaren rättade fältet själv → det låses mot framtida importer.
  claimBrandField(field) {
    set(claimForUser(get(), field));
    persist(get);
  },

  // Ångra efter "Hämta från sajten" i profillådan: källboken som den var före.
  restoreSourceBook({ brandSources = [], brandFieldSources = {} } = {}) {
    set({ brandSources, brandFieldSources });
    persist(get);
  },

  forgetBrandSource(sourceId) {
    set(forgetSource(get(), sourceId));
    persist(get);
  },
}));

export default useProfileStore;
