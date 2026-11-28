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
  const [id, setId] = useState(getRecruiterId)
  const reset = async () => {
    const next = crypto.randomUUID()
    localStorage.setItem(KEY, next)
    setId(next)
    await flagsmith.identify(next)
  }
  return { id, reset }
}
