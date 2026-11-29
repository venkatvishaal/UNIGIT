import { useState } from 'react'
import flagsmith from '@flagsmith/flagsmith'

const KEY = 'recruiter_anon_id'

export function getRecruiterId(): string {
  let id = localStorage.getItem(KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(KEY, id)
  }
  return id
}

export function useRecruiterId() {
  const [, setId] = useState(getRecruiterId)
  // Switch to a given anonymous id (or a new one) and re-identify with Flagsmith.
  const switchTo = async (next: string) => {
    localStorage.setItem(KEY, next)
    setId(next)
    await flagsmith.identify(next)
  }
  return { reset: () => switchTo(crypto.randomUUID()), restore: switchTo }
}
