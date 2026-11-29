import { useEffect, useState } from 'react'
import flagsmith from '@flagsmith/flagsmith'
import { FlagsmithProvider, useExperiment } from '@flagsmith/flagsmith/react'
import type { Candidate } from './data/types'
import { useRecruiterId, getRecruiterId } from './hooks/useRecruiterId'
import { FragmentedProfile } from './components/FragmentedProfile'
import { UnifiedProfile } from './components/UnifiedProfile'
import { pauseTracking, resetTracked, track } from './track'
import { AccountFetcherModal, fetchCandidate } from './components/AccountFetcherModal'
import { LAST_KEY, NAME_RE, loadProfile, ownsProfile, saveProfile } from './profileStore'

const FLAG = 'github_profile_layout_exp'
const ENV_KEY = import.meta.env.VITE_FLAGSMITH_ENV_KEY as string | undefined

// The profile is the URL path: /<profile-name>. Opening it loads that profile's accounts.
const nameFromUrl = () => {
  const n = (location.pathname.split('/').filter(Boolean)[0] ?? '').toLowerCase()
  return NAME_RE.test(n) ? n : ''
}
const writeUrl = (name: string) => history.replaceState(null, '', name ? `/${name}` : '/')

function Shell({ variant, reset, restore }: { variant: string | null; reset: () => void; restore: (id: string) => void }) {
  const [profile, setProfile] = useState(() => nameFromUrl() || localStorage.getItem(LAST_KEY) || '')
  const [accounts, setAccounts] = useState<string[]>([])
  const [candidate, setCandidate] = useState<Candidate | null>(null)
  const [loading, setLoading] = useState(!!profile)
  const [fetching, setFetching] = useState(!profile)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const canEdit = !profile || ownsProfile(profile)
  // "Simulate new visitor" switches the owner into visitor mode (real assignment, counted) until reload.
  const [simulating, setSimulating] = useState(false)
  const [originalId] = useState(getRecruiterId) // the id to return to after simulating
  const isOwner = !!profile && canEdit && !simulating
  useEffect(() => pauseTracking(isOwner), [isOwner])

  // Load the profile named in the URL (or the last one used on this browser).
  useEffect(() => {
    if (!profile) return
    writeUrl(profile)
    loadProfile(profile)
      .then(async (list) => {
        if (!list) return setError(`No profile named "${profile}" yet.`)
        setAccounts(list)
        setCandidate(await fetchCandidate(list))
      })
      .catch((e) => setError(String(e.message ?? e)))
      .finally(() => setLoading(false))
  }, [])

  // Leave this profile and return to the create screen. The edit key stays, so opening the profile link again allows editing.
  const logout = () => { localStorage.removeItem(LAST_KEY); location.assign('/') }

  const remove = async (acct: string) => {
    const left = accounts.filter((a) => a !== acct)
    try {
      await saveProfile(profile, left)
      setAccounts(left)
      setCandidate({ accounts: candidate!.accounts.filter((a) => a.id !== acct), days: candidate!.days.map((d) => { const { [acct]: _, ...counts } = d.counts; return { ...d, counts } }) })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save')
    }
  }

  const btn = 'rounded-md px-3 py-1.5 font-medium whitespace-nowrap'
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-[#30363d] bg-[#010409]/90 backdrop-blur">
        <div className="max-w-5xl mx-auto px-6 min-h-14 py-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="flex items-center gap-2 font-semibold text-lg"><span className="w-3 h-3 rounded-[3px] bg-[#39d353]" />UniGit</span>
          <div className="ml-auto flex flex-wrap items-center gap-3 text-sm">
            {ENV_KEY && simulating && (
              <button className={`${btn} border border-[#238636] text-[#7ee787] hover:bg-[#238636]/15`} onClick={() => { setSimulating(false); resetTracked(); restore(originalId) }}>
                {canEdit ? '← Back to my profile' : '← Back to my layout'}
              </button>
            )}
            {ENV_KEY && (
              <button className={`${btn} border border-[#30363d] text-[#e6edf3] hover:bg-[#161b22]`} title="Get a new anonymous ID and be assigned a layout again" onClick={() => { setSimulating(true); resetTracked(); reset() }}>
                ↻ Simulate new visitor
              </button>
            )}
            {candidate && (
              <button className={`${btn} border border-[#30363d] text-[#e6edf3] hover:bg-[#161b22]`} onClick={() => { track('link_copied'); navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>
                {copied ? 'Link copied ✓' : 'Copy profile link'}
              </button>
            )}
            {canEdit && <button className={`${btn} bg-[#238636] hover:bg-[#2ea043] text-white`} onClick={() => setFetching(true)}>+ Add account</button>}
            {candidate && canEdit && <button className={`${btn} border border-[#30363d] text-[#e6edf3] hover:bg-[#161b22]`} onClick={logout}>Log out</button>}
          </div>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-10">
        {error && <p className="mb-4 rounded-md border border-red-900 bg-red-950/40 px-3 py-2 text-sm text-red-300">{error}</p>}
        {loading ? (
          <p className="text-[#8b949e]">Loading…</p>
        ) : !candidate ? (
          <div className="text-center py-24">
            <h1 className="text-2xl font-semibold">All your GitHub work, in one place</h1>
            <p className="mt-2 text-[#8b949e]">Choose a profile name and add your GitHub profile links to merge every account into one contribution graph.</p>
            <button className={`mt-6 ${btn} bg-[#238636] hover:bg-[#2ea043] text-white`} onClick={() => { setError(''); setFetching(true) }}>Create your profile</button>
          </div>
        ) : isOwner || variant === null || variant === 'unified_heatmap' ? (
          <UnifiedProfile key={accounts.join()} name={profile} candidate={candidate} onRemove={canEdit && accounts.length > 1 ? remove : undefined} />
        ) : (
          <FragmentedProfile candidate={candidate} />
        )}
      </main>
      {fetching && (
        <AccountFetcherModal
          profile={candidate ? profile : ''}
          existing={accounts}
          onSaved={(c, list, name) => { setProfile(name); setAccounts(list); setCandidate(c); setError(''); writeUrl(name); setFetching(false) }}
          onClose={() => setFetching(false)}
        />
      )}
    </>
  )
}

// useExperiment logs the exposure and returns the flag in one step.
function WithFlag({ reset, restore }: { reset: () => void; restore: (id: string) => void }) {
  const flag = useExperiment(FLAG)
  return <Shell variant={flag?.value != null ? String(flag.value) : null} reset={reset} restore={restore} />
}

export default function App() {
  const { reset, restore } = useRecruiterId()
  if (!ENV_KEY) return <Shell variant={null} reset={reset} restore={restore} />
  return (
    <FlagsmithProvider flagsmith={flagsmith} options={{ environmentID: ENV_KEY, identity: getRecruiterId(), enableEvents: true }}>
      <WithFlag reset={reset} restore={restore} />
    </FlagsmithProvider>
  )
}
