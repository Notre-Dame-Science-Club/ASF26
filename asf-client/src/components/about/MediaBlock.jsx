import { toEmbed } from '../../lib/videoEmbed.js'
import useAbout from '../../lib/useAbout.js'
import { ABOUT_MEDIA } from '../../data/about.js'

/* Promo video and official poster. Each shows only once it is set in data/about.js. */
export default function MediaBlock() {
  const { promoVideo, poster } = useAbout() || ABOUT_MEDIA
  if (!promoVideo && !poster) return null
  const embed = toEmbed(promoVideo)
  return (
    <section className="wrap about__media" aria-label="Promo video and poster">
      {promoVideo && (
        <figure className="about__video">
          {embed
            ? <iframe src={embed} title="Festival promo video" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
            : <a className="btn" href={promoVideo} target="_blank" rel="noopener noreferrer">Watch the promo video</a>}
          <figcaption className="kicker">Promo video</figcaption>
        </figure>
      )}
      {poster && (
        <figure className="about__poster">
          <a href={poster} target="_blank" rel="noopener noreferrer"><img src={poster} alt="Official poster of the festival" loading="lazy" /></a>
          <figcaption className="kicker">Official poster</figcaption>
        </figure>
      )}
    </section>
  )
}
