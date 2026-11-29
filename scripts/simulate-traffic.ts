import { Flagsmith } from '@flagsmith/nodejs'

const FLAG = 'profile_view_exp'
const N = 600

// Hardcoded engagement model per arm: it exercises the pipeline, it is not real visitor data.
const RATES: Record<string, { engaged: number; copied: number }> = {
  account_1: { engaged: 0.25, copied: 0.04 },
  account_2: { engaged: 0.28, copied: 0.05 },
  account_3: { engaged: 0.3, copied: 0.05 },
  account_4: { engaged: 0.22, copied: 0.04 },
  unified_heatmap: { engaged: 0.45, copied: 0.09 },
}

async function main() {
  const key = process.env.FLAGSMITH_SERVER_KEY
  if (!key) throw new Error('Set FLAGSMITH_SERVER_KEY')
  const flagsmith = new Flagsmith({ environmentKey: key, enableEvents: true })
  const seen: Record<string, number> = {}
  try {
    for (let i = 1; i <= N; i++) {
      const id = `sim_visitor_${String(i).padStart(3, '0')}`
      const flag = await flagsmith.getExperimentFlag(FLAG, id) // records the exposure
      const variant = String(flag.value)
      seen[variant] = (seen[variant] ?? 0) + 1
      const r = RATES[variant] ?? RATES.account_1
      const engaged = Math.random() < r.engaged
      if (engaged) flagsmith.trackEvent('profile_engaged', { identifier: id })
      // Copying the link only happens after engaging, like in the app.
      if (engaged && Math.random() < r.copied / r.engaged) flagsmith.trackEvent('link_copied', { identifier: id })
    }
  } finally {
    await flagsmith.close() // flush batched events before exit
  }
  console.log('exposures by variant:', seen)
}

main().catch((e) => { console.error(e); process.exit(1) })
