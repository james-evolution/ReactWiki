# Engineering Portal

A searchable engineering wiki whose content lives entirely in a remote git repository. Reads,
writes, and edits go directly to/from that repo — there is no separate database.

## Architecture

```
apps/
  web/                  React + TypeScript (Vite)
    src/api/            Typed fetch client for the server's REST API
    src/context/         Theme (dark/light) context
    src/pages/            Route-level components (home, wiki layout, page view, editor)
    src/components/
      layout/             App shell, sidebar (category accordion), theme toggle
      home/               Wiki cards
      markdown/           react-markdown rendering, syntax highlighting, Mermaid diagrams
      editor/             Split raw/preview editor (CodeMirror 6) + WYSIWYG editor (TipTap)
      dialogs/            New page / new category dialogs
      search/             Global search box (queries the server's search index)
  server/               Node + TypeScript (Express)
    src/git/             GitRepository — owns the single local clone, serializes all git ops
    src/content/         Reads/writes the wiki/category/page file structure, frontmatter parsing
    src/search/          Server-side FlexSearch index over all wiki content
    src/routes/          REST endpoints (wikis, pages, search, assets, git refresh)
    src/middleware/      Auth stub (see "Not implemented yet"), centralized error handling
packages/
  shared/               TypeScript types/DTOs shared by both apps (the API contract)
```

**Request flow:** the browser only ever talks to the Express server, never to git directly —
credentials for pushing to the remote live only on the server. On startup the server clones (or
pulls) `GIT_REMOTE_URL` into a local working copy at `GIT_LOCAL_PATH` and builds an in-memory
search index from it. Every read endpoint serves directly from that local working copy; every
write endpoint (save/create/delete) pulls the latest remote state, applies the change, commits,
and pushes — all inside a single serialized "write lock" (`GitRepository.writeLock`, in
`apps/server/src/git/repository.ts`) so concurrent requests can't corrupt the local clone or race
each other's commits. That same locked pull-then-check step is what makes the optimistic
concurrency check (below) race-free.

Search is server-side (FlexSearch, in-memory, rebuilt after every write) rather than a static
index shipped to the browser — this is the piece meant to beat MkDocs's default client-side lunr
search on relevance and scale as the wiki grows.

## Content repo conventions

The remote repo's folder structure *is* the wiki structure:

- Each **root-level folder** is a wiki (shown as a card on the home page).
  - An optional `index.md` (with optional frontmatter `title` / `description`) customizes the card;
    otherwise the folder name is humanized.
- Each **subfolder** within a wiki is a category (shown in the sidebar).
  - An optional `_category.json` — `{ "title": "...", "order": 1 }` — customizes display name/order.
- Each **markdown file** within a category is a page.
  - Optional YAML frontmatter (`title`, `order`, `description`) customizes display; otherwise the
    filename is humanized.

Example:

```
platform-eng/
  index.md
  onboarding/
    _category.json
    local-setup.md
    access-requests.md
  runbooks/
    incident-response.md
```

## Configuration (`.env`)

Copy `.env.example` to `.env` at the repo root and fill it in. All variables are read by the
server (`apps/server/src/config/env.ts`); only `GIT_REMOTE_URL` is required, the rest have
sensible defaults.

| Variable                | Required | Default                   | Purpose                                                                 |
| ------------------------ | -------- | -------------------------- | ------------------------------------------------------------------------ |
| `GIT_REMOTE_URL`         | Yes      | —                          | The content repo to clone/push to. HTTPS URL or a local filesystem path. |
| `GIT_BRANCH`             | No       | `main`                     | Branch the app reads from and writes to.                                |
| `GIT_USERNAME`           | No       | `git`                      | HTTP Basic username used alongside `GIT_TOKEN`.                         |
| `GIT_TOKEN`              | No       | *(empty)*                  | PAT with read/write access to `GIT_REMOTE_URL`. Required for saves to succeed against a real git host; not needed for a local path or read-only browsing of a public repo. |
| `GIT_AUTHOR_NAME`        | No       | `Engineering Portal Bot`   | Commit author name used for edits made through the app.                 |
| `GIT_AUTHOR_EMAIL`       | No       | `bot@example.com`          | Commit author email.                                                     |
| `GIT_LOCAL_PATH`         | No       | `./data/repo`              | Where the server keeps its local working clone (relative to `apps/server`, gitignored). |
| `PORT`                   | No       | `4000`                     | Port the Express API listens on.                                        |
| `CLIENT_ORIGIN`          | No       | `http://localhost:5173`    | Allowed CORS origin for the API — must match wherever the frontend is served from. |

`apps/web/.env` (copy from `apps/web/.env.example`) has one variable:

| Variable               | Required | Default                 | Purpose                                    |
| ------------------------ | -------- | ------------------------ | --------------------------------------------- |
| `VITE_API_BASE_URL`      | No       | `http://localhost:4000` | Where the frontend expects the API to be running. |

The `.env.example` also has commented-out `AZURE_AD_*` variables reserved for the deferred auth
phase — not read by anything yet.

## Running the app

```bash
npm install        # installs all workspaces (apps/web, apps/server, packages/shared)
npm run dev         # runs the API server and the Vite dev server together
```

- Web app: http://localhost:5173
- API: http://localhost:4000 (health check at `/health`)

On first run the server clones `GIT_REMOTE_URL` into `apps/server/data/repo` and builds the
search index — watch the server log for "Preparing content repo…" / "Building search index…"
before hitting the app.

Other scripts, runnable from the repo root or with `-w <workspace>` to target one app:

| Command             | What it does                                                        |
| -------------------- | ---------------------------------------------------------------------- |
| `npm run build`      | Builds `packages/shared`, then `apps/server`, then `apps/web`.        |
| `npm run lint`       | ESLint across the whole workspace.                                    |
| `npm run typecheck`  | `tsc --noEmit` for all three packages.                                |
| `npm run test`       | Vitest for `apps/server` (git conflict-flow tests) and `apps/web`.    |

## Editing & concurrency

Saves are optimistically concurrency-checked against the file's git blob SHA: the editor records
the SHA it loaded, and on save the server re-pulls and compares before writing. If someone else's
edit landed on the remote since you opened the page, the save is rejected with a 409 and the
editor shows a conflict dialog instead of silently overwriting their change. Your in-progress
draft is auto-persisted to `localStorage` and the editor stays open with your content intact, so
nothing is lost — you can copy your draft out, or explicitly load the latest remote version.

Relevant code: `apps/server/src/content/wikiService.ts` (`savePage`, the SHA check) and
`apps/web/src/pages/PageEditorPage.tsx` (draft autosave + conflict handling), with the dialog
itself in `apps/web/src/components/editor/ConflictDialog.tsx`.

The editor has two modes over the same markdown string: a split raw-markdown/live-preview view
(CodeMirror 6 + `react-markdown`) and a WYSIWYG view (TipTap, with a toolbar in
`apps/web/src/components/editor/EditorToolbar.tsx`), which round-trips through markdown via
`tiptap-markdown` rather than storing a proprietary format.

## Not implemented yet

**Deferred by design** (per the original scope):

- **Azure AD authentication**, plus locking write access to specific AD groups and read access to
  a specific AD org/tenant. `apps/server/src/middleware/auth.ts` has no-op `requireAuth` /
  `requireWriteAccess` stubs already wired into every route, and `.env.example` has the relevant
  variables reserved (commented out), so this is meant to be a matter of filling those in rather
  than restructuring routes.
- **Real-time, Google-Docs-style co-editing.** This was evaluated against the simpler
  optimistic-concurrency (SHA-check) approach that's actually implemented — real-time collab is
  possible (TipTap and CodeMirror 6 both have Yjs/CRDT integrations) but needs a separate stateful
  collab server (e.g. Hocuspocus), its own persistence for live document state, and a
  reconciliation story between that live state and the git-committed markdown file. Deliberately
  left out of the initial scaffold; the editor architecture doesn't preclude adding it later.

**Not yet wired up** (the backend supports these; there's no frontend UI for them yet):

- Deleting a page or category from the UI. `DELETE /api/wikis/:wiki/pages` exists and is tested,
  but no "Delete" button calls it yet.
- Creating a new wiki from the home page. `POST /api/wikis` exists (`wikiApi.create` in
  `apps/web/src/api/wikis.ts`), but there's no "New wiki" dialog wired to it yet — only new
  category/new page dialogs exist so far.

**Not implemented anywhere yet:**

- Renaming or moving a page or category (would need path-changing logic and relinking).
- Table editing in the WYSIWYG editor — `react-markdown`/`remark-gfm` already render GFM tables
  fine in view mode and in the split editor's preview pane, but TipTap has no table extension
  installed, so tables can't be authored in WYSIWYG mode yet (`@tiptap/extension-table` would add
  this).
