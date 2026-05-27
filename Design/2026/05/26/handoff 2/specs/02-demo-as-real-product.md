# 02 — Demo as real product

## Decision

The public `/demo` route runs the **same React app** a paying user sees. There is **no shadow codebase**, no `DemoCatalogPage.jsx` cousin to `CatalogPage.jsx`. Guest users hydrate with pre-populated `demoSeed` data, interact with full fidelity, and only encounter friction when they try to **persist** (save, share, export, upload) — which is exactly the moment to ask for signup.

## Why this matters

1. **Zero drift.** Demo features never lag behind real features.
2. **Faster development.** Build a feature once. `/demo` gets it automatically.
3. **Premium-trust signal.** What evaluators see in the demo IS what they get after signup. No "wait, this was different" disappointment.

## Architecture — three new things

### 1. Guest-mode flag in `useWorkspaceStore`

```js
// src/store/useWorkspaceStore.js
const useWorkspaceStore = create((set) => ({
  // ... existing fields
  isGuest: false,

  enterGuestMode: (sampleId) => {
    // Hydrate all stores from demoSeed
    const seed = DEMO_SEEDS[sampleId];
    useTableStore.setState(seed.table);
    useCatalogPageStore.setState(seed.catalog);
    useProfileStore.setState(seed.profile);
    useImageStore.setState({ folders: seed.imageFolders });
    set({ isGuest: true, activeId: `demo-${sampleId}` });
  },
}));
```

Set this in `src/App.jsx` based on URL:

```js
useEffect(() => {
  if (window.location.pathname.startsWith('/demo')) {
    const sampleId = new URLSearchParams(window.location.search).get('brand') || 'maja';
    useWorkspaceStore.getState().enterGuestMode(sampleId);
  }
}, []);
```

### 2. `demoSeed.json` per sample brand

`handoff/data/demoSeed.example.json` shows the shape. Three sample brands ship by default:
- **Maja Linen Studio** (fashion / home textiles) — primary demo
- **Nordbrenn Lighting** (lighting / objects) — alternative
- **Studio Argile** (ceramics) — alternative

Each contains: products rows, image folder structure (with base64 thumbnails or hosted URLs), catalog pages (cover + 14 inside pages), profile fields, brand colors.

### 3. `usePersist` hook

The single gate for all persistence operations. See `components/usePersist.js` in this handoff folder.

Every component that today calls `useTableStore.getState().setRows(...)` followed by a `cloudSync()` should call `usePersist().save({ table: ... })` instead. The hook:
- For members/owners: calls the real Supabase sync.
- For guests: shows the contextual signup modal and rejects the promise.

The KEY rule: **in-memory edits flow normally**. The gate only fires when the data needs to leave the browser.

## What gates / what doesn't

See the full matrix below. Key rule of thumb:

> **Lives in the browser → allow.**
> **Goes to a server, another user, or a file on disk → gate.**

### Permission matrix

Gate values: `allow` (works fully) · `signup` (fires signup modal) · `deny` (hidden/disabled)

#### Browse & view
| Feature                          | Guest  | Member | Owner | Note |
|----------------------------------|--------|--------|-------|------|
| Open /demo, load sample brand    | allow  | allow  | allow | Hydrate from demoSeed.json. No server call. |
| View any catalog page            | allow  | allow  | allow | Read-only browsing always free. |
| Switch between 3 sample brands   | allow  | deny   | deny  | Demo-only feature. Members see workspace switcher instead. |
| Presentation mode (fullscreen)   | allow  | allow  | allow | Read-only viewer. |

#### Edit (in-session)
| Feature                          | Guest  | Member | Owner | Note |
|----------------------------------|--------|--------|-------|------|
| Edit product cell (inline)       | allow  | allow  | allow | In-memory only for guest. Local autosave to localStorage. |
| Edit text / typography           | allow  | allow  | allow | Same. |
| Drag image onto catalog page     | allow  | allow  | allow | Local object URL. Never uploaded for guest. |
| Upload to image library          | signup | allow  | allow | Triggers signup. Photos shouldn't sit in browser memory. |
| Apply template / brand kit       | allow  | allow  | allow | Rewrites in-memory styles. |
| Add / remove / reorder pages     | allow  | allow  | allow | In-memory. |

#### Persistence
| Feature                          | Guest  | Member | Owner | Note |
|----------------------------------|--------|--------|-------|------|
| Auto-save to cloud               | deny   | allow  | allow | Guest sees "Demo · changes not saved" badge. |
| Local autosave (browser)         | allow  | allow  | allow | localStorage 7-day TTL for guests. |
| Name & save catalog              | signup | allow  | allow | Modal: "Save your work — we'll keep everything." |
| Version history                  | deny   | allow  | allow | Server feature. |

#### Export & share
| Feature                          | Guest  | Member | Owner | Note |
|----------------------------------|--------|--------|-------|------|
| Export PDF                       | signup | allow  | allow | MAJOR signup trigger. |
| Watermarked preview PDF          | allow* | deny   | deny  | OPTIONAL: low-res PDF for taste-testing. Aggressive funnel. |
| Create smart link                | signup | allow  | allow | Server storage required. |
| Open someone else's smart link   | allow  | allow  | allow | Always public. |
| Comment on a smart link          | signup | allow  | allow | Or magic-link email. |

#### Team & workspace
| Feature                          | Guest  | Member | Owner | Note |
|----------------------------------|--------|--------|-------|------|
| Invite teammate                  | signup | allow  | allow | Requires workspace. |
| Switch workspaces                | deny   | allow  | allow | Replaced by sample-brand switcher for guest. |
| Workspace settings               | deny   | deny   | allow | Owner-only. |
| Billing & plan                   | deny   | deny   | allow | Owner-only. |

#### Account
| Feature                          | Guest  | Member | Owner | Note |
|----------------------------------|--------|--------|-------|------|
| Sign up (Google or email)        | allow  | deny   | deny  | The funnel target. |
| Migrate guest work → new account | allow  | deny   | deny  | KEY FEATURE. See below. |

## Migration: guest → new account

When a guest signs up mid-session, transfer everything they made.

```js
// On successful signup
async function migrateGuestToAccount(userId) {
  const guestState = {
    table:    useTableStore.getState(),
    catalog:  useCatalogPageStore.getState(),
    profile:  useProfileStore.getState(),
    images:   useImageStore.getState(),
  };

  const { workspaceId } = await fetch('/api/migrate-guest', {
    method: 'POST',
    body: JSON.stringify({ userId, guestState }),
  }).then((r) => r.json());

  useWorkspaceStore.setState({ isGuest: false, activeId: workspaceId });
  navigate('/catalog');
}
```

Land the user inside their own editor with everything intact. Confirmation toast: "Saved as: My first catalog · maja-aw26."

## Signup modal — contextual copy

The modal that fires from `usePersist` is one component; its copy changes based on the reason.

| Reason       | Title                      | Body                                                                                          | CTA                |
|--------------|----------------------------|-----------------------------------------------------------------------------------------------|--------------------|
| `save`       | Save your work             | "You've made 14 edits. Create an account in 10 seconds — we'll keep everything."              | Continue with Google |
| `exportPdf`  | Export PDF                 | "Free during private beta. Sign up to download as high-res vector PDF."                       | Get my PDF          |
| `createShare`| Share a smart link         | "Smart links update when you change a price. Create an account to get yours."                 | Create my link      |
| `upload`     | Upload your own photos     | "Drop your real product photography — we'll keep it secure in your library."                  | Upload to my library|

Always include a secondary "Keep playing without an account" link so the gate never feels like a wall.

## Communicating "no save" to guests

Instead of the "Saved · 2s ago" indicator a member sees, the guest sees a subtle badge in the app bar:

```
Demo · changes not saved
```

Tooltip on hover: "Sign up to save your work — we'll keep everything you've made."

No popups, no nags. Honest signal that the user has control over.

## Honesty rule

Never lie to the guest.
- Don't show a "saving…" indicator if it won't save.
- Don't say "click Export" if Export will gate.
- The badge says "Demo · changes not saved" — direct.
- Buttons say "Export PDF" same as members, but the modal makes the gate explicit before any action.

## Analytics — what to track

The single most important funnel metric for the business.

Events:
- `demo_enter` (sampleId)
- `demo_edit` (kind: 'cell' | 'text' | 'image' | 'page')
- `gate_fired` (reason: 'save' | 'exportPdf' | 'createShare' | 'upload')
- `gate_dismissed` (reason)
- `signup_completed` (referrer: 'gate' | 'cta' | 'direct')
- `migrate_success` (workspaceId, edit_count)

Watch `gate_fired → signup_completed` conversion per reason. The highest-converting gate tells you what to surface harder.

## Open questions for the team

1. **Default sample brand** — Maja, or rotate weekly to test which converts best?
2. **Watermarked preview PDF** — ship in v1 or skip? Increases conversion but adds work.
3. **Email-only signup for comments** — vs full account requirement? Lighter friction wins for engagement.
4. **localStorage TTL** — 7 days suggested. Confirm.
5. **Demo migration** — should we let users "preview" their workspace state before committing the migration? Or auto-migrate and let them undo within 24h?
