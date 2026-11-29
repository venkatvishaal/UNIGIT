// GET /api/contributions?user=<github-username> -> { contributions: [{ date, count }] } for the last year.
// Primary source: the public calendar fragment github.com serves for a profile, so counts match the profile page
// exactly (including private contributions the owner chose to show). Fallback: GitHub's GraphQL API with GITHUB_TOKEN.
// Vercel's edge caches each username for an hour.
const USER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/

type Day = { date: string; count: number }
type Result = Day[] | null | 'missing' // null = could not load

const json = (body: unknown, status = 200, cache?: string) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...(cache && { 'Cache-Control': cache }) },
  })

// shortcut: parses github.com's markup with regexes; if GitHub changes it this returns null and the GraphQL fallback runs.
async function fromHtml(user: string): Promise<Result> {
  const r = await fetch(`https://github.com/users/${user}/contributions`, { headers: { 'User-Agent': 'unigit' } }).catch(() => null)
  if (!r) return null
  if (r.status === 404) return 'missing'
  if (!r.ok) return null
  const html = await r.text()
  const counts = new Map<string, number>()
  for (const m of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>\s*([^<]*?)\s*<\/tool-tip>/g)) counts.set(m[1], parseInt(m[2]) || 0)
  const days = [...html.matchAll(/<td\b[^>]*>/g)].flatMap((m) => {
    const date = /data-date="([^"]+)"/.exec(m[0])?.[1]
    const id = /\bid="([^"]+)"/.exec(m[0])?.[1]
    return date && id ? [{ date, count: counts.get(id) ?? 0 }] : []
  })
  return days.length ? days.sort((a, b) => a.date.localeCompare(b.date)) : null
}

const QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } }
  }
}`

async function fromGraphQL(user: string, token: string): Promise<Result> {
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'unigit' },
    body: JSON.stringify({ query: QUERY, variables: { login: user } }),
  }).catch(() => null)
  if (!r?.ok) return null
  const body = (await r.json()) as {
    data?: { user: { contributionsCollection: { contributionCalendar: { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] } } } | null }
  }
  const calendar = body.data?.user?.contributionsCollection.contributionCalendar
  if (!calendar) return 'missing'
  return calendar.weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })))
}

export async function GET(request: Request) {
  const user = new URL(request.url).searchParams.get('user') ?? ''
  if (!USER.test(user)) return json({ error: 'invalid username' }, 400)

  let days = await fromHtml(user)
  if (days === null && process.env.GITHUB_TOKEN) days = await fromGraphQL(user, process.env.GITHUB_TOKEN)
  if (days === 'missing') return json({ error: 'user not found' }, 404)
  if (!days) return json({ error: 'could not load contributions' }, 502)
  // Only successes are cached, so a typo or outage is not stuck for an hour.
  return json({ contributions: days }, 200, 's-maxage=3600, stale-while-revalidate=86400')
}
