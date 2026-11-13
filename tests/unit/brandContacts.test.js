import { describe, it, expect } from 'vitest';
import { contactOf, withContact, replyAddress } from '../../src/lib/brandContacts';

describe('brandContacts', () => {
  it('svar går till säljkontakten före den allmänna adressen', () => {
    expect(replyAddress({ email: 'hello@x.se', contacts: [{ role: 'sales', email: 'sales@x.se' }] })).toBe('sales@x.se');
    expect(replyAddress({ email: 'hello@x.se', contacts: [] })).toBe('hello@x.se');
    expect(replyAddress({ email: 'hello@x.se', contacts: [{ role: 'sales', name: 'Gustav' }] })).toBe('hello@x.se');
  });
  it('withContact lägger till, ändrar och tar bort en tom kontakt', () => {
    let c = withContact([], 'sales', { name: 'Gustav' });
    expect(contactOf(c, 'sales')).toEqual({ role: 'sales', name: 'Gustav' });
    c = withContact(c, 'sales', { email: 'g@x.se' });
    expect(contactOf(c, 'sales').email).toBe('g@x.se');
    c = withContact(c, 'sales', { name: '', email: '' });
    expect(c).toEqual([]);
  });
});
