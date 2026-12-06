import { FEST_SINCE, LEGACY_YEARS } from './fest.js'

/*
  Content of the About page, in the order it appears. Text may use **bold** (see components/about/Rich.jsx).
*/

/* Add these when they are ready. A block shows on the About page only when it has a value.
   promoVideo: a YouTube or Facebook video link (it plays on the page), or any other link (it opens in a new tab)
   poster:     path of the image, for example '/img/fest-poster.jpg' (put the file in public/img/) */
export const ABOUT_MEDIA = {
  promoVideo: '',
  poster: '',
}

export const ABOUT_INTRO = [
  'The **Notre Dame Annual Science Festival 2026 & 36th GKC** is the flagship event of the **Notre Dame Science Club**, the pioneer of the science club movement in Bangladesh. Running since **' + FEST_SINCE + '**, it is the largest and most widely acclaimed college-level festival in the country, and the pioneer of science festivals in Bangladesh.',
  'This year the festival brings together **exceptional young scientific minds** from schools and colleges across the country. For three days at **Notre Dame College, Dhaka**, participants take on competitions, exhibitions and interactive sessions that reward **analytical thinking, problem-solving and practical understanding**.',
  'More than a competition, the festival is a place where **ideas take shape**, curiosity finds direction and a love for science gets room to grow. Every year it pushes students to explore science in fresh, unconventional ways and brings creative thinkers and **future innovators** together, so that ideas collide and discoveries begin.',
  'Come and learn, create and leave your own mark on a long line of curious, imaginative minds.',
]

export const LEGACY = {
  stats: [
    { value: String(FEST_SINCE), label: 'First Annual Science Festival' },
    { value: `${LEGACY_YEARS} years`, label: 'Of festival legacy' },
    { value: '1955', label: 'Notre Dame Science Club founded' },
  ],
  paragraphs: [
    `The first **Annual Science Festival** was held in **${FEST_SINCE}** by the Notre Dame Science Club. In the **${LEGACY_YEARS} years** since, it has grown from a college event into the largest college-level festival in Bangladesh, welcoming students from schools and colleges across the country.`,
    'The festival comes from the club behind it. On **18 September 1955**, biologist **Father R.W. Timm, C.S.C.**, established the Notre Dame Science Club, the country\'s first science club and the pioneer of the science club movement in Bangladesh, with the goal of "Science in the service of man".',
    'The club was founded on a pledge to use the resources of a developing country to achieve **self-reliance**, innovate technology, instill a scientific mindset and bring the benefits of science to the masses. Today the Notre Dame Annual Science Festival stands as the **largest and most widely acclaimed science event** in the region.',
  ],
}

export const RULES = {
  participants: [
    'Participants must wear their school or college uniforms and carry their ID cards.',
    'Carrying extra bags or materials unrelated to the event is strictly prohibited.',
  ],
  visitors: [
    'Students must be in school or college uniforms, while guardians are required to bring their National ID cards.',
    'Additional bags or materials are not allowed inside the venue.',
  ],
  general: 'Visitors are requested to cooperate with the Notre Dame Science Club authorities for the smooth execution of the festival. Each event has its own rules on its event page. AI-generated work is prohibited in the Art and Design segment, Theorem Vault and Webpage Design.',
}
