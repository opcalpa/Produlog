import { describe, it, expect, beforeEach, vi } from 'vitest';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import useProfileStore from '../../src/store/useProfileStore';
import { PAGE_PARTS, productPageParts, catalogWideParts, setPart } from '../../src/lib/pageParts';
import { notice } from '../../src/lib/notice';

vi.mock('../../src/lib/notice', () => ({ notice: vi.fn() }));

// Kort find-the-setting-anywhere (dom 2026-12-01): ett register över delar som går
// att slå av och på. En del slås på där dess sida är markerad, och "på" betyder synlig.

const ds = () => useCatalogPageStore.getState().documentStyles;
const t = (k, ...a) => `${k}${a.length ? `:${a.join(',')}` : ''}`;

beforeEach(() => {
  useCatalogPageStore.setState({ documentStyles: { layout: 'visual', grouping: { primary: 'Category' } } });
  useProfileStore.setState({ brandName: 'Maja Linen Studio', brandLogo: '', websiteUrl: 'https://maja.se/', email: 'hej@maja.se' });
});

describe('registret', () => {
  it('Layout visar bara det som är lika på alla sidor', () => {
    expect(catalogWideParts().map((p) => p.id)).toEqual(['header', 'footer', 'pageNumber']);
  });

  it('Produktsidor visar kapiteldelar bara när katalogen har kapitel', () => {
    expect(productPageParts(ds()).map((p) => p.id)).toContain('chapter');
    expect(productPageParts({ layout: 'visual' }).map((p) => p.id)).not.toContain('chapter');
  });

  it('kapitelbilden försvinner ur listan när kapitelrubriken är av', () => {
    const off = { ...ds(), grouping: { primary: 'Category', showPrimaryHeader: false } };
    expect(productPageParts(off).map((p) => p.id)).not.toContain('chapterImage');
  });

  it('kortets överrad och linje finns bara där renderaren ritar dem', () => {
    expect(productPageParts({ layout: 'table' }).map((p) => p.id)).not.toContain('eyebrow');
  });

  it('varje del har en roll att markera och ett namn', () => {
    for (const p of PAGE_PARTS) { expect(p.role).toBeTruthy(); expect(p.label).toMatch(/^pp/); }
  });
});

describe('slå på betyder synlig', () => {
  it('ett tomt sidhuvud får varumärkets namn', () => {
    setPart('header', true);
    expect(ds().showHeader).toBe(true);
    expect(ds().headerContent).toBe('Maja Linen Studio');
  });

  it('med en logga visas loggan i stället', () => {
    useProfileStore.setState({ brandLogo: '/logo.svg' });
    setPart('header', true);
    expect(ds().headerLogoEnabled).toBe(true);
    expect(ds().headerContent).toBeUndefined();
  });

  it('en text hon skrivit själv rörs inte', () => {
    useCatalogPageStore.setState({ documentStyles: { headerContent: 'Höst 2027' } });
    setPart('header', true);
    expect(ds().headerContent).toBe('Höst 2027');
  });

  it('en tom sidfot får adress och e-post', () => {
    setPart('footer', true);
    expect(ds().footerContent).toBe('maja.se · hej@maja.se');
  });
});

describe('dölja ger ett kvitto med Visa igen', () => {
  it('kvittot säger var delen finns, och knappen slår på den igen', () => {
    setPart('header', true);
    setPart('header', false, { t });
    expect(ds().showHeader).toBe(false);
    const [text, action] = notice.mock.calls.at(-1);
    expect(text).toBe('ppHiddenReceipt:ppHeader');
    action.run();
    expect(ds().showHeader).toBe(true);
  });

  it('kapitelrubriken skrivs i grupperingen, och kategorin står kvar', () => {
    setPart('chapter', false);
    expect(ds().grouping).toEqual({ primary: 'Category', showPrimaryHeader: false });
  });
});
