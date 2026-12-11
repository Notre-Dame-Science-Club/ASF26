import '../../styles/portals.css'
import usePassInfo from '../../lib/usePassInfo.js'

/*
  Step 14A: Full Pass and Limited Pass side by side. Every line, the title, the fee and the note come from the admin panel
  (settings.passes), never from this file. Nothing shows until the admin has enabled the Full Pass and written its lines,
  so the public site stays unchanged until the club decides. `compact` is the short version inside the registration form.
*/
export default function PassCompare({ compact = false, heading = 'Full Pass or Limited Pass' }) {
  const { info } = usePassInfo()
  const full = info?.passes?.full
  const limited = info?.passes?.limited
  if (!full?.enabled) return null

  const price = full.fee > 0 ? `${full.fee} BDT` : ''
  const status = full.soldOut ? 'Sold out' : full.salesOpen ? 'On sale' : 'Payment opens soon'

  return (
    <section className={`pcmp${compact ? ' pcmp--compact' : ''}`} aria-label={heading}>
      {!compact && <h2 className="h3 pcmp__h">{heading}</h2>}
      <div className="pcmp__grid">
        <article className="pcmp__col pcmp__col--full">
          <header className="pcmp__head">
            <h3 className="pcmp__title">{full.title}</h3>
            <span className="badge">{full.soldOut ? 'Sold out' : price || 'Paid'}</span>
          </header>
          {full.lines?.length > 0 && <ul className="pcmp__list">{full.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
          {full.note && <p className="muted pcmp__note">{full.note}</p>}
          <p className="pcmp__state muted">{status}</p>
        </article>
        {limited?.enabled !== false && (
          <article className="pcmp__col">
            <header className="pcmp__head">
              <h3 className="pcmp__title">{limited?.title || 'Limited Pass'}</h3>
              <span className="badge">Free</span>
            </header>
            {limited?.lines?.length > 0 && <ul className="pcmp__list">{limited.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
            {limited?.note && <p className="muted pcmp__note">{limited.note}</p>}
          </article>
        )}
      </div>
      {info?.offer?.text && <p className="pcmp__offer">{info.offer.text}</p>}
    </section>
  )
}
