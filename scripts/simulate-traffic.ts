import { Flagsmith } from '@flagsmith/nodejs'

const FLAG = 'github_profile_layout_exp'
const N = 600

// Hardcoded engagement model: this exercises the pipeline, it is not real visitor data.
const RATES: Record<string, { repos: number }> = {
  fragmented_profile: { repos: 1.1 },
  unified_heatmap: { repos: 2.8 },
}

// Integer repo-explore count whose mean is `avg` (floor + Bernoulli on the remainder).
const repoCount = (avg: number) => Math.floor(avg) + (Math.random() < avg % 1 ? 1 : 0)

async function main() {
  const key = process.env.FLAGSMITH_SERVER_KEY
  if (!key) throw new Error('Set FLAGSMITH_SERVER_KEY')
  const flagsmith = new Flagsmith({ environmentKey: key, enableEvents: true })
  const seen: Record<string, number> = {}
  try {
    for (let i = 1; i <= N; i++) {
      const id = `sim_recruiter_${String(i).padStart(3, '0')}`
      const flag = await flagsmith.getExperimentFlag(FLAG, id) // records the exposure
      const variant = String(flag.value)
      seen[variant] = (seen[variant] ?? 0) + 1
      const r = RATES[variant]
      if (!r) continue
      for (let k = repoCount(r.repos); k > 0; k--) flagsmith.trackEvent('repo_explored', { identifier: id })
    }
  } finally {
    await flagsmith.close() // flush batched events before exit
  }
  console.log('exposures by variant:', seen)
}

main().catch((e) => { console.error(e); process.exit(1) })
