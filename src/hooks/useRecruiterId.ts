const KEY = 'recruiter_anon_id'

// Stable anonymous visitor id; Flagsmith uses it to keep each visitor in the same variant.
export function getRecruiterId(): string {
  let id = localStorage.getItem(KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(KEY, id)
  }
  return id
}
