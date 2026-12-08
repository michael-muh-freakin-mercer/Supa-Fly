# Site studio design

The "Design" tab of the Supa Fly dashboard. Status: shipped 2026-12-08 (PRs #15, #17).

## Why

Edit, preview, revise and publish the site's design and copy in one place, without opening a code editor.

This is the first of two builds. The second covers running and growing the business (Overview, Operations, Accounts, Sales, Marketing) and gets its own design.

## What you see

```
[Design]
  [ Edit text ]  [ Ask for a change ]

  Open changes
  "Make the hero bigger"    ready      [Preview] [Revise] [Publish] [Discard]
  Home headline             building
```

- **Edit text:** pick a page section, type over its text, save.
- **Ask for a change:** describe it in plain words, send.
- Each save or request becomes one open change with its own preview link.
- **Revise:** type a follow-up. The same change and preview update.
- **Publish:** puts the change on the live site.
- **Discard:** closes the change. Nothing on the site is affected.

States: `working`, `building`, `ready`, `failed` (with a link to the log), `out of date` (conflicts with something published since; Revise fixes it).

## Goals

- Change any text on the marketing pages without code.
- Change layout and design by describing it.
- See every change on a real preview before it goes live.

## Not included

- Live, instant editing. A change takes minutes to preview.
- Drag-and-drop or color and font pickers.
- Uploading images.
- Editing the legal pages (`public/legal/`) or editors' picks.
- An undo button. To undo a publish, use Vercel's rollback.

## Must never happen

- A change reaches `main` without the founder pressing Publish.
- A change with failing checks gets published.
- A studio change touches booking, payment, login, database or workflow code.
- Anyone but the admin starts, revises or publishes a change.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **GitHub does the work (picked)** | Least to build. Minutes per change. |
| Dashboard runs its own AI in a cloud sandbox | About a minute per change. Much more to build, secure and pay for. |
| Local only, on the founder's computer | Seconds per change. Not usable from elsewhere. |

The founder picked GitHub.

## How it works

1. The dashboard starts a GitHub Actions workflow that runs Claude (`anthropics/claude-code-action`).
2. Claude edits a new branch and opens a pull request against `main`.
3. CI and the Vercel preview run on the pull request.
4. The dashboard reads the pull request's state and preview link from GitHub.
5. Publish merges the pull request. Vercel deploys `main`.

Text edits skip step 1 for English: the dashboard commits `src/locales/en.json` itself and opens the pull request. Claude then updates `src/locales/fr.json` on the same branch.

GitHub holds all studio state. No new database tables.

## Constraints

- Admin only, through `requireAdmin()`, on the pages and on every action.
- New variables go in `src/libs/Env.ts`: a GitHub token limited to this repository.
- The Claude credential is a GitHub Actions secret, never in the app.
- `main` has no branch protection, so the dashboard itself checks that all checks passed before merging.
- The dashboard also checks the changed files before merging. Allowed: marketing pages, shared marketing components, styles, `src/locales/`, tests and `public/` images. Anything else blocks Publish.
- The repository is public: requests and diffs are readable by anyone. The form says so.
- The workflow only starts from the dashboard or the repository owner, never from a stranger's comment.
- Pull requests must be opened with a token that triggers CI. Pull requests made with the default `GITHUB_TOKEN` don't.
- Follow `AGENTS.md`.

## Build order

1. Text editing, preview, publish, discard. Usable on its own.
2. Ask for a change and Revise.

## Calls made without asking

Check these.

- French is updated by Claude after each English edit.
- Claude runs on the founder's Claude subscription token, not a separate API key.
- Several changes can be open at once.
- The preview opens in a new browser tab.
- The studio works on a phone screen.

## Left to the builder

Workflow inputs, how text is grouped by page section, how the tab refreshes states, and the exact allowed file paths.
