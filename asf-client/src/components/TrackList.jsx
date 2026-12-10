import { Cta, catByKey } from './EventInfo.jsx'
import useRegister from '../lib/useRegister.js'

const WEB = { reg: 'web' }

function TrackRow({ track: t, live, loaded }) {
  const register = useRegister(live)
  return (
    <li className="trk">
      <div className="trk__main">
        <b className="trk__name">{t.name}</b>
        <p className="trk__cats">{t.cats.map((k) => `${catByKey[k].label} (${catByKey[k].range})`).join(' and ')}</p>
        <p className="muted trk__note">{t.note}</p>
      </div>
      <div className="trk__cta"><Cta e={WEB} live={live} loaded={loaded} onRegister={register} /></div>
    </li>
  )
}

/* The tracks of an event, each with its own categories and its own Register button. liveTracks: { trackName: subSegment }. */
export default function TrackList({ event: e, liveTracks = {}, loaded }) {
  return (
    <div className="tracklist">
      <p className="muted trk__intro">Each track is registered separately. If your class fits more than one track, you can join all of them.</p>
      <ul className="trk__list">
        {e.tracks.map((t) => <TrackRow key={t.name} track={t} live={liveTracks[t.name]} loaded={loaded} />)}
      </ul>
    </div>
  )
}
