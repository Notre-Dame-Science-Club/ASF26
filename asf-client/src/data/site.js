/* Static site content. Edit the values here; pages only read from this file.
   Empty strings show as "To be announced" through tba().
   Things the backend also validates (CLASSES, GENDERS, BLOOD_GROUPS) must stay
   identical to asf-backend/src/models/user.model.ts. */

export const tba = (v) => (v && String(v).trim()) || 'To be announced'

export const CLUB = {
  name: 'Notre Dame Science Club',
  college: 'Notre Dame College, Dhaka',
  motto: 'Science in the service of man',
  logo: '/img/logo-white.png',
  maps: 'https://www.google.com/maps/search/?api=1&query=Notre+Dame+College+Dhaka',
  phone: '',
  facebook: '',
  instagram: '',
  copyright: '© 2026 Notre Dame Science Club, Dhaka.',
}

export const FEST = {
  date: '',
  venue: '',
  fee: '',
  payNumber: '',
}

export const NAV = [
  { to: '/story', label: 'Story' },
  { to: '/events', label: 'Events' },
  { to: '/rules', label: 'Rules' },
  { to: '/faq', label: 'FAQ' },
  { to: '/how-to-join', label: 'How to join' },
]

/* Must match the backend enums. */
export const CLASSES = ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Other']
export const GENDERS = ['Male', 'Female', 'Other']
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

/* Mobile banking options shown in paid event forms. The backend accepts any text. */
export const PAY_METHODS = ['bKash', 'Nagad', 'Rocket']

export const STEPS = [
  { t: 'Sign up with Google', d: 'Google verifies your email. Your teammates add you by that email.' },
  { t: 'Complete your profile', d: 'Add your phone number, class, institution, gender, blood group and address. You cannot change your institution later.' },
  { t: 'Choose your events', d: 'Your dashboard lists every event. Open an event to see its form and register.' },
  { t: 'Pay and wait for confirmation', d: 'For paid events, send the fee by mobile banking and enter the transaction ID. The organizers check it and confirm your registration.' },
]

export const FAQ = [
  { q: 'When and where is the festival?', a: '' },
  { q: 'Who can take part?', a: 'Students of schools and colleges. Some events are open only to certain classes. Your dashboard shows which events are open to you.' },
  { q: 'How do I register?', a: 'Sign up with Google, complete your profile, then open an event on your dashboard and fill in its form.' },
  { q: 'How do I pay?', a: 'Paid events show their fee. Send it by mobile banking to the number in the event form, then enter the transaction ID.' },
  { q: 'How does a team register?', a: 'The team leader adds each teammate by email. Teammates need an account and must be from the same institution. A teammate who is already on a team cannot register again for that event.' },
  { q: 'Can I change my institution?', a: 'No. It is fixed when you save your profile, so choose it carefully from the list.' },
  { q: 'Where do I see my status and messages?', a: 'On your dashboard, under My registrations and Messages.' },
]

export const RULES = {
  participants: [
    'Register through your dashboard. Registrations made anywhere else are not counted.',
    'Enter your details exactly as they are. The organizers check them before confirming.',
    'For paid events, keep your transaction ID until your registration is confirmed.',
    'Team members must be from the same institution.',
  ],
  visitors: [
    'Entry details for visitors will be announced before the festival.',
  ],
  general: 'The detailed rules for each event will be announced.',
}

/* PLACEHOLDER: replace with last year's real segments and events before launch.
   Used only by the public Events page. The dashboard reads live data from the backend. */
export const SEGMENTS = [
  { id: 'olympiads', name: 'Olympiads', sub: 'Test what you know', tagline: 'Written contests across the sciences.', events: ['Science Olympiad', 'Mathematics Olympiad', 'IT Olympiad'] },
  { id: 'exhibition', name: 'Exhibition', sub: 'Show what you built', tagline: 'Projects and posters from schools and colleges.', events: ['Project Display', 'Poster Presentation'] },
  { id: 'quiz', name: 'Quiz', sub: 'Think fast', tagline: 'Team and solo quizzes.', events: ['Science Quiz', 'General Quiz'] },
  { id: 'robotics', name: 'Robotics', sub: 'Build and compete', tagline: 'Machines that sense, move and decide.', events: ['Line Follower', 'Robo Soccer'] },
  { id: 'creative', name: 'Creative', sub: 'Make science visible', tagline: 'Photography, writing and art with a science theme.', events: ['Science Photography', 'Science Fiction Story'] },
]
