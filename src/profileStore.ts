// Profile name -> list of GitHub usernames.
// With Supabase env vars set it uses the RPC functions in supabase/schema.sql; without them it falls back
// to this browser's localStorage (works locally, but links will not open on other machines).
const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY_ = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const remote = !!(URL_ && KEY_)
export const NAME_RE = /^[a-z0-9][a-z0-9-]{0,38}$/
export const LAST_KEY = 'unigit_profile'
const editKey = (n: string) => 'unigit_key_' + n
const localKey = (n: string) => 'unigit_local_' + n

// Only the browser that created a profile holds its edit key, so only it may change the profile.
export const ownsProfile = (n: string) => !!localStorage.getItem(editKey(n))

// Lets a browser take over editing by opening /<name>?key=<edit key> (e.g. after resetting the key in Supabase).
// shortcut: the key travels in the URL and is stripped on arrival; upgrade to real sign-in for anything sensitive.
export function claimEditKey(n: string) {
  const key = new URLSearchParams(location.search).get('key')
  if (key) localStorage.setItem(editKey(n), key)
}

async function rpc<T>(fn: string, body: object): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    // New-style publishable keys (sb_publishable_...) go in apikey only; legacy anon keys are JWTs and also go in Authorization.
    headers: { apikey: KEY_!, ...(KEY_!.startsWith('eyJ') && { Authorization: `Bearer ${KEY_}` }), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error('Profile service error')
  return r.json()
}

export async function loadProfile(name: string): Promise<string[] | null> {
  if (!remote) {
    const v = localStorage.getItem(localKey(name))
    return v ? JSON.parse(v) : null
  }
  return rpc<string[] | null>('get_profile', { p_name: name })
}

export async function saveProfile(name: string, accounts: string[]) {
  const key = localStorage.getItem(editKey(name)) ?? crypto.randomUUID()
  if (remote) {
    const res = await rpc<string>('save_profile', { p_name: name, p_accounts: accounts, p_key: key })
    if (res === 'forbidden') throw new Error('Not allowed: that name is taken, or this browser has the wrong edit key')
  } else {
    localStorage.setItem(localKey(name), JSON.stringify(accounts))
  }
  localStorage.setItem(editKey(name), key)
  localStorage.setItem(LAST_KEY, name)
}
