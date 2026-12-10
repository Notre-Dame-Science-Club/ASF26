import '../../styles/portals.css'
import { STATE_TAG } from '../../lib/portals.js'

/* Small Soon / Open / Closed tag. Nothing is drawn while the state is unknown. The word is always there, colour is only a hint. */
export default function StatusTag({ state }) {
  const text = STATE_TAG[state]
  if (!text) return null
  return <span className={`ptag ptag--${state}`}>{text}</span>
}
