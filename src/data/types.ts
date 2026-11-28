export type Account = { id: string; handle: string; label: string }
export type Day = { date: string; counts: Record<string, number> }
export type Candidate = { accounts: Account[]; days: Day[] }
