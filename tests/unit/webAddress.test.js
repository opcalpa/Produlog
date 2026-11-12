import { describe, it, expect } from 'vitest';
import { webAddress } from '../../src/lib/customizer/address.js';

describe('webAddress', () => {
  it('lägger till https:// på en domän som man säger den', () => {
    expect(webAddress('dgk.nu')).toBe('https://dgk.nu');
    expect(webAddress(' www.ullnagolf.se ')).toBe('https://www.ullnagolf.se');
    expect(webAddress('brohofslott.se/klubben')).toBe('https://brohofslott.se/klubben');
    expect(webAddress('shop.example.co.uk/logo.png?x=1')).toBe('https://shop.example.co.uk/logo.png?x=1');
  });
  it('låter en adress med schema vara', () => {
    expect(webAddress('https://dgk.nu/')).toBe('https://dgk.nu/');
    expect(webAddress('http://a.se')).toBe('http://a.se');
  });
  it('säger nej till det som inte är en adress', () => {
    for (const t of ['', '   ', 'Djursholms GK', 'dgk', 'mailto:a@b.se', 'javascript:alert(1)', 'dgk .nu', 'a@b.se']) {
      expect(webAddress(t)).toBe('');
    }
  });
});
