/*
  The story, as data. Every chapter of the home page (and every other page, by scroll) is one POSE of the whole stage.
  scene3d.js glides from pose to pose, so the characters travel with the text instead of sitting on top of it.

  The tale in one breath:
    A cyborg guards the festival. The tower stands on the left, the three red arcs (the banner's dragon) coil round it,
    and the earth rises from the bottom edge with Dhaka glowing on it.
    You scroll, and the page climbs: the earth sends light out to the world (stats), the arcs leave the tower and circle the
    globe while 25 years light up one by one (legacy), the sky darkens and the stars come out (orbit, questions, partners).
  Other pages tell the same story in miniature: scrolling the page is the ascent, and the tower's cabin shows how far you are.

  Pose fields (screen fractions: u -1..1 left to right, v -1..1 bottom to top, radius as a fraction of half the screen height)
    eu ev er ea   earth: centre, radius, brightness
    elon elat et  the place that faces us (degrees) and how far above the middle of the globe it sits (degrees)
    net           how many of the world arcs are lit (0..1)
    am aa         the three arcs: 0 = beside the tower, 1 = round the earth; brightness
    yr            the ring of year ticks
    ta            the tower
    rk            the rocket launching from Dhaka to March (0 = not there)
    cv cs ca cy   cyborg: height of its centre, size (fraction of screen height), appearance (0 hidden), extra turn
    alt           altitude 0..1: darkens the sky and brings out the stars
    glow shafts   red glow of the earth, light shafts
*/
export const POSE = {
  eu: 0, ev: -1.6, er: 1.0, ea: 1, elon: 90, elat: 24, et: 66,
  net: 0.3, am: 0, aa: 0.85, yr: 0, ta: 1, rk: 0,
  cv: -0.3, cs: 0.72, ca: 1, cy: 0,
  alt: 0, glow: 1, shafts: 1,
}
const pose = (o) => ({ ...POSE, ...o })
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/* c = { capR } : the radius (in half screen heights) of an earth wide enough to fill the bottom of the screen like the banner's */
const cap = (c, top, ea, extra) => pose({ eu: 0, ev: top - c.capR, er: c.capR, ea, ...extra })

export function chapterPose(name, side, c) {
  switch (name) {
    // the banner itself is on screen here; this is the pose the stage glides out of when the hero scrolls away
    case 'hero': return cap(c, -0.74, 0.9, { ca: 0, ta: 0.5, aa: 0.4, net: 0 })
    // 01: the earth rises, the cyborg stands guard, the tower lights up
    case 'join': return cap(c, -0.66, 0.85, { alt: 0.06, net: 0.25, cv: -0.22 })
    // 02: light runs from Dhaka to the world, one arc after the other
    case 'stats': return cap(c, -0.62, 0.85, { alt: 0.16, net: 1, cv: -0.12, elon: 84, et: 62, glow: 1.15 })
    // 03: the free half of the screen takes the whole globe, the arcs leave the tower and circle it, 25 years light up
    case 'legacy': {
      const p = pose({ eu: -0.5, ev: 0.0, er: 0.52, ea: 1, elon: 90, elat: 24, et: 14, net: 0.7, am: 1, aa: 1, yr: 1, ta: 0, cv: -0.34, cy: -0.25, alt: 0.42, glow: 0.8, shafts: 0.7 })
      return side === 'right' ? { ...p, eu: -p.eu } : p
    }
    // 04: the countdown. Dhaka sits on the horizon at the left, and the rocket of the logo lifts off for March
    case 'timer': return cap(c, -0.7, 1, { eu: -0.6, elon: 90, et: 80, alt: 0.5, net: 0.2, glow: 1.0, shafts: 1.1, cv: -0.3, rk: 1, aa: 0.5 })
    // 05: the orbit picker has its own big ring: the earth steps back
    case 'orbit': return cap(c, -0.9, 0.45, { alt: 0.72, net: 0.1, aa: 0.5, cs: 0.7, cv: -0.3 })
    // 06: the guardian comes close to answer
    case 'faq': return cap(c, -0.8, 0.7, { alt: 0.86, net: 0.2, cs: 0.85, cv: -0.1, elon: 100 })
    // 07: deep sky, the world with all its lights
    case 'partners': return cap(c, -0.85, 0.6, { alt: 1, net: 1, cs: 0.8, cv: -0.3, shafts: 0.6, elon: 60 })
    default: return cap(c, -0.7, 0.85, { alt: 0.1 })
  }
}

/* any other page: scrolling is the ascent. sp = how far down the page you are, 0..1 */
export function genericPose(sp, c) {
  return cap(c, -0.82 - 0.08 * Math.sin(sp * 5.5), 0.8, {
    elon: 70 + sp * 150, elat: 22 + 8 * Math.sin(sp * 5), et: 64,
    net: 0.25 + 0.75 * smooth(0.25, 0.75, sp), alt: sp, glow: 1.15 - 0.45 * sp, shafts: 1 - 0.3 * sp,
    cv: -0.16 - 0.2 * sp, cs: 0.72 - 0.08 * sp, aa: 0.85,
  })
}

/* the small caption beside the tower */
const CHAPTER = { join: 'Pick your door', stats: 'The festival in numbers', legacy: 'years of light', timer: 'Countdown', orbit: 'Choose your orbit', faq: 'Questions', partners: 'Our partners' }
const ORDER = ['join', 'stats', 'legacy', 'timer', 'orbit', 'faq', 'partners']
const PAGE = { '/about': 'About the festival', '/segments': 'Segments', '/schedule': 'Schedule', '/committee': 'Committee', '/how-to-join': 'How to join', '/faq': 'Questions', '/login': 'Sign in', '/signup': 'Sign up', '/dashboard': 'Dashboard' }

export function caption(path, chapterName, years, sp) {
  if (path === '/' || !path) {
    const i = ORDER.indexOf(chapterName)
    if (i < 0) return 'ASF 26'
    const label = chapterName === 'legacy' ? `${years} ${CHAPTER.legacy}` : CHAPTER[chapterName]
    return `0${i + 1} / 0${ORDER.length}  ${label}`
  }
  const key = Object.keys(PAGE).find((k) => path === k || path.startsWith(k + '/'))
  const name = key ? PAGE[key] : path.startsWith('/events/') ? 'Event' : 'ASF 26'
  return `${name}  ${String(Math.round(sp * 100)).padStart(2, '0')}%`
}
