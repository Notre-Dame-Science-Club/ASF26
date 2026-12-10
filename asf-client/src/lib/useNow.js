import { useEffect, useState } from 'react'

/* Current time in ms, refreshed every `every` ms. */
export default function useNow(every = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(id)
  }, [every])
  return now
}
