import { describe, it, expect } from 'vitest';
import { buildCandidates, pickDefaults } from '../../src/lib/siteIdentity';

const DESIGN = { logo: 'data:image/png;base64,LOGO', bgColor: '#F5F1EA', textColor: '#1a1a1a', accentColor: '#2F4A3A', headingFont: 'Playfair Display', bodyFont: 'Inter' };
const STORY = {
  website: 'https://goatlane.com', email: 'begoat@goatlane.com',
  social: { instagram: 'https://instagram.com/goatlanegolfers', tiktok: 'https://tiktok.com/@goatlane' },
  story: { heading: 'For the Golf Course', text: 'A'.repeat(200) }, images: ['https://goatlane.com/a.jpg'],
};

describe('sajtfyndet före skrivning', () => {
  it('tomt varumärke: allt är nytt och ikryssat', () => {
    const { candidates, missing } = buildCandidates({ design: DESIGN, story: STORY }, { brandColors: [{ hex: '#1a1a2e' }, { hex: '#c9a96e' }, { hex: '#e94560' }] });
    expect(candidates.every((c) => c.state === 'new')).toBe(true);
    expect(pickDefaults(candidates)).toEqual(new Set(candidates.map((c) => c.key)));
    expect(missing).toEqual(expect.arrayContaining(['phone', 'address']));
    expect(missing).not.toContain('email');
  });

  it('ett ifyllt fält blir "ersätter" och är inte ikryssat; samma värde visas inte', () => {
    const profile = { email: 'sales@goatlane.com', websiteUrl: 'https://goatlane.com', brandLogo: 'data:old' };
    const { candidates } = buildCandidates({ design: DESIGN, story: STORY }, profile);
    const email = candidates.find((c) => c.key === 'email');
    expect(email.state).toBe('replace');
    expect(email.current).toBe('sales@goatlane.com');
    expect(candidates.find((c) => c.key === 'websiteUrl')).toBeUndefined();
    expect(candidates.find((c) => c.key === 'brandLogo').state).toBe('replace');
    const ticked = pickDefaults(candidates);
    expect(ticked.has('email')).toBe(false);
    expect(ticked.has('brandLogo')).toBe(false);
    expect(ticked.has('instagram')).toBe(true);
  });

  it('ett typsnitt som inte går att ladda kommer inte med', () => {
    const { candidates } = buildCandidates({ design: DESIGN, story: null, resolveFont: (f) => (f === 'Inter' ? 'Inter' : null) }, {});
    expect(candidates.find((c) => c.key === 'headingFont')).toBeUndefined();
    expect(candidates.find((c) => c.key === 'bodyFont').value).toBe('Inter');
  });
});
