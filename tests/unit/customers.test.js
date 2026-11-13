import { describe, it, expect } from 'vitest';
import { customerFromDesign, upsertCustomer, findCustomer, matchCustomers, applyCustomer, hasWork } from '../../src/lib/customizer/customers.js';

// Kort custom-customers-are-saved (Calle 2026-11-13): a club read once stays, and comes back on a click.
const logo = (n) => ({ name: `${n}.png`, dataUrl: `data:image/png;base64,${n}` });
const dgk = { kit: { from: 'dgk.nu', siteColours: ['#c8102e'] }, logos: { 'logo-dgk': logo('dgk') }, layers: [{ id: 'l1', kind: 'logo', logo: 'logo-dgk', zone: 'z' }] };

describe('saved customers', () => {
  it('a name and nothing else is not a customer yet', () => {
    expect(customerFromDesign('Djursholm', { logos: {}, layers: [] })).toBeNull();
    expect(customerFromDesign('', dgk)).toBeNull();
  });
  it('keeps the name, the site, the logo in use and the colours', () => {
    const c = customerFromDesign('Djursholms GK', dgk);
    expect(c).toMatchObject({ name: 'Djursholms GK', site: 'dgk.nu', kit: { from: 'dgk.nu' } });
    expect(Object.keys(c.logos)).toEqual(['logo-dgk']);
  });
  it('typing the name letter by letter updates ONE customer (same logo), never makes five', () => {
    let list = [];
    let n = 0;
    for (const name of ['D', 'Dj', 'Djursholm', 'Djursholms GK']) list = upsertCustomer(list, customerFromDesign(name, dgk), { makeId: () => `c${n++}` }).list;
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('Djursholms GK');
  });
  it('a new club is a new customer, newest first', () => {
    let list = upsertCustomer([], customerFromDesign('Djursholms GK', dgk), { now: 1, makeId: () => 'a' }).list;
    const pebble = { kit: { from: 'pebblebeach.com' }, logos: { 'logo-pb': logo('pb') }, layers: [] };
    list = upsertCustomer(list, customerFromDesign('Pebble Beach', pebble), { now: 2, makeId: () => 'b' }).list;
    expect(list.map((c) => c.id)).toEqual(['b', 'a']);
    expect(findCustomer(list, { site: 'DGK.nu' }).id).toBe('a');
    expect(matchCustomers(list, 'peb').map((c) => c.id)).toEqual(['b']);
    expect(matchCustomers(list, 'dgk').map((c) => c.id)).toEqual(['a']);
  });
  it('picking a customer puts its logo where the old one was, and its colours in the kit', () => {
    const pebble = { id: 'b', name: 'Pebble Beach', site: 'pebblebeach.com', logos: { 'logo-pb': logo('pb') }, kit: { from: 'pebblebeach.com', siteColours: ['#00856f'] } };
    const { recipe, swapped } = applyCustomer(dgk, pebble);
    expect(swapped).toBe(1);
    expect(recipe.layers[0].logo).toBe('logo-pb');
    expect(recipe.kit.from).toBe('pebblebeach.com');
    expect(recipe.logos['logo-pb']).toBeTruthy();
    expect(dgk.layers[0].logo).toBe('logo-dgk'); // the old design is untouched
  });
  it('knows a design with work from an empty one', () => {
    expect(hasWork(dgk)).toBe(true);
    expect(hasWork({ layers: [] })).toBe(false);
  });
});
