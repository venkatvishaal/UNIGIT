// GET /api/contributions?user=<github-username> -> { contributions: [{ date, count }] } for the last year.
// Reads GitHub's official GraphQL API with a server-side token; Vercel's edge caches each username for an hour.
const USER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/

const QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } }
  }
}`

const json = (body: unknown, status = 200, cache?: string) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...(cache && { 'Cache-Control': cache }) },
  })

export async function GET(request: Request) {
  const user = new URL(request.url).searchParams.get('user') ?? ''
  if (!USER.test(user)) return json({ error: 'invalid username' }, 400)
  const token = process.env.GITHUB_TOKEN
  if (!token) return json({ error: 'server is missing GITHUB_TOKEN' }, 500)

  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'unigit' },
    body: JSON.stringify({ query: QUERY, variables: { login: user } }),
  })
  if (!r.ok) return json({ error: 'GitHub request failed' }, 502)
  const body = (await r.json()) as {
    data?: { user: { contributionsCollection: { contributionCalendar: { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] } } } | null }
  }
  const calendar = body.data?.user?.contributionsCollection.contributionCalendar
  if (!calendar) return json({ error: 'user not found' }, 404)

  const contributions = calendar.weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })))
  // Only successes are cached, so a typo or outage is not stuck for an hour.
  return json({ contributions }, 200, 's-maxage=3600, stale-while-revalidate=86400')
}
