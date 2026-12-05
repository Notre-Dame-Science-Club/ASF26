import { useEffect } from 'react'
import { FEST_TITLE } from '../data/site.js'

export default function PageHead({ kicker, title, lede }) {
  useEffect(() => { document.title = `${title} | ${FEST_TITLE}` }, [title])
  return (
    <header className="phead wrap">
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      {lede && <p className="lede">{lede}</p>}
    </header>
  )
}
