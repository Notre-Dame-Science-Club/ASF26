/* All site content lives here. Edit text, dates and links in one place. */
export const CLUB = {
  name: 'Notre Dame Science Club',
  short: 'NDSC',
  title: 'Annual Science Festival',
  founded: 1955,
  motto: 'Science in the service of man',
  college: 'Notre Dame College, Dhaka',
  copyright: 'Notre Dame Science Club, Dhaka. All rights reserved © 2026',
  logo: 'https://ndsc-fest.vercel.app/img/logo-white.png',
  maps: 'https://www.google.com/maps/search/?api=1&query=Notre+Dame+College+Dhaka',
  phone: '',                      // college phone: add when announced
  facebook: '',                   // add URL
  instagram: '',                  // add URL
}

/* Festival facts. Empty string renders as "To be announced". */
export const FEST = { date: '', venue: '', fee: '', payNumber: '' }
export const tba = (v) => v || 'To be announced'

export const NAV = [
  { to: '/story', label: 'Story' },
  { to: '/events', label: 'Events' },
  { to: '/how-to-join', label: 'How to join' },
  { to: '/rules', label: 'Rules' },
  { to: '/faq', label: 'FAQ' },
  { to: '/notifications', label: 'Notifications' },
]

export const SEGMENTS = [
  {
    id: 'unleash', name: 'Unleash', sub: 'Build and compete',
    tagline: 'Bring the idea you have been holding back. Build a robot, present a project, or take on the olympiad.',
    events: ['Project Expo', 'Robo Soccer', 'Line Following Robot', 'Web Page Designing', 'Science Olympiad'],
  },
  {
    id: 'unravel', name: 'Unravel', sub: 'Think it through',
    tagline: 'Work through puzzles, paradoxes and quiz rounds that reward careful thinking.',
    events: ['Conundrum Paradox', "Rubik's Cube", 'Google It', 'Team Quiz', 'Sci-Nime Quiz'],
  },
  {
    id: 'unveil', name: 'Unveil', sub: 'Create and present',
    tagline: 'Show what you made to judges, teammates and visitors at Notre Dame College.',
    events: ['Wall Magazine', 'Theorem Vault', 'Videography', 'Sci-Fi Writing', 'Extempore Speech'],
  },
]
export const ALL_EVENTS = SEGMENTS.flatMap((s) => s.events.map((name) => ({ name, segment: s.name })))

export const STEPS = [
  { t: 'Pay the fee', d: 'Send it by mobile banking to the number shown in the form, and keep the transaction ID.' },
  { t: 'Complete the form', d: 'Add your details, choose your events and enter the transaction ID. Review everything before you confirm.' },
  { t: 'Wait for the check', d: 'The organizers verify your payment and information.' },
  { t: 'Get your card', d: 'After confirmation it appears in Notifications, ready to download.' },
]

export const RULES = {
  participants: [
    'Wear your school or college uniform and carry your ID card.',
    'Bags or materials unrelated to the event are not allowed.',
  ],
  visitors: [
    'Students must wear school or college uniform.',
    'Guardians must bring their National ID card.',
    'Additional bags or materials are not allowed inside the venue.',
  ],
  general: 'Cooperate with the club for a smooth festival. Each event has its own rules in the events section.',
}

export const FAQ = [
  { q: 'Can I join more than one event?', a: "Yes, you can select several in one registration. The schedule isn't announced yet, so check for time clashes once it's published." },
  { q: 'How do I know my registration is confirmed?', a: 'Check the Notifications page on the device you registered with. On another device, enter your registration ID and phone number. The site sends no email or SMS.' },
  { q: 'I lost my registration ID. What should I do?', a: 'Contact the organizers. They can verify your identity and provide the ID.' },
  { q: 'My registration was not confirmed. Can I try again?', a: 'Yes. Read the reason in Notifications, fix the problem, and register again.' },
  { q: 'Do I need to register for the Public Quiz?', a: 'No. It was open to all visitors last year.' },
  { q: 'When and where is the festival?', a: '' },
]

export const CLASSES = ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Other']
