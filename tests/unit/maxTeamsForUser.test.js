import { describe, it, expect } from 'vitest';
import { maxTeamsForUser, MAX_TEAMS } from '../../src/store/useWorkspaceStore';

describe('maxTeamsForUser', () => {
  it('standardtaket utan undantag', () => {
    expect(maxTeamsForUser(null)).toBe(MAX_TEAMS);
    expect(maxTeamsForUser({ app_metadata: {} })).toBe(MAX_TEAMS);
  });
  it('app_metadata.max_teams höjer taket för det kontot', () => {
    expect(maxTeamsForUser({ app_metadata: { max_teams: 50 } })).toBe(50);
  });
  it('kan aldrig sänka taket eller sättas från user_metadata', () => {
    expect(maxTeamsForUser({ app_metadata: { max_teams: 1 } })).toBe(MAX_TEAMS);
    expect(maxTeamsForUser({ user_metadata: { max_teams: 50 } })).toBe(MAX_TEAMS);
    expect(maxTeamsForUser({ app_metadata: { max_teams: 'x' } })).toBe(MAX_TEAMS);
  });
});
