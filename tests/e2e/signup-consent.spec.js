import { test, expect } from './fixtures';

// Nobody may get an account without having been shown the terms and the
// privacy policy and actively accepting them. The gate is easy to lose by
// accident — it is one checkbox in a modal that is mostly about email and
// password — and losing it is invisible in the UI, so it gets its own guard.
//
// The Google button is the half that a naive test would miss: it sits OUTSIDE
// the <form>, so native `required` validation does not touch it, and it mints
// an account just as readily as the email path.

// The landing page's contact section has an `email` placeholder too, so every
// locator here is scoped to the auth modal — identified by the one control only
// it has, the Google button.
const authModal = (page) =>
  page.locator('form').filter({ has: page.getByRole('button', { name: /continue with google/i }) });

async function openAuth(page, which) {
  await page.goto('/');
  // Startsidan har ingen "start free"-knapp sedan 2026-11-17 (kort
  // `landing-one-purpose-three-sections`): kontot nås via Logga in-rutans
  // "inget konto? skapa ett", samma väg en besökare tar.
  await page.getByRole('button', { name: /^log in$/i }).first().click();
  const modal = authModal(page);
  await expect(modal).toBeVisible({ timeout: 20_000 });
  if (which === 'signup') await page.getByRole('button', { name: /don't have an account\? create one/i }).click();
  return modal;
}

const openSignup = (page) => openAuth(page, 'signup');

test('sign-up shows the consent checkbox, unchecked, with both documents linked', async ({ page }) => {
  const modal = await openSignup(page);

  const box = modal.locator('#accept-terms');
  await expect(box).toBeVisible();
  await expect(box).not.toBeChecked();

  await expect(modal.getByRole('link', { name: /terms of service/i })).toHaveAttribute('href', '/tos');
  await expect(modal.getByRole('link', { name: /privacy policy/i })).toHaveAttribute('href', '/privacy-policy');
});

test('the legal links open in a new tab so a half-typed form is not thrown away', async ({ page }) => {
  const modal = await openSignup(page);
  for (const name of [/terms of service/i, /privacy policy/i]) {
    await expect(modal.getByRole('link', { name })).toHaveAttribute('target', '_blank');
  }
});

// Whether the browser will let this form submit at all. Asserting "the modal is
// still open" is NOT enough — a failed signUp leaves the modal open too, so that
// version of this test passed even with the gate removed (verified by mutation).
//
// An earlier version stubbed the /auth/v1/signup route and counted calls. It
// caught the mutation, but it also left the Playwright worker alive: the suite
// went from 1.2 min to 5.6 min with "worker did not exit, force-killed it".
// Reading form validity proves the same thing without touching the network —
// an invalid form is one the browser refuses to submit, by specification.
const canSubmit = (modal) => modal.evaluate((form) => form.checkValidity());

test('the sign-up form is un-submittable while the box is unchecked', async ({ page }) => {
  const modal = await openSignup(page);
  await modal.getByPlaceholder('email').fill('consent-guard@example.com');
  await modal.getByPlaceholder('password').fill('correct-horse-battery');

  // Email and password are filled and valid, so the ONLY thing standing
  // between this visitor and an account is the consent checkbox.
  expect(await canSubmit(modal), 'no account may be created without consent').toBe(false);
  await expect(modal.locator('#accept-terms')).toBeVisible();
});

test('checking the box lets the same sign-up through — the gate is not a wall', async ({ page }) => {
  const modal = await openSignup(page);
  await modal.getByPlaceholder('email').fill('consent-guard@example.com');
  await modal.getByPlaceholder('password').fill('correct-horse-battery');
  await modal.locator('#accept-terms').check();

  expect(await canSubmit(modal)).toBe(true);
});

test('the Google button refuses to create an account until the box is checked', async ({ page }) => {
  const modal = await openSignup(page);

  // Never leaves for Google's consent screen…
  await modal.getByRole('button', { name: /continue with google/i }).click();
  await expect(page).toHaveURL(/localhost/);
  // …and says why, rather than looking broken.
  await expect(modal.getByRole('alert')).toContainText(/accept the terms/i);
});

test('checking the box clears the refusal', async ({ page }) => {
  const modal = await openSignup(page);
  await modal.getByRole('button', { name: /continue with google/i }).click();
  await expect(modal.getByRole('alert')).toBeVisible();

  await modal.locator('#accept-terms').check();
  await expect(modal.getByRole('alert')).toHaveCount(0);
});

test('log-in mode asks for no checkbox but still links both documents', async ({ page }) => {
  const modal = await openAuth(page, 'login');

  // A returning visitor accepted at sign-up; re-consenting to log in is noise.
  await expect(modal.locator('#accept-terms')).toHaveCount(0);

  // But the OAuth button above can still mint a brand-new account, so the
  // documents must stay one click away here too.
  await expect(modal).toContainText(/by continuing you agree/i);
  await expect(modal.getByRole('link', { name: /terms of service/i })).toHaveAttribute('href', '/tos');
  await expect(modal.getByRole('link', { name: /privacy policy/i })).toHaveAttribute('href', '/privacy-policy');
});
