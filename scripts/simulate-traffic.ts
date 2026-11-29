import { Flagsmith } from '@flagsmith/nodejs'

const FLAG = 'github_profile_layout_exp'
const N = 600

// Hardcoded engagement model: it exercises the pipeline, it is not real visitor data.
const CONTROL = { engaged: 0.25, copied: 0.04 }
const VARIATION = { engaged: 0.45, copied: 0.09 }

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
      // Any value other than the variation's is the control (its value is whatever the flag's own value is).
      const r = variant === 'unified_heatmap' ? VARIATION : CONTROL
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
