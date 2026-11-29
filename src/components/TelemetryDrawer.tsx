import { useEffect, useState } from 'react'
import flagsmith from '@flagsmith/flagsmith'

type Entry = { t: string; text: string }
let entries: Entry[] = []
const subs = new Set<() => void>()

export function logEvent(text: string) {
  entries = [{ t: new Date().toLocaleTimeString(), text }, ...entries].slice(0, 50)
  subs.forEach((f) => f())
}

const sent = new Set<string>()
export const resetTracked = () => sent.clear()

// Single path for experiment events so the on-screen log matches what is sent.
// once=true sends the event at most once per visit (reset by "Simulate new visitor").
export function track(event: string, once = false) {
  if (once) {
    if (sent.has(event)) return
    sent.add(event)
  }
  try {
    flagsmith.trackEvent(event)
  } catch { /* SDK not initialised (no env key): still log locally */ }
  logEvent(`trackEvent ${event}`)
}

export function TelemetryDrawer({ id, variant }: { id: string; variant: string | null }) {
  const [open, setOpen] = useState(true)
  const [, force] = useState(0)
  useEffect(() => {
    const f = () => force((n) => n + 1)
    subs.add(f)
    return () => void subs.delete(f)
  }, [])
  return (
    <div className="fixed bottom-3 right-3 w-80 bg-black border border-neutral-700 rounded text-xs font-mono">
      <button className="w-full text-left px-3 py-2 text-neutral-300" onClick={() => setOpen(!open)}>
        Telemetry {open ? '▾' : '▴'}
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-1">
          <div className="break-all">id: {id}</div>
          <div>flag: github_profile_layout_exp</div>
          <div>variant: {variant ?? 'none (default → unified)'}</div>
          <div className="max-h-40 overflow-y-auto border-t border-neutral-800 pt-1 text-neutral-400">
            {entries.map((e, i) => <div key={i}>{e.t} {e.text}</div>)}
          </div>
        </div>
      )}
    </div>
  )
}
