import { useState } from 'react'
import type { Candidate, Day } from '../data/types'
import { NAME_RE, saveProfile } from '../profileStore'

// shortcut: unofficial third-party public contributions API (cached, may lag GitHub); swap for a GraphQL backend if it rate-limits.
const API = 'https://github-contributions-api.jogruber.de/v4/'

export const parseNames = (text: string) => [...new Set(text.split(/[\s,]+/).filter(Boolean))]

const LINK = /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/?$/

// Accepts only profile links like https://github.com/username; returns usernames plus rejected tokens.
export function parseLinks(text: string) {
  const tokens = text.split(/[\s,]+/).filter(Boolean)
  const names = [...new Set(tokens.map((t) => LINK.exec(t)?.[1]).filter((n): n is string => !!n))]
  return { names, bad: tokens.filter((t) => !LINK.test(t)) }
}

// Prefer our own cached API (/api/contributions). shortcut: without it (local `npm run dev` has no functions)
// fall back to an unofficial public API that caches and may lag GitHub; use `vercel dev` to run the real one locally.
async function calendar(u: string): Promise<{ date: string; count: number }[]> {
  const r = await fetch('/api/contributions?user=' + encodeURIComponent(u)).catch(() => null)
  if (r?.headers.get('content-type')?.includes('json')) {
    const body = await r.json()
    if (!r.ok) throw new Error(`@${u}: ${body.error ?? 'could not load'}`)
    return body.contributions
  }
  const t = await fetch(API + encodeURIComponent(u) + '?y=last')
  if (!t.ok) throw new Error(`@${u}: not found or rate limited`)
  return (await t.json()).contributions
}

export async function fetchCandidate(names: string[]): Promise<Candidate> {
  const results = await Promise.all(names.map(async (u) => [u, await calendar(u)] as const))
  const byDate = new Map<string, Day>()
  for (const [u, contributions] of results) {
    for (const c of contributions) {
      const d = byDate.get(c.date) ?? { date: c.date, counts: {} }
      if (c.count > 0) d.counts[u] = c.count
      byDate.set(c.date, d)
    }
  }
  return {
    days: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
    accounts: names.map((u) => ({ id: u, handle: u, label: u })),
  }
}

export function AccountFetcherModal({ profile, existing, onSaved, onClose }: { profile: string; existing: string[]; onSaved: (c: Candidate, names: string[], name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(profile)
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const input = 'w-full bg-[#0d1117] border border-[#30363d] focus:border-[#58a6ff] outline-none p-2 rounded-md text-sm'

  async function go() {
    const slug = name.trim().toLowerCase()
    if (!NAME_RE.test(slug)) return setErr('Profile name: 1–39 letters, numbers or hyphens.')
    const { names, bad } = parseLinks(text)
    if (bad.length) return setErr(`Not a profile link: ${bad[0]} (use https://github.com/username)`)
    if (!names.length) return setErr('Paste a profile link.')
    const added = names.filter((n) => !existing.includes(n))
    if (!added.length) return setErr('Already added.')
    const all = [...existing, ...added]
    setBusy(true)
    setErr('')
    try {
      const candidate = await fetchCandidate(all)
      await saveProfile(slug, all)
      onSaved(candidate, all, slug)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Something went wrong')
    }
    setBusy(false)
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center" onClick={onClose}>
      <div className="bg-[#161b22] border border-[#30363d] p-6 rounded-lg w-[28rem] max-w-[92vw] space-y-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-semibold">{profile ? 'Add a GitHub account' : 'Create your unified profile'}</h3>
        {!profile && (
          <label className="block text-sm space-y-1">
            <span className="text-[#8b949e]">Choose your profile name (your link will be /name)</span>
            <input autoFocus className={input} placeholder="your-name" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        {existing.length > 0 && <p className="text-xs text-[#8b949e]">Added: {existing.map((n) => '@' + n).join(', ')}</p>}
        <input autoFocus={!!profile} className={input} placeholder="https://github.com/username" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
        {err && <p className="text-red-300 text-sm">{err}</p>}
        <div className="flex gap-3">
          <button disabled={busy} className="px-3 py-1.5 rounded-md bg-[#238636] hover:bg-[#2ea043] text-white text-sm font-medium disabled:opacity-50" onClick={go}>{busy ? 'Saving…' : profile ? 'Add' : 'Create'}</button>
          <button className="text-sm text-[#8b949e] hover:text-white px-2" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  )
}
