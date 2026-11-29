# UniGit: unified GitHub proof-of-work

**Problem.** Developers split work across several GitHub accounts (personal, college, freelance, open source). Anyone who opens a single profile sees a sparse contribution graph and underestimates the developer's real consistency. Being passed over after a profile review is one example of the cost, not the product's goal.

**Solution.** UniGit merges the daily contributions of up to 4 accounts into one heatmap, with a per-day breakdown by account and account filter pills.

## Run

```bash
npm install
cp .env.example .env   # optional: Supabase and Flagsmith keys
npm run dev
```

Without `VITE_FLAGSMITH_ENV_KEY` the app runs and shows the merged view with no experiment.

## The experiment (Toggle Wars, Track 01)

**Hypothesis.** Visitors engage more with the merged heatmap of all of a developer's GitHub accounts than with a single account's heatmap on its own. Engagement is hovering a day or filtering by account, which happens early in a visit.

**Flag.** `github_profile_layout_exp`, multivariate, two 50/50 arms: control (the flag's own value, e.g. `control`) shows one account alone like a normal GitHub profile, and `unified_heatmap` (with a key, or no exposures are recorded) shows all accounts merged. It works for any number of accounts: a control visitor is shown one account chosen from their anonymous id, so every account gets an even share. Flagsmith compares single-account against merged; it does not rank the individual accounts against each other. The app picks the view with `useExperiment`, which records the exposure. "Simulate new visitor" previews the merged view and "Back to my profile" returns to the assigned one. The winner can be rolled out through the same flag.

**Metrics** (case-sensitive event names):

| Role | Metric | Event | Aggregation | Direction |
| --- | --- | --- | --- | --- |
| Primary | Profile Engagement Rate | `profile_engaged` | Occurrence | Higher is better |
| Secondary | Profile Links Copied | `link_copied` | Occurrence | Higher is better |

`profile_engaged` fires once per visit, on the first heatmap hover or account-pill click. `link_copied` fires when "Copy profile link" is clicked.

**Setup in Flagsmith Cloud.** Enable the Managed Warehouse; create the multivariate flag (every variation needs a key) and the two metrics above; create the experiment on the flag with `Profile Engagement Rate` as primary, 100% of visitors, and start it. Put the client key in `VITE_FLAGSMITH_ENV_KEY` (also set it in Vercel and redeploy, since Vite bakes it into the build).

**Traffic.** Real visitors get bucketed by an anonymous id kept in localStorage ("Simulate new visitor" resets it, and a badge in the header shows the assigned layout). To add volume, run the simulator:

```bash
FLAGSMITH_SERVER_KEY=... npm run simulate
```

It sends 600 identities (`sim_visitor_001`..`600`) through `@flagsmith/nodejs` and calls `close()` to flush events.

> **Caveat:** the simulator uses hardcoded engagement rates (25% vs 45% engaged), so any Bayesian result from its traffic confirms the pipeline works, not a real effect. Say this in the demo.

## Results

_Add the Flagsmith results screenshot here: win probability, lift, credible interval, and exposure split._

## Profiles and links

You choose a profile name when you create your profile; your link is then `/<name>` (e.g. `/venkat`). Opening it shows the merged graph of all accounts saved under that name. Visitors see a read-only view; only the browser that created the profile can add or remove accounts (it holds a random edit key; clearing browser storage loses edit access).

- **With Supabase** (recommended, needed for links to work on other machines): create a project, run `supabase/schema.sql` in the SQL editor, then set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`. The table is locked; the browser can only call `get_profile` and `save_profile`.
- **Without Supabase**: profiles are stored in this browser's localStorage only, so the link works only on your own machine.

## Backend

- **`api/contributions.ts`** (Vercel function): `GET /api/contributions?user=<name>` returns the last year of daily counts. It reads the same public calendar fragment github.com serves for a profile, so counts match the profile page exactly, including private contributions the owner chose to show ("Include private contributions on my profile"). If GitHub's markup changes and parsing fails, it falls back to GitHub's GraphQL API when `GITHUB_TOKEN` is set. Vercel's edge caches each username for an hour (`s-maxage=3600`), so page loads are fast and GitHub is rarely called. Errors are not cached.
- **Supabase**: profile names and account lists (`supabase/schema.sql`).
- **Flagsmith**: the experiment.

`GITHUB_TOKEN` is optional (fallback only; a token with no scopes is enough; never prefix it with `VITE_`). Dates follow GitHub's logged-out (UTC) calendar.

Local `npm run dev` does not run functions, so it falls back to an unofficial public API (`github-contributions-api.jogruber.de`) that may lag GitHub. Use `npx vercel dev` to run the real backend locally.

## Roadmap

Multi-account Git push CLI: ask which account to push as and push with that account's credentials, avoiding collaborator invites and credential-manager swaps.
