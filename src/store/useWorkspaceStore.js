// Workspace / brand registry, backed by the Supabase `teams` table.
//
// A workspace IS a team. Ownership and membership live server-side; this
// store is a thin read-through cache plus an `activeId` cursor persisted
// to localStorage so a user resumes in the brand they last worked in.
//
// The active team id is also the key prefix used by wsKey() for
// localStorage caching — see src/lib/workspaceKey.js. Switching teams at
// runtime therefore requires a full page reload so stores re-hydrate
// from the correct prefix (the switcher UI in etapp 2 will do this).

import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { getTabTeamId, setActiveTeamId } from '../lib/workspaceKey';
import useTableStore from './useTableStore';
import useCatalogPageStore from './useCatalogPageStore';
import useProfileStore from './useProfileStore';
import useImageStore from './useImageStore';
import useUiPrefsStore from './useUiPrefsStore';
import { buildSeedDocAndPages } from '../data/seedCatalog';
import { defaultDocumentStyles } from '../data/catalogDefaults';
import { withSeedSources } from '../lib/brandSources';
import { trackActivation, ACTIVATION } from '../lib/activation';

export const MAX_TEAMS = 2;

// Taket per konto. Standard är MAX_TEAMS; ett konto kan få ett högre tak via
// `app_metadata.max_teams`, som bara servern kan skriva (sätts med SQL, aldrig
// från klienten). Finns för Calles eget konto: utskicken byggs som ett
// varumärke per butik (2026-11-05). Kommersiellt är taket oförändrat (spec
// kommersiell-modell §6), det här är ett undantag per konto, inte en nivå.
export function maxTeamsForUser(user) {
  const n = Number(user?.app_metadata?.max_teams);
  return Number.isInteger(n) && n > MAX_TEAMS ? Math.min(n, 500) : MAX_TEAMS;
}

// Placeholder brand names auto-assigned to a brand the user has NOT named
// (signup default + createTeam fallback). Treated as "no real identity" so
// "start from an example" may fill a polished seed name over them, but a name
// the user actually typed is preserved. Keep in sync with App.jsx (default
// 'Min brand'), createTeam ('Ny brand'), and migration 001 ('Min brand').
const DEFAULT_TEAM_NAMES = new Set(['Min brand', 'Ny brand', 'My brand', 'My Brand', 'My first brand']);

function readActiveIdFromStorage() {
  // Flikens låsta varumärke, inte den delade nyckeln (kort brand-switch-other-tabs).
  return getTabTeamId();
}

function writeActiveIdToStorage(id) {
  setActiveTeamId(id); // delad nyckel + flikens lås (kort brand-switch-other-tabs)
}

// The image library lives in IndexedDB, and App's boot hydrate skips /demo
// (demo brands are seed-driven). A guest's OWN brand persists its library
// under its ws-prefix (kort `lib-store-images-survive-reload`), so it must be
// read back explicitly when that brand is restored. No-op on a demo brand.
async function hydrateOwnBrandImages() {
  try {
    const { getGuestWorkspaceId } = await import('../lib/workspaceKey');
    if (!getGuestWorkspaceId()) return;
    await useImageStore.getState().hydrate();
    useImageStore.setState({ guestMode: true });
  } catch { /* biblioteket är en förbättring, aldrig ett villkor */ }
}

const useWorkspaceStore = create((set, get) => ({
  teams: [],
  activeId: readActiveIdFromStorage(),
  loaded: false,
  maxTeams: MAX_TEAMS,

  // Guest mode (Direction B / spec 02): /demo runs the same app a paying
  // user sees. Guests hydrate from a demo seed and edit with full fidelity;
  // persistence is gated by usePersist, which reads this flag. Default false
  // so the existing member boot path is completely unaffected.
  isGuest: false,

  // Hydrate the core stores from DEMO_SEEDS[sampleId] and flip into guest
  // mode. Seeds are code-split (dynamic import) so non-guest users never
  // pull seed data into the main bundle. Each slice is applied defensively
  // — a partial/absent seed degrades gracefully rather than throwing, and
  // nothing here touches Supabase, so member save flow is untouched.
  // `opts.keepExistingWork` is for RESTORING a brand the guest already picked
  // (after a reload), as opposed to PICKING one. The difference matters: the
  // seed slices below are raw setState, so re-seeding replaces an imported
  // catalog in memory while the guest's real products sit untouched on disk —
  // the table silently reverts to 8 sample rows and the import looks lost.
  // Picking a brand still re-seeds; that IS the request.
  async enterGuestMode(sampleId, opts = {}) {
    const { DEMO_SEEDS, DEFAULT_SAMPLE_ID } = await import('../data/demoSeeds');
    const id = sampleId || DEFAULT_SAMPLE_ID;
    const seed = DEMO_SEEDS[id];
    if (!seed) {
      set({ isGuest: true, activeId: `demo-${id}` });
      // Gästens eget varumärke startar här ('__onboarding_blank__', inget seed).
      await hydrateOwnBrandImages();
      return;
    }

    const { claimGuardsActiveSpace, clearGuestClaim } = await import('../lib/guestClaim');
    // 🔑 STÅR GÄSTEN PÅ SIN EGEN BUTIK ÄR SEEDEN ALLTID FEL SVAR.
    //
    // `hasClaimableGuestWork()` kräver både en färsk claim-markör OCH rader på
    // disk. En inläsning som bara hämtade DESIGNEN (captureUrl) sätter ingen
    // markör — och då hade en omladdning kört demoseeden rakt in i den inlästa
    // butikens utrymme och skrivit över den. Att ett eget varumärke är aktivt
    // är i sig beskedet att det här utrymmet inte är ett demo.
    const { getGuestWorkspaceId } = await import('../lib/workspaceKey');
    // Claimen räknas bara om den gäller DET HÄR utrymmet: efter en butiksimport
    // och ett byte till ett demo ska demot seedas, inte importens rester.
    if (opts.keepExistingWork && (getGuestWorkspaceId() || claimGuardsActiveSpace())) {
      // The stores already hydrated this work from localStorage at module
      // init. Flip the flags and leave it alone.
      set({ isGuest: true, activeId: `demo-${id}` });
      await hydrateOwnBrandImages();
      return;
    }
    // We ARE about to replace the sandbox with a sample. Whatever the guest
    // imported is no longer what they are looking at, so it must stop being
    // what signup would adopt — otherwise the claim receipt describes a
    // catalog the user abandoned two clicks ago.
    clearGuestClaim();

    // En omladdning i samma demovarumärke behåller gästens tabell och profil
    // (kort demo-says-what-is-kept). Stämpeln sätts när varumärket VÄLJS, nedan.
    const { demoWorkBelongsTo, writeDemoSeedToDisk } = await import('../lib/demoWork');
    const keepDemoWork = Boolean(opts.keepExistingWork && demoWorkBelongsTo(id));

    if (seed.table && !keepDemoWork) useTableStore.setState(seed.table);
    // Seedens logga märks som VÅR i källboken (samma rena hjälpare som
    // medlemsvägens loadSeedProfile). Utan märkningen läste `adoptSiteLogo`
    // demo-loggan som ett användarval och vägrade skriva den avlästa — gästen
    // som klistrade in sin butik fick sitt namn i vår font i stället för sitt
    // eget märke (`ur-cover-logo-missing-goatlane`, mätt 2026-09-03).
    if (seed.profile && !keepDemoWork) {
      useProfileStore.setState({
        ...seed.profile,
        // Källboken nollas: efter en butiksimport låg butikens källa kvar i
        // demots utrymme och listades under demovarumärket.
        brandSources: seed.profile.brandSources || [],
        brandFieldSources: withSeedSources(seed.profile, seed.profile.brandFieldSources),
      });
    }
    // Seed brand imagery and switch the image store to guest mode: the seed
    // is authoritative, hydrate() won't apply IDB and persist() won't write it
    // (hydrated:true also short-circuits an already-running hydrate). Without
    // this, switching demo brands showed the previous brand's images.
    if (seed.imageFolders) useImageStore.setState({ folders: seed.imageFolders, hydrated: true, guestMode: true });
    if (!keepDemoWork) writeDemoSeedToDisk(id, seed.table ? useTableStore.getState() : null, seed.profile ? useProfileStore.getState() : null);

    // Point the catalog image lookup at THIS brand's product folder. The
    // catalogProductImageType pref persists, so without resetting it a brand
    // switch keeps the previous brand's folder → product images never resolve
    // (letter-circle fallbacks). The seed's image-library column carries the id.
    const prodFolderId = seed.table?.headers?.find((h) => h.type === 'image-library')?.imageType;
    useUiPrefsStore.setState({
      catalogProductImageType: prodFolderId ? [prodFolderId] : null,
      catalogCategoryImageType: null,
    });

    // 🔑 EN RESTORE FÅR ALDRIG SEEDA OM KATALOGEN.
    //
    // Fram till 2026-08-27 kördes raderna nedan på VARJE /demo-omladdning, och
    // `resetPagesForGuest()` byter ut hela `specialPages` mot standarduppsättningen
    // (`const pages = {}`) plus `pageOrder: [...defaultPageOrder]`. Allt sid-arbete
    // gästen gjort försvann därmed vid omladdning: fria objekt, tillagda sidor,
    // `row::<rowId>`-ankare och sidordning. Mätt: 5 sidor → omladdning → 4, och
    // `page_front.elements: 1` kvar på disk mot 0 overlays i DOM (`setState` här
    // persisterade inte, så disk och store sa olika saker).
    //
    // Skillnaden vi behöver är PICK vs RESTORE. Att välja ett varumärke SKA seeda
    // om — det är begäran. Att ladda om ska inte. Men `keepExistingWork` ensamt
    // räcker inte som villkor: alla demo-varumärken delar samma oprefixade
    // lagringsnyckel, så disken kan bära ett ANNAT varumärkes katalog. Därför
    // krävs stämpeln `guestSeedId`: katalogen storen bär måste komma från just
    // den här seeden. Den är sann både när den hydrerades från disk vid
    // modul-init och när den seedades i det här passet — i båda fallen är den
    // gästens egen och ska lämnas i fred. En katalog som skrevs före den här
    // ändringen saknar stämpel och seedas om en sista gång, som förut.
    //
    // Tabell, profil och bilder seedas om ändå (raderna ovan): de persisteras
    // inte i demot och måste tillbaka. Att det är SAMMA seed är också det som
    // gör radankarna säkra — rad-id:na matchar, så `gcRowAnchors` inte städar
    // bort sentinels som fortfarande används.
    const cps0 = useCatalogPageStore.getState();
    const restoringOwnCatalog = Boolean(opts.keepExistingWork && cps0.guestSeedId === id);

    if (!restoringOwnCatalog) {
      // Clean cover: drop any previous brand's special-page elements so the
      // front/season pages render from THIS brand's profile.
      cps0.resetPagesForGuest?.();

      // Build the catalog-page patch via the shared seed engine (also used by
      // loadSampleIntoWorkspace for a member's own account — one engine, no drift).
      const { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } = await import('../data/catalogTemplates');
      const template = seed.templateId ? (CATALOG_TEMPLATES.find((t) => t.id === seed.templateId) || null) : null;
      const cps = useCatalogPageStore.getState();
      // 🔑 Demovalet bygger från STANDARDSTILARNA, inte det som ligger i
      // demots utrymme. En butiksimport skriver sin design (sidhuvudtexten
      // "byredo.com", mätt i prod 2026-11-03) dit innan den får eget prefix,
      // och förra demovarumärkets stilar låg kvar på samma sätt. Ett demo ska
      // se ut som sin mall, oavsett vad gästen gjorde innan.
      const next = buildSeedDocAndPages(seed, {
        baseDocumentStyles: { ...defaultDocumentStyles },
        baseSpecialPages: cps.specialPages,
        basePageOrder: cps.pageOrder,
        template,
        mapTemplateToDocumentStyles,
      });
      // Stämpla seeden, så nästa omladdning kan känna igen sin egen katalog i
      // stället för att nolla den. Stämpeln når disken vid gästens första
      // ändring (persist() bär `guestSeedId`) — alltså precis när det finns
      // arbete värt att bevara, och inte förr. Se applyGuestSeed.
      useCatalogPageStore.getState().applyGuestSeed(next, id);
    }

    // Front cover is left blank so the adaptive FrontCoverContent auto-renders
    // a composed cover (brand logo + title + eyebrow), contrast-aware over an
    // optional hero image — richer than the old bare centred-logo element.
    set({ isGuest: true, activeId: `demo-${id}` });
  },

  // "Start from an example" — instantiate a FINISHED, premium demo catalog
  // (imagery + cover + template) into a MEMBER's own workspace so it persists
  // and becomes fully editable. Mirrors enterGuestMode's store hydration but
  // in member mode: it uses each store's persisting seed-loader (so the data
  // survives reload / syncs to cloud) and never flips isGuest. Fully additive
  // to the "start blank" / "generate from a spreadsheet" doors — a third,
  // equally-valid starting point. Callers should only offer this on a pristine
  // account (nothing real to overwrite); it also no-ops for guests.
  async loadSampleIntoWorkspace(sampleId) {
    if (get().isGuest) return; // guests already run the seed via /demo
    const { DEMO_SEEDS, DEFAULT_SAMPLE_ID } = await import('../data/demoSeeds');
    const id = sampleId || DEFAULT_SAMPLE_ID;
    const seed = DEMO_SEEDS[id];
    if (!seed) return;

    // Resolve the member's OWN brand identity BEFORE hydrating: if they named
    // this brand, that name lives on the team (team.name) while the profile's
    // identity fields are still empty. Its presence tells loadSeedProfile to
    // keep the WHOLE identity (name, logo, story, company, address, socials) as
    // the user's — the sample then contributes design + content only, never the
    // demo brand's identity (additive, never destructive). The default
    // placeholder ("Min brand" / "Ny brand") is NOT a real identity, so there we
    // let the seed's full polished identity through (the demo magic).
    const activeTeam = get().teams.find((tm) => tm.id === get().activeId);
    const rawTeamName = (activeTeam?.name || '').trim();
    const isPlaceholderName = !rawTeamName || DEFAULT_TEAM_NAMES.has(rawTeamName);
    const keepBrandName = isPlaceholderName ? '' : rawTeamName;

    if (seed.table) useTableStore.getState().loadSeedTable(seed.table);
    if (seed.profile) useProfileStore.getState().loadSeedProfile(seed.profile, { brandName: keepBrandName });
    if (seed.imageFolders) useImageStore.getState().loadSeedFolders(seed.imageFolders);

    // Point the catalog image lookup at THIS brand's product folder (the
    // catalogProductImageType pref persists, so it must track the seed).
    const prodFolderId = seed.table?.headers?.find((h) => h.type === 'image-library')?.imageType;
    useUiPrefsStore.getState().setPrefs({
      catalogProductImageType: prodFolderId ? [prodFolderId] : null,
      catalogCategoryImageType: null,
    });

    // Reset special pages to a clean base, then apply the seed's cover/pages
    // via the shared engine and persist through loadCatalogState.
    useCatalogPageStore.getState().resetPagesForGuest?.();
    const { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } = await import('../data/catalogTemplates');
    const template = seed.templateId ? (CATALOG_TEMPLATES.find((t) => t.id === seed.templateId) || null) : null;
    const cps = useCatalogPageStore.getState();
    const next = buildSeedDocAndPages(seed, {
      baseDocumentStyles: cps.documentStyles,
      baseSpecialPages: cps.specialPages,
      basePageOrder: cps.pageOrder,
      template,
      mapTemplateToDocumentStyles,
    });
    useCatalogPageStore.getState().loadCatalogState(next);

    // Distinct from data_imported: the user chose a sample, they didn't bring
    // their own products — keep the activation funnel honest.
    try { trackActivation(ACTIVATION.SAMPLE_LOADED, { sample: id }); } catch { /* ignore */ }
  },

  // Fetch the user's teams from Supabase, along with each team's brand logo
  // (pulled from their profile cloud row) so the brand switcher can show a
  // real identity per brand. Returns the resolved active team id.
  async loadTeams() {
    try {
      const { data: s } = await supabase.auth.getSession();
      set({ maxTeams: maxTeamsForUser(s?.session?.user) });
    } catch { /* taket faller tillbaka på MAX_TEAMS */ }
    const { data, error } = await supabase
      .from('teams')
      .select('id, name, owner_id, created_at')
      .order('created_at', { ascending: true });

    if (error) {
      set({ loaded: true });
      return null;
    }

    const teams = data || [];

    // Enrich each team with its brandLogo (and brandName fallback) from the
    // per-team profile cloud row. Single query, batched by team_id.
    if (teams.length > 0) {
      try {
        const { data: profileRows } = await supabase
          .from('user_data')
          .select('team_id, data')
          .in('team_id', teams.map((t) => t.id))
          .eq('store_key', 'produlog-profile');
        const byTeam = {};
        for (const row of profileRows || []) byTeam[row.team_id] = row.data || {};
        for (const team of teams) {
          const p = byTeam[team.id];
          team.logo = p?.brandLogo || null;
          team.displayName = p?.brandName || team.name;
        }
      } catch {
        // best-effort — fall back to name/initial avatar on failure
      }
    }

    let { activeId } = get();

    // Validate the cached active id still exists server-side.
    if (activeId && !teams.some((t) => t.id === activeId)) {
      activeId = null;
    }
    if (!activeId && teams.length > 0) {
      activeId = teams[0].id;
    }

    writeActiveIdToStorage(activeId);
    set({ teams, activeId, loaded: true });
    return activeId;
  },

  // Create a new team owned by the current user. The DB trigger adds
  // the owner as an admin team_member automatically.
  // opts.seedTheme — if set, writes `{ appThemeId }` to the new team's
  // ui-prefs cloud row so the new brand inherits the current theme.
  async createTeam(name, opts = {}) {
    if (get().teams.length >= get().maxTeams) return null;

    const { data: userRes } = await supabase.auth.getUser();
    const user = userRes?.user;
    if (!user) return null;

    const { data, error } = await supabase
      .from('teams')
      .insert({ name: (name || '').trim() || 'Ny brand', owner_id: user.id })
      .select('id, name, owner_id, created_at')
      .single();

    if (error || !data) {
      console.warn('[workspace] createTeam failed:', error?.message);
      return null;
    }

    if (opts.seedTheme) {
      try {
        await supabase.from('user_data').upsert(
          {
            user_id: user.id,
            team_id: data.id,
            store_key: 'produlog-ui-prefs',
            data: { appThemeId: opts.seedTheme },
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'team_id,store_key' }
        );
      } catch (e) {
        console.warn('[workspace] seedTheme failed:', e?.message);
      }
    }

    set({ teams: [...get().teams, data] });
    return data.id;
  },

  // 🔑 ETT NAMNBYTE MÅSTE SYNAS DÄR NAMNET VISAS.
  //
  // Fram till 2026-09-07 skrev den här bara `teams.name` — men BÅDA ytorna som
  // visar ett varumärke läser i första hand profilens `brandName` (via
  // `displayName`, härledd i `load()`). Ett byte här var alltså osynligt så
  // fort varumärket hade ett namn i sin profil, vilket det får av varje import.
  // Samma rot som osynken Calle mätte: två fält, ett namn.
  //
  // Därför: skriv utrymmets etikett OCH det visade namnet. För det AKTIVA
  // varumärket går det hela vägen ned i profilen (det är namnet på omslaget,
  // och dess profil är den enda som är laddad). För ett icke-aktivt varumärke
  // uppdateras `displayName` lokalt så listan säger sanning direkt — dess
  // molnprofil skrivs först när man växlar dit (se kortet `brand-name-two-fields`).
  async renameTeam(id, name) {
    const trimmed = (name || '').trim();
    if (!trimmed) return;
    const { error } = await supabase
      .from('teams')
      .update({ name: trimmed })
      .eq('id', id);
    if (error) return;
    set({
      teams: get().teams.map((t) => (t.id === id ? { ...t, name: trimmed, displayName: trimmed } : t)),
    });
    if (id === get().activeId) {
      try {
        const { default: useProfileStore } = await import('./useProfileStore');
        useProfileStore.getState().setField('brandName', trimmed);
      } catch { /* namnbytet på utrymmet står kvar även om profilen inte nås */ }
    }
  },

  async removeTeam(id) {
    const { teams, activeId } = get();
    if (teams.length <= 1) return; // never remove the last workspace
    const { error } = await supabase.from('teams').delete().eq('id', id);
    if (error) return;

    // Clear any localStorage cache keyed to the removed team so we don't
    // leak dead data (Supabase cascade handles cloud-side cleanup).
    try {
      const prefix = `ws-${id}-`;
      const keys = Object.keys(localStorage).filter((k) => k.startsWith(prefix));
      for (const k of keys) localStorage.removeItem(k);
    } catch {
      // ignore
    }

    const nextTeams = teams.filter((t) => t.id !== id);
    const nextActive = activeId === id ? nextTeams[0].id : activeId;
    writeActiveIdToStorage(nextActive);
    set({ teams: nextTeams, activeId: nextActive });
  },

  // Set the active team. Caller should reload the page afterwards so
  // stores re-hydrate their localStorage caches with the new prefix.
  setActive(id) {
    if (!get().teams.some((t) => t.id === id)) return;
    writeActiveIdToStorage(id);
    set({ activeId: id });
  },

  getActive() {
    const { teams, activeId } = get();
    return teams.find((t) => t.id === activeId) || null;
  },
}));

export default useWorkspaceStore;
