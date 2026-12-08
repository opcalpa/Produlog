import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Calle 2026-11-30: "ska inte Sign out stå bredvid Delete account?" Logga ut står bland
// kontots rader, efter Team och före Radera konto, och inte i ⋯-menyn. Flyttad från
// profile-drawer.spec.js 2026-12-08: demot visar Logga in där, och sviten har ingen användare.
describe('Logga ut i profillådan', () => {
  const src = readFileSync('src/components/profile/ProfilePage.jsx', 'utf8');
  it('står efter Team och före Radera konto', () => {
    const team = src.indexOf('<Row id="team"');
    const signout = src.indexOf('data-profile-row="signout"');
    const del = src.indexOf('<Row id="delete"');
    expect(team).toBeGreaterThan(0);
    expect(signout).toBeGreaterThan(team);
    expect(del).toBeGreaterThan(signout);
  });
  it('finns inte i ⋯-menyn', () => {
    const menu = src.slice(src.indexOf('role="menu"'), src.indexOf('role="menu"') + 1200);
    expect(menu).not.toMatch(/data-profile-signout/);
  });
});
