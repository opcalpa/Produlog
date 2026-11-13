import { describe, it, expect, beforeEach } from 'vitest';
import useProfileStore from '../../src/store/useProfileStore';
import { adoptSiteStoryAndContact, adoptSiteLogo } from '../../src/lib/afterImport';
import { brandFieldOfProfileKey, USER } from '../../src/lib/brandSources';

// Kort profile-drawer-everywhere-and-polished, punkt 2: a hand edit on any surface
// locks the field, so the next import (any shop) leaves it.
const DATA = {
  story: { heading: 'For the Golf Course', text: 'B'.repeat(400) },
  email: 'hello@othershop.com',
  social: { instagram: 'https://instagram.com/othershop' },
};

describe('handändringar låser fältet mot nästa import', () => {
  beforeEach(() => {
    useProfileStore.setState({
      brandStory: '', tagline: '', brandImage: '', websiteUrl: '', email: '', instagram: '',
      brandLogo: '', brandSources: [], brandFieldSources: {},
    });
  });

  it('e-post skriven för hand står kvar när en butik läses in', () => {
    useProfileStore.getState().setFieldByUser('email', 'sales@goatlane.com');
    adoptSiteStoryAndContact(DATA, 'https://othershop.com', { fresh: true });
    expect(useProfileStore.getState().email).toBe('sales@goatlane.com');
    expect(useProfileStore.getState().brandFieldSources.email).toBe(USER);
  });

  it('en tömd e-post är också ett val: importen fyller den inte', () => {
    useProfileStore.getState().setFieldByUser('instagram', '');
    adoptSiteStoryAndContact(DATA, 'https://othershop.com', { fresh: true });
    expect(useProfileStore.getState().instagram).toBe('');
  });

  it('logga uppladdad för hand stoppar sajtens logga', () => {
    useProfileStore.getState().setBrandLogoByUser('data:image/png;base64,AAAA');
    expect(adoptSiteLogo('https://othershop.com/logo.png', 'https://othershop.com')).toBe('owned-by-user');
    expect(useProfileStore.getState().brandLogo).toBe('data:image/png;base64,AAAA');
  });

  it('importens egna skrivningar låser inget', () => {
    adoptSiteStoryAndContact(DATA, 'https://othershop.com', { fresh: true });
    expect(useProfileStore.getState().brandFieldSources.email).not.toBe(USER);
  });

  it('profilnycklar kartläggs till källbokens ord', () => {
    expect(brandFieldOfProfileKey('brandLogo')).toBe('logo');
    expect(brandFieldOfProfileKey('city')).toBe('address');
    expect(brandFieldOfProfileKey('headingFont')).toBe('headingFont');
    expect(brandFieldOfProfileKey('brandName')).toBe(null);
  });
});
