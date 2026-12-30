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
    case 'join': return cap(c, -0.51, 0.94, { alt: 0.06, net: 0.25, cv: -0.22 })
    // 02: light runs from Dhaka to the world, one arc after the other
    case 'stats': return pose({eu:-.42, ev:-.67,er:1.12,ea:.91,alt:.36,net:.74,am:1,yr:.5,et:28,ta:.24,ca:0})
    // 03: the free half of the screen takes the whole globe, the arcs leave the tower and circle it, 25 years light up
    case 'legacy': {
      const p = pose({ eu:-.46,ev:-.06,er:.58,ea:1,elon:90,elat:24,et:10,net:.85,am:1,aa:1,yr:1,ta:0,ca:0,alt:.54,glow:1.34,shafts:.94 })
      return side === 'right' ? { ...p, eu: -p.eu } : p
    }
    // 04: the countdown. Dhaka sits on the horizon at the left, and the rocket of the logo lifts off for March
    case 'timer': return pose({eu:-.72,ev:-1.17,er:.94,ea:1,elon:90,et:58,alt:.57,net:.32,glow:1.27,shafts:1.1,ca:.68,cv:-.3,rk:1,aa:.72,ta:.25})
    // 05: the orbit picker has its own big ring: the earth steps back
    case 'orbit': return pose({eu:1,ev:-.7,er:.87,ea:.55,alt:.95,net:.15,am:.98,aa:.7,ta:.3,ca:0,glow:.75})
    // 06: the guardian comes close to answer
    case 'faq': return pose({eu:-.68,ev:-.55,er:.52,ea:.87,alt:.78,net:.41,am:1,aa:1,cs:.85,cv:-.1,elon:105,et:9,ta:.24})
    // 07: deep sky, the world with all its lights
    case 'partners': return cap(c,-.31,.94,{alt:.52,net:.87,cs:.82,cv:-.3,shafts:.9,elon:60,glow:1.45})
    default: return cap(c, -0.7, 0.85, { alt: 0.1 })
  }
}

/* any other page: scrolling is the ascent. sp = how far down the page you are, 0..1 */
export function genericPose(sp, c, path) {
  // The right side of the heading opens onto a different meridian on every route.
  const routes = { '/about':0, '/segments':1, '/schedule':2, '/committee':3, '/how-to-join':4, '/faq':5 }
  const theme = routes[path] ?? 6
  const lift = smooth(0, .68, c.pan)
  const orbit = smooth(.2, 1, sp)
  const s = Math.sin(sp * Math.PI * 2)
  return pose({
    eu: .54 + .37 * lift - 1.72 * orbit,
    ev: .29 - lift * .8 - .45 * orbit,
    er: .43 + .45 * lift + .2 * s, ea: .97 - .32 * lift,
    elon: 42 + theme * 32 + sp * 248, elat: 22 + 12 * s, et: 7 + 43 * orbit,
    net: .4 + .6 * sp, alt: .37 + sp * .53, glow: 1.27 - .25 * sp, shafts: .94,
    cv: -.26, cs: .69, ca: lift * .67, aa: .98, am: 1, ta: .53, yr: theme === 0 ? .88 : 0,
    rk: theme === 2 ? lift : 0,
  })
}

/* the small caption beside the tower */
const CHAPTER = { join: 'Pick your door', stats: 'The festival in numbers', legacy: 'years of light', timer: 'Countdown', orbit: 'Choose your orbit', faq: 'Questions', partners: 'Our partners' }
const ORDER = ['join', 'legacy', 'stats', 'timer', 'orbit', 'faq', 'partners']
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
