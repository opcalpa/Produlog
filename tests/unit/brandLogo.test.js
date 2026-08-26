import { describe, it, expect, beforeEach, vi } from 'vitest';

// Logotypen är det mest igenkännbara i ett varumärke och det enda vi inte
// hämtade. Två regler bär hela funktionen, och båda är av samma sort som redan
// kostat oss en gång (sample-starterns identitetsläcka):
//   1. En logga hon redan valt skrivs ALDRIG över.
//   2. Den vi la dit måste gå att ångra — annars är "Ångra stilmatchning" en lögn.

const profile = {
  brandLogo: '',
  brandColors: [],
  setBrandLogo: vi.fn(function (v) { profile.brandLogo = v; }),
  setBrandColors: vi.fn(function (v) { profile.brandColors = v; }),
};
const page = {
  documentStyles: { pageMargin: 20 },
  setDocumentStyle: vi.fn(),
  snapshot: vi.fn(),
};

vi.mock('../../src/store/useProfileStore.js', () => ({ default: { getState: () => profile } }));
vi.mock('../../src/store/useCatalogPageStore.js', () => ({ default: { getState: () => page } }));
vi.mock('../../src/store/useTableStore.js', () => ({ default: { getState: () => ({}) } }));
vi.mock('../../src/store/useImageStore.js', () => ({ default: { getState: () => ({}) } }));
vi.mock('../../src/store/useWorkspaceStore.js', () => ({ default: { getState: () => ({ isGuest: true }) } }));
// brandIngest tar en ångra-ögonblicksbild före varje URL-inläsning
// (ingestSnapshot), och den läser även uiPrefs. Utan mocken drar storen in
// auth-lyssnaren och hela sviten faller på en nod som inte har någon session.
vi.mock('../../src/store/useUiPrefsStore.js', () => ({ default: { getState: () => ({ setPrefs: vi.fn() }) } }));
vi.mock('../../src/lib/supabase.js', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));

const LOGO = 'data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E';
const SPEC = { bgColor: '#fff', textColor: '#111', accentColor: '#c00', headingColor: '#111', logo: LOGO };

async function load() {
  vi.resetModules();
  return import('../../src/lib/brandIngest.js');
}

beforeEach(() => {
  profile.brandLogo = '';
  profile.brandColors = [];
  profile.setBrandLogo.mockClear();
});

describe('logotyp från en infångad sajt', () => {
  it('fyller en TOM ruta', async () => {
    const { applyDesignSpec } = await load();
    applyDesignSpec(SPEC);
    expect(profile.brandLogo).toBe(LOGO);
  });

  it('rör ALDRIG en logga hon redan valt', async () => {
    const { applyDesignSpec } = await load();
    profile.brandLogo = 'data:image/png;base64,HENNES';
    applyDesignSpec(SPEC);
    // Hon bad om "matcha den här stilen", inte om att byta ut sin logotyp. En
    // tyst överskrivning upptäcks kanske först i en utskickad PDF.
    expect(profile.brandLogo).toBe('data:image/png;base64,HENNES');
    expect(profile.setBrandLogo).not.toHaveBeenCalled();
  });

  it('en spec utan logga lämnar rutan orörd', async () => {
    const { applyDesignSpec } = await load();
    const { logo, ...utanLogga } = SPEC;
    expect(logo).toBeTruthy();
    applyDesignSpec(utanLogga);
    expect(profile.setBrandLogo).not.toHaveBeenCalled();
  });

  it('Ångra tar bort loggan vi la dit', async () => {
    const { applyDesignSpec, restoreDesignSnapshot } = await load();
    const { undo } = applyDesignSpec(SPEC);
    expect(profile.brandLogo).toBe(LOGO);
    restoreDesignSnapshot(undo);
    // Tom ruta före → tom ruta efter Ångra. Utan detta blev loggan kvar och
    // "Ångra stilmatchning" ljög om vad den återställde.
    expect(profile.brandLogo).toBe('');
  });

  it('Ångra på en gammal ögonblicksbild utan fältet rör inte loggan', async () => {
    const { restoreDesignSnapshot } = await load();
    profile.brandLogo = 'data:image/png;base64,HENNES';
    restoreDesignSnapshot({ documentStyles: {}, brandColors: [] });
    expect(profile.brandLogo).toBe('data:image/png;base64,HENNES');
  });
});

describe('kvittot berättar att loggan följde med', () => {
  it('applyDesignSpec rapporterar när en logga faktiskt sattes', async () => {
    const { applyDesignSpec } = await load();
    expect(applyDesignSpec(SPEC).logoApplied).toBe(true);
  });

  it('rapporterar INTE när rutan redan var tagen', async () => {
    const { applyDesignSpec } = await load();
    profile.brandLogo = 'data:image/png;base64,HENNES';
    // Annars hade kvittot sagt "din logotyp följde med" om en logga hon
    // redan hade — samma överdrift som "och matchade stilen" var i morse.
    expect(applyDesignSpec(SPEC).logoApplied).toBe(false);
  });

  it('rapporterar inte när specen saknar logga', async () => {
    const { applyDesignSpec } = await load();
    const { logo, ...utan } = SPEC;
    expect(logo).toBeTruthy();
    expect(applyDesignSpec(utan).logoApplied).toBe(false);
  });
});
