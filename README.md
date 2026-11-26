# Listransfer

A local React + TypeScript web app for transferring Spotify playlists (with full ownership on the destination account) and optional library items from one Spotify account to another.

## Stack & Architecture

- **UI & Design System:** Tailwind CSS v4, shadcn/ui (`radix-ui`), [beUI](https://beui.dev/) animated components (`motion`), following [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md) (_Variant B — Monochrome Rail_, dark-first with light toggle).
- **Data Fetching & API Layer:** TanStack React Query (`@tanstack/react-query`) backed by a shared Axios client factory (`src/shared/api/httpClient.ts`) with automatic Bearer token injection, `401` token refresh deduplication, `429` `Retry-After` backoff, and `AbortSignal` support.
- **Feature-Based Structure:**
  - `src/app/` — App shell and providers (`QueryClientProvider`, `MotionConfig`, `ThemeProvider`, `TooltipProvider`, `AuthProvider`)
  - `src/shared/` — Shared Axios clients, normalizers, cover image proxy helper, backup writer, and types
  - `src/features/auth/` — OAuth 2.0 PKCE flow (`show_dialog=true`, `127.0.0.1` loopback), Deck A/B session context, account slot cards
  - `src/features/setup/` — Spotify Developer Dashboard setup dialog (BYOK Client ID + Demo Mode)
  - `src/features/library/` — Left utility rail, React Query hooks (`useAccountPlaylists`, `usePlaylistItems`, `useLibraryExtras`), playlist rows with expandable track previews
  - `src/features/transfer/` — Batching transfer engine (`100` playlist items / `40` library URIs), sticky bottom Action Dock, live `TransferConsole`

## Spotify Developer Setup (Required Once)

1. Sign into the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) using your **Spotify Premium** account (your destination account — only the app owner needs Premium).
2. Click **Create app**, choose **Web API**, and add this exact Redirect URI:
   ```text
   http://127.0.0.1:5173/callback
   ```
3. Open **Settings → User Management** and add the email address of your **old (free/non-Premium) Spotify account** to the allowlist (Development Mode supports up to 5 allowlisted users).
4. Copy the **Client ID** (no Client Secret needed for PKCE).

## Running Locally

```bash
bun install
bun run dev
```

Open **`http://127.0.0.1:5173`** in your browser (do **not** use `localhost`). Open **API Setup** in the left rail to paste your Client ID, or click **Preview with sample library** to explore the full transfer workspace without credentials.

## Scripts

- `bun run dev` — Start Vite dev server on `http://127.0.0.1:5173`
- `bun run test` — Run Vitest unit tests (note: `bun run test` invokes Vitest, whereas `bun test` runs Bun's native test runner)
- `bun run build` — Typecheck (`tsc -b`) and build production bundle
- `bun run typecheck` — Run TypeScript typechecking (`tsc -b`)
- `bun run lint` — Run Oxlint across the repository
- `bun run lint:fix` — Run Oxlint with auto-fixes (`oxlint --fix`)
- `bun run fmt` — Format files in place with Oxfmt
- `bun run fmt:check` — Check formatting with Oxfmt (`oxfmt --check`)
- `bun run check` — Run formatting check, Oxlint, and TypeScript typechecking
