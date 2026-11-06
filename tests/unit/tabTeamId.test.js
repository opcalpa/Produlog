// Kort brand-switch-other-tabs: varumärket hör till fliken. Ett byte i en
// annan flik (den delade localStorage-nyckeln ändras under oss) får inte flytta
// den här flikens sparningar till det andra varumärkets nycklar.
import { describe, it, expect, beforeEach } from 'vitest';
import {
  ACTIVE_TEAM_KEY,
  BASE_KEYS,
  wsKey,
  getActiveWorkspaceId,
  setActiveTeamId,
  __resetTabTeamIdForTests,
} from '../../src/lib/workspaceKey';

describe('flikens varumärke', () => {
  beforeEach(() => {
    localStorage.clear();
    __resetTabTeamIdForTests();
  });

  it('en annan fliks byte flyttar inte den här flikens nycklar', () => {
    localStorage.setItem(ACTIVE_TEAM_KEY, 'fine-little-day');
    expect(wsKey(BASE_KEYS.table)).toBe('ws-fine-little-day-produlog-data');
    // Flik B byter till Goatlane: bara den delade nyckeln ändras här.
    localStorage.setItem(ACTIVE_TEAM_KEY, 'goatlane');
    expect(getActiveWorkspaceId()).toBe('fine-little-day');
    expect(wsKey(BASE_KEYS.table)).toBe('ws-fine-little-day-produlog-data');
  });

  it('flikens eget byte gäller direkt och skrivs till den delade nyckeln', () => {
    localStorage.setItem(ACTIVE_TEAM_KEY, 'fine-little-day');
    getActiveWorkspaceId();
    setActiveTeamId('goatlane');
    expect(getActiveWorkspaceId()).toBe('goatlane');
    expect(localStorage.getItem(ACTIVE_TEAM_KEY)).toBe('goatlane');
  });

  it('omladdning startar i det senast valda varumärket', () => {
    localStorage.setItem(ACTIVE_TEAM_KEY, 'fine-little-day');
    getActiveWorkspaceId();
    localStorage.setItem(ACTIVE_TEAM_KEY, 'goatlane');
    __resetTabTeamIdForTests();
    expect(getActiveWorkspaceId()).toBe('goatlane');
  });

  it('inget varumärke ännu låses inte: bootens första skrivning slår igenom', () => {
    expect(getActiveWorkspaceId()).toBe(null);
    localStorage.setItem(ACTIVE_TEAM_KEY, 'goatlane');
    expect(getActiveWorkspaceId()).toBe('goatlane');
  });
});
