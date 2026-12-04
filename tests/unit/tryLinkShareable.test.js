// Kort try-link-redirect-not-shareable: adressen provlänken landar på går att skicka vidare.
import { describe, it, expect } from 'vitest';
import { withTryId, tryDoorFor, safeTryNext } from '../../src/lib/tryLink';

describe('withTryId', () => {
  it('lägger länkens id i adressen och behåller row och via', () => {
    expect(withTryId('/custom?row=13&via=try', 'goatlane-oqx67auoqp6h'))
      .toBe('/custom?row=13&via=try&try=goatlane-oqx67auoqp6h');
  });
  it('fungerar utan query', () => {
    expect(withTryId('/catalog', 'abcd1234')).toBe('/catalog?try=abcd1234');
  });
  it('ett ogiltigt id ändrar ingenting', () => {
    expect(withTryId('/custom?row=1', 'x"><script>')).toBe('/custom?row=1');
  });
  it('överlever safeTryNext-tvätten åt andra hållet (try läggs på efteråt)', () => {
    expect(withTryId(safeTryNext('/custom?row=2&evil=1'), 'abcd1234')).toBe('/custom?row=2&try=abcd1234');
  });
});

describe('tryDoorFor', () => {
  it('en ny besökare (ingen aktiv kopia) skickas genom dörren', () => {
    expect(tryDoorFor('?row=13&via=try&try=goatlane-oqx67auoqp6h', null)).toBe('/demo/try/goatlane-oqx67auoqp6h');
  });
  it('en besökare med en ANNAN länks kopia aktiv skickas också genom dörren', () => {
    expect(tryDoorFor('?try=abcd1234', 'other-9999')).toBe('/demo/try/abcd1234');
  });
  it('den som redan står i länkens kopia stannar (ingen loop)', () => {
    expect(tryDoorFor('?row=13&try=abcd1234', 'abcd1234')).toBeNull();
  });
  it('ingen try-parameter eller ett ogiltigt id: stanna', () => {
    expect(tryDoorFor('?row=13&via=try', null)).toBeNull();
    expect(tryDoorFor('?try=../../x', null)).toBeNull();
  });
});
