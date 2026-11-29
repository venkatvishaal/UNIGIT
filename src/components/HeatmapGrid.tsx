import { useLayoutEffect, useRef, useState } from 'react'
import type { Account, Day } from '../data/types'
import { track } from './TelemetryDrawer'

// GitHub dark-theme contribution look: outlined empty cells, 4 green levels.
const COLORS = ['transparent', '#0e4429', '#006d32', '#26a641', '#39d353']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const CELL = 12
const GAP = 3

const sum = (d: Day, active?: Set<string> | null) =>
  Object.entries(d.counts).reduce((s, [id, n]) => s + (!active || active.has(id) ? n : 0), 0)

export const total = (days: Day[]) => days.reduce((s, d) => s + sum(d), 0)

// Consecutive active days ending at the most recent day (a quiet "today" does not break it).
export function streak(days: Day[]) {
  let i = days.length - 1
  if (i >= 0 && sum(days[i]) === 0) i--
  let n = 0
  for (; i >= 0 && sum(days[i]) > 0; i--) n++
  return n
}

const ordinal = (n: number) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th')
const longDate = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z')
  return `${LONG_MONTHS[d.getUTCMonth()]} ${ordinal(d.getUTCDate())}`
}

type Tip = { x: number; y: number; title: string; detail: string }

export function HeatmapGrid({ days, accounts, active }: { days: Day[]; accounts: Account[]; active?: Set<string> | null }) {
  const [tip, setTip] = useState<Tip | null>(null)
  const handle = (id: string) => accounts.find((a) => a.id === id)?.handle ?? id
  // Quartiles of the non-zero days, so a few big days don't wash out the small ones.
  const nz = days.map((d) => sum(d, active)).filter((n) => n > 0).sort((a, b) => a - b)
  const q = [0.25, 0.5, 0.75].map((p) => nz[Math.min(nz.length - 1, Math.floor(p * nz.length))] ?? 0)
  const level = (n: number) => (n === 0 ? 0 : n <= q[0] ? 1 : n <= q[1] ? 2 : n <= q[2] ? 3 : 4)
  // Like GitHub: when the grid overflows, start scrolled to the most recent weeks.
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (box.current) box.current.scrollLeft = box.current.scrollWidth }, [days])
  const shown = days.reduce((s, d) => s + sum(d, active), 0)

  // Weeks run Sunday..Saturday; pad the first week so days land on their weekday row.
  const cells: (Day | null)[] = days.length ? [...Array(new Date(days[0].date + 'T00:00:00Z').getUTCDay()).fill(null), ...days] : []
  const weeks: (Day | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))

  // A month label sits above the first week that starts a new month.
  const monthOf = (w: (Day | null)[]) => {
    const first = w.find(Boolean)
    return first ? new Date(first.date + 'T00:00:00Z').getUTCMonth() : -1
  }
  const labels = weeks.map((w, i) => (i === 0 || monthOf(w) !== monthOf(weeks[i - 1]) ? MONTHS[monthOf(w)] : ''))
  // Drop a label that would collide with the one right before it (partial first month).
  labels.forEach((l, i) => { if (l && i > 0 && labels[i - 1]) labels[i] = '' })

  return (
    <div>
      <h3 className="text-lg mb-2">{shown.toLocaleString()} contributions in the last year</h3>
      <div ref={box} className="overflow-x-auto rounded-md border p-4" style={{ background: '#010409', borderColor: '#30363d' }}>
        <div className="w-max">
          <div className="flex text-xs text-neutral-100" style={{ gap: GAP }}>
            <div className="w-9 shrink-0" />
            {weeks.map((_, i) => (
              <div key={i} className="shrink-0 whitespace-nowrap" style={{ width: CELL, height: 18 }}>{labels[i]}</div>
            ))}
          </div>
          <div className="flex" style={{ gap: GAP }}>
            <div className="w-9 shrink-0 text-xs text-neutral-100" style={{ display: 'grid', gridTemplateRows: `repeat(7, ${CELL}px)`, rowGap: GAP }}>
              {['', 'Mon', '', 'Wed', '', 'Fri', ''].map((l, i) => <div key={i} style={{ lineHeight: `${CELL}px` }}>{l}</div>)}
            </div>
            {weeks.map((w, wi) => (
              <div key={wi} className="shrink-0" style={{ display: 'grid', gridTemplateRows: `repeat(7, ${CELL}px)`, rowGap: GAP, width: CELL }}>
                {w.map((d, di) => {
                  if (!d) return <div key={di} />
                  const n = sum(d, active)
                  const parts = Object.entries(d.counts).filter(([, c]) => c > 0).map(([id, c]) => `${c} on @${handle(id)}`)
                  return (
                    <div
                      key={d.date}
                      className="rounded-[2px] box-border"
                      style={{ background: COLORS[level(n)], border: n === 0 ? '1px solid rgba(255,255,255,0.55)' : '1px solid rgba(255,255,255,0.08)' }}
                      onMouseEnter={(e) => {
                        track('profile_engaged', true)
                        const r = e.currentTarget.getBoundingClientRect()
                        setTip({
                          x: r.left + r.width / 2,
                          y: r.top,
                          title: `${n === 0 ? 'No contributions' : `${n} contribution${n === 1 ? '' : 's'}`} on ${longDate(d.date)}.`,
                          detail: parts.join(', '),
                        })
                      }}
                      onMouseLeave={() => setTip(null)}
                    />
                  )
                })}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between mt-3 text-xs text-neutral-100">
            <a className="hover:underline" href="https://docs.github.com/articles/why-are-my-contributions-not-showing-up-on-my-profile" target="_blank" rel="noreferrer">Learn how we count contributions</a>
            <div className="flex items-center gap-1">
              Less
              {COLORS.map((c, i) => (
                <div key={i} className="rounded-[2px] box-border" style={{ width: CELL, height: CELL, background: c, border: i === 0 ? '1px solid rgba(255,255,255,0.55)' : 'none' }} />
              ))}
              More
            </div>
          </div>
        </div>
      </div>
      {tip && (
        <div className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-full mb-2 rounded-md bg-white px-3 py-2 text-xs text-neutral-900 shadow-lg" style={{ left: tip.x, top: tip.y - 6 }}>
          <div className="font-medium whitespace-nowrap">{tip.title}</div>
          {tip.detail && <div className="whitespace-nowrap text-neutral-600">{tip.detail}</div>}
        </div>
      )}
    </div>
  )
}
