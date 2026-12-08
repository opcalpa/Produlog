import { describe, it, expect, beforeEach } from 'vitest';
import useProfileStore from '../../src/store/useProfileStore';
import { adoptSiteStoryAndContact } from '../../src/lib/afterImport';
import { wsKey, BASE_KEYS } from '../../src/lib/workspaceKey';

// Kort brand-tagline-harvested-but-dropped: importen skrev slogan i minnet, men den
// sparades aldrig på disk och var borta efter en omladdning.
describe('butikens slogan', () => {
  beforeEach(() => {
    useProfileStore.setState({ brandStory: '', tagline: '', brandImage: '', brandSources: [], brandFieldSources: {} });
  });

  it('en slogan från importen ligger på disk', () => {
    adoptSiteStoryAndContact({ story: { heading: 'Made slowly', text: 'x'.repeat(200) } }, 'https://shop.example', { fresh: true });
    expect(useProfileStore.getState().tagline).toBe('Made slowly');
    const disk = JSON.parse(localStorage.getItem(wsKey(BASE_KEYS.profile)) || '{}');
    expect(disk.tagline).toBe('Made slowly');
  });

  it('en slogan skriven för hand sparas också', () => {
    useProfileStore.getState().setFieldByUser('tagline', 'Linen for long days');
    const disk = JSON.parse(localStorage.getItem(wsKey(BASE_KEYS.profile)) || '{}');
    expect(disk.tagline).toBe('Linen for long days');
  });
});
