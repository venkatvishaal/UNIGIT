# UniGit: unified GitHub proof-of-work

**Problem.** Developers split work across several GitHub accounts (personal, college, freelance, open source). Anyone who opens a single profile sees a sparse contribution graph and underestimates the developer's real consistency. Being passed over after a profile review is one example of the cost, not the product's goal.

**Solution.** UniGit merges the daily contributions of up to 4 accounts into one heatmap, with a per-day breakdown by account and account filter pills.

## Run

```bash
npm install
cp .env.example .env   # optional: Supabase and Flagsmith keys
npm run dev
```

Without `VITE_FLAGSMITH_ENV_KEY` the app runs and shows the unified layout (only an explicit `fragmented_profile` flag value shows the single-account layout).

## Flagsmith (optional layout flag)

Flag `github_profile_layout_exp` switches between `fragmented_profile` (one account's graph plus sidebar links) and `unified_heatmap` (merged graph). The telemetry drawer shows the identity and variant. The app sends no conversion events, so there is no experiment metric yet.

Traffic simulator (pipeline check only, engagement rates are hardcoded):

```bash
FLAGSMITH_SERVER_KEY=... npm run simulate
```

## Profiles and links

You choose a profile name when you create your profile; your link is then `/<name>` (e.g. `/venkat`). Opening it shows the merged graph of all accounts saved under that name. Visitors see a read-only view; only the browser that created the profile can add or remove accounts (it holds a random edit key; clearing browser storage loses edit access).

- **With Supabase** (recommended, needed for links to work on other machines): create a project, run `supabase/schema.sql` in the SQL editor, then set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`. The table is locked; the browser can only call `get_profile` and `save_profile`.
- **Without Supabase**: profiles are stored in this browser's localStorage only, so the link works only on your own machine.

Contributions come from the last year of public contribution calendars (include private counts in each account's GitHub profile settings), fetched via an unofficial public API (`github-contributions-api.jogruber.de`), which caches and may lag GitHub or rate-limit. Dates follow GitHub's logged-out (UTC) view.

## Roadmap

Multi-account Git push CLI: ask which account to push as and push with that account's credentials, avoiding collaborator invites and credential-manager swaps.
