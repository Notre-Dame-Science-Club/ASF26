import { useEffect } from 'react'

export default function PageHead({ kicker, title, lede }) {
  useEffect(() => { document.title = `${title} | Notre Dame Science Festival` }, [title])
  return (
    <header className="phead wrap">
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      {lede && <p className="lede">{lede}</p>}
    </header>
  )
}
