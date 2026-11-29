import { useState } from 'react'
import type { Candidate } from '../data/types'
import { HeatmapGrid, streak } from './HeatmapGrid'
import { track } from './TelemetryDrawer'

// Variant: all accounts merged; pills filter the grid to chosen accounts.
export function UnifiedProfile({ name, candidate, onRemove }: { name: string; candidate: Candidate; onRemove?: (id: string) => void }) {
  const [active, setActive] = useState<Set<string>>(new Set(candidate.accounts.map((a) => a.id)))
  const toggle = (id: string) => {
    const next = new Set(active)
    next.has(id) ? next.delete(id) : next.add(id)
    setActive(next.size ? next : new Set(candidate.accounts.map((a) => a.id)))
  }
  const n = candidate.accounts.length
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{name}</h1>
        <p className="mt-1 text-sm text-[#8b949e]">Unified profile · {n} account{n === 1 ? '' : 's'} connected · {streak(candidate.days)}-day streak</p>
      </div>
      <div className="flex gap-2 flex-wrap">
        {candidate.accounts.map((a) => (
          <span key={a.id} className={`text-sm rounded-full border flex items-center transition-colors ${active.has(a.id) ? 'border-[#238636] bg-[#238636]/15 text-[#7ee787]' : 'border-[#30363d] text-[#8b949e]'}`}>
            <button className="pl-3 pr-1.5 py-1" onClick={() => { track('profile_engaged', true); toggle(a.id) }}>@{a.handle}</button>
            {onRemove ? (
              <button className="pr-2.5 py-1 opacity-60 hover:opacity-100 hover:text-red-400" title={`Remove @${a.handle}`} aria-label={`Remove @${a.handle}`} onClick={() => onRemove(a.id)}>×</button>
            ) : <span className="pr-3" />}
          </span>
        ))}
      </div>
      <HeatmapGrid days={candidate.days} accounts={candidate.accounts} active={active} />
    </div>
  )
}
