import type { Candidate } from '../data/types'
import { HeatmapGrid, streak } from './HeatmapGrid'

// Shows one account's activity (accounts[index]); the rest are plain links.
export function FragmentedProfile({ candidate, index = 0 }: { candidate: Candidate; index?: number }) {
  const main = candidate.accounts[index]
  const others = candidate.accounts.filter((_, i) => i !== index)
  const days = candidate.days.map((d) => ({ ...d, counts: main.id in d.counts ? { [main.id]: d.counts[main.id] } : {} }))
  return (
    <div className="flex gap-6">
      <div className="flex-1 space-y-4">
        <h2 className="text-xl font-semibold">@{main.handle}</h2>
        <p className="text-sm text-neutral-400">{streak(days)}-day current streak</p>
        <HeatmapGrid days={days} accounts={[main]} />
      </div>
      <aside className="w-44 p-3 rounded border border-neutral-800 text-sm h-fit">
        <div className="font-medium mb-2">Other Profiles</div>
        {others.map((a) => (
          <a key={a.id} className="block text-blue-400 hover:underline" href={`https://github.com/${a.handle}`} target="_blank" rel="noreferrer">@{a.handle}</a>
        ))}
      </aside>
    </div>
  )
}
