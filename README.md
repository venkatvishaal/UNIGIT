# UniGit: unified GitHub proof-of-work

**Hackathon:** Toggle Wars, the Flagsmith Experimentation Hackathon
**Track entered:** Track 01, Test Something Real
**Live app:** https://uni-git-mu.vercel.app
**Demo video:** _add link here_

## The problem

Developers split their work across several GitHub accounts (personal, college, freelance, open source). Anyone who opens a single profile sees a sparse contribution graph and underestimates the developer's real, consistent work.

## What UniGit does

UniGit merges the daily contributions of any number of GitHub accounts into one GitHub-style heatmap, with a per-day breakdown by account, account filter pills, and a streak. You choose a profile name and your link is `/<name>`, for example `/venkat`.

## How Flagsmith is used (the experiment)

The question UniGit asks: **does showing the merged heatmap make visitors engage more than showing one account on its own?**

**Hypothesis.** Visitors engage more with the merged heatmap of all of a developer's GitHub accounts than with a single account's heatmap on its own. Engagement is hovering a day or clicking an account pill, which happens early in a visit.

**Flag.** `github_profile_layout_exp`, a multivariate flag with two arms, split 50/50:

| Arm | Flag value | What the visitor sees |
| --- | --- | --- |
| Control | `control` | One account's heatmap, like a normal GitHub profile, with the other accounts as plain links |
| Variation | `unified_heatmap` (has a key) | All accounts merged into one heatmap |

It works for any number of accounts. Flagsmith decides single vs merged; for a control visitor, which single account is shown is picked from their anonymous id, so every account gets an even share. Flagsmith compares single-account against merged; it does not rank individual accounts against each other.

**Metrics** (event names are case-sensitive):

| Role | Metric | Event | Aggregation | Direction |
| --- | --- | --- | --- | --- |
| Primary | Profile Engagement Rate | `profile_engaged` | Occurrence | Higher is better |
| Secondary | Profile Links Copied | `link_copied` | Occurrence | Higher is better |

`profile_engaged` fires once per visit, on the first heatmap hover or account-pill click. `link_copied` fires when "Copy profile link" is clicked.

**Where it is in the code**
- `src/App.tsx`: `useExperiment('github_profile_layout_exp')` evaluates the flag and records the exposure in one step; the returned value picks the layout.
- `src/track.ts`: `flagsmith.trackEvent(...)` sends the conversion events.
- `src/hooks/useRecruiterId.ts`: a stable anonymous id kept in localStorage, so a visitor always gets the same arm and events join to their exposure.
- `scripts/simulate-traffic.ts`: a Node script using `@flagsmith/nodejs` (9.1+) that sends 600 simulated visitors and calls `close()` to flush events.

The app uses `@flagsmith/flagsmith` 12.4+, which supports experimentation events.

**Demo controls.** When the Flagsmith key is set, the header shows "Simulate new visitor", which previews the fully merged heatmap, and "Back to my profile", which returns to the layout Flagsmith assigned.

## Results

Traffic came from the simulator (600 visitors, 303 control and 298 unified) using hardcoded engagement rates (25% vs 45%). **The numbers show the pipeline works end to end; they are not evidence of a real effect on real visitors.**

| Metric | Control | Unified | Lift | 95% credible interval | Chance unified wins |
| --- | --- | --- | --- | --- | --- |
| Profile Engagement Rate (primary) | 80 of 303 (26%) | 141 of 298 (47%) | +79% | +39% to +119% | 99.99% |
| Profile Links Copied (secondary) | 9 of 303 | 30 of 298 | +239% | −8% to +486% | 97.1% |

Flagsmith experiment results (simulated traffic):

![Results summary: 601 users enrolled, unified_heatmap wins with a +79.2% lift and over 99% chance to be best](docs/results-summary.png)

![Analysis: exposures, engagement rate, delta, 95% credible interval and win probability per variant](docs/results-analysis.png)

![Conversions over time for each variant](docs/results-conversions.png)

## Setup

**Prerequisites:** Node 20+, a Flagsmith Cloud account, a Supabase project, and (to deploy) a Vercel account.

1. **Install**

```bash
npm install
cp .env.example .env
```

2. **Supabase** (stores profile names and account lists). Create a project, run `supabase/schema.sql` in the SQL editor, then set `VITE_SUPABASE_URL` (project URL, without `/rest/v1`) and `VITE_SUPABASE_ANON_KEY` (publishable key) in `.env`. The table is locked; the browser can only call the `get_profile` and `save_profile` functions. Without these variables profiles are kept in the browser's localStorage only, so links won't work on other machines.

3. **Flagsmith.** Install the CLI (`npm install -g @flagsmith/cli`), then:

```bash
flagsmith login
flagsmith project create unigit --organisation <org id>
flagsmith environment create Production --project <project id>
flagsmith init --project <project id> --environment <client key>
flagsmith feature create github_profile_layout_exp --value control --enabled
flagsmith feature variant add github_profile_layout_exp --value unified_heatmap --key unified_heatmap --weight 0
```

   Every variation needs a key, or no exposures are recorded. The Managed Warehouse is connected by default on Flagsmith Cloud. Create the two metrics and the experiment either in the dashboard or through `flagsmith api` (`POST api/v1/environments/<key>/experiment-metrics/` and `.../experiments/`), with `Profile Engagement Rate` as the primary metric, 100% of visitors and a 50/50 split, then start it. Put the **client** key in `.env` as `VITE_FLAGSMITH_ENV_KEY`.

4. **Run**

```bash
npm run dev
```

   Open http://localhost:5173. Without `VITE_FLAGSMITH_ENV_KEY` the app shows the merged view and runs no experiment. Local `npm run dev` does not run the backend function, so it falls back to an unofficial public contributions API that can lag GitHub; use `npx vercel dev` to run the real backend locally.

5. **Simulated traffic.** Create a server-side key for the environment and put it in `.env` as `FLAGSMITH_SERVER_KEY` (never expose it in the browser), then:

```bash
npm run simulate
```

   Wait about a minute, refresh the experiment results (`POST .../experiments/<id>/results/refresh/`), and read them in the dashboard.

6. **Deploy to Vercel.** Add `VITE_FLAGSMITH_ENV_KEY`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables, then deploy. These are baked in at build time, so redeploy after changing them. `GITHUB_TOKEN` is optional (fallback only).

7. **Ship the winner.** In Flagsmith, roll the winning arm out to 100% through the same flag. The live app changes on the next visit with no redeploy.

## How it is built

- **Frontend:** React 18, Vite, TypeScript, Tailwind. The heatmap is a custom CSS grid that mirrors GitHub's look.
- **`api/contributions.ts`** (Vercel function): `GET /api/contributions?user=<name>` returns the last year of daily counts by reading the same public calendar github.com serves for a profile, so counts match the profile page, including private contributions the owner chose to show. If GitHub's markup changes it falls back to GitHub's GraphQL API when `GITHUB_TOKEN` is set. Vercel's edge caches each username for an hour.
- **Supabase:** profile names and account lists, through two database functions. Only the browser that created a profile holds its random edit key; visitors get a read-only view.
- **Flagsmith:** the experiment described above.

## Limitations

- No real logins: editing is protected by an edit key stored in the browser. Clearing browser storage loses edit access.
- The contributions source is GitHub's public calendar page, which is unofficial and could change. Dates follow GitHub's logged-out (UTC) calendar.
- Private contributions show only if the account turned on "Include private contributions on my profile".
- The experiment results above are simulated.

## Roadmap

A multi-account Git push CLI: ask which account to push as and push with that account's credentials, avoiding collaborator invites and credential-manager swaps.
