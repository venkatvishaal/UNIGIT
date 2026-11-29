import flagsmith from '@flagsmith/flagsmith'

const sent = new Set<string>()
let paused = false
// The profile's owner always sees the merged view, so their activity must not count toward the experiment.
export const pauseTracking = (v: boolean) => { paused = v }
export const resetTracked = () => sent.clear()

// Sends a Flagsmith experiment event. once=true sends it at most once per visit (reset by "Simulate new visitor").
export function track(event: string, once = false) {
  if (paused) return
  if (once) {
    if (sent.has(event)) return
    sent.add(event)
  }
  try {
    flagsmith.trackEvent(event)
  } catch { /* SDK not initialised (no env key): nothing to send */ }
}
