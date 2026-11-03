// Sidhuvudets linje ärver kapitelrubrikens bläck när ingen egen färg är satt
// (Calle 2026-11-03: vit sidhuvudslinje bredvid mörk kapitellinje på beige).
import { describe, it, expect } from 'vitest';
import { chapterInk } from '../../src/components/catalog/CategoryHeader.jsx';

describe('chapterInk', () => {
  it('mallens kapitelfärg på beige papper: samma mörka bläck som kapitellinjen', () => {
    expect(chapterInk({ groupHeaderColor: '#2b2420', pageBg: '#d8cbb4' }).toLowerCase()).toBe('#2b2420');
  });
  it('utan mall: mörkt standardbläck, aldrig det gamla ljusgrå #e5e7eb', () => {
    expect(chapterInk({}).toLowerCase()).not.toBe('#e5e7eb');
  });
});
