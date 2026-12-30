import { SEGMENTS, ALL_EVENTS } from './events.js'

export const FEST_TITLE = 'Notre Dame Annual Science Festival 2026 & 36th GKC'

export const CLUB = {
  name: 'Notre Dame Science Club',
  short: 'NDSC',
  title: FEST_TITLE,
  founded: 1955,
  motto: 'Science in the service of man',
  college: 'Notre Dame College, Dhaka',
  copyright: 'Notre Dame Science Club, Dhaka. All rights reserved © 2026',
  logo: '/img/logo-white.png',
  festLogo: '/img/fest-logo.svg',   // official festival logo (navbar and footer)
  phone: '+880-1568-171970',
  phoneLink: 'tel:+8801568171970',
  email: 'mail@asf26.ndscbd.net',
  address: 'G.P.O Box 5, Toyenbee Circular Rd, Dhaka 1000',
  facebook: 'https://www.facebook.com/ndscbd.official/',
  instagram: 'https://www.instagram.com/ndscbd.official/',
  youtube: 'https://www.youtube.com/@ndscbd.official/',
  linkedin: 'https://www.linkedin.com/company/notre-dame-science-club/',
  ndcLogo: '/img/ndc-logo.png',
  ndscLogo: '/img/ndsc-logo.svg',
}

export const CALENDAR = {
  google: 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Notre+Dame+Annual+Science+Festival+2026+%26+36th+GKC&dates=20270318%2F20270321&details=Notre+Dame+Annual+Science+Festival+2026+%26+36th+GKC%0A18%2C+19+and+20+March+2027+at+Notre+Dame+College%2C+Dhaka+1000%0AWebsite%3A+https%3A%2F%2Fasf26.ndscbd.net%0AContact%3A+mail%40asf26.ndscbd.net&location=Notre+Dame+College%2C+Dhaka+1000',
  ics: '/asf26-fest.ics',
}

export const FEST = { date: '18, 19 and 20 March 2027', venue: 'Notre Dame College, Dhaka 1000', venueUrl: 'https://www.google.com/maps/search/?api=1&query=23.731%2C90.4209', fee: 'Free, except Hunt the Hidden (100 BDT per person, 200 BDT per team)', payNumber: '' }
export const tba = (v) => v || 'To be announced'

/* Add partners here as they are announced. Home shows the section only when the list has items.
   { name, logo, url, role } — only name is required.
   role: 'title' puts this partner above the title with “presents”.
   role: 'poweredBy' puts this partner below it. Omit role for the partner list only.
   The promo video and official poster live in data/about.js. */
export const SPONSORS = []

export const NAV = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/segments', label: 'Segments' },
  { to: '/schedule', label: 'Schedule' },
  { to: '/committee', label: 'Committee' },
  { to: '/how-to-join', label: 'How to join' },
  { to: '/faq', label: 'FAQ' },
]

export { SEGMENTS, ALL_EVENTS }

export const STEPS = [
  { t: 'Create your account', d: 'Sign up with Google and fill in your profile. Your institution cannot be changed later.' },
  { t: 'Pick your events', d: 'Open your dashboard and choose the events you want to join. Events are filtered by your class as of November 2026.' },
  { t: 'Fill the event form', d: 'Each event has its own form. Team events need teammates from your institution, added by email or phone number. Paid events need a transaction ID. Got a promo code from a CR, DR or club partner? Enter it here.' },
  { t: 'Wait for the check', d: 'The organizers verify your registration. You will see the result in Messages in your dashboard.' },
  { t: 'Submit your work', d: 'For online events, send your submission link from the Submissions tab of your dashboard before the deadline.' },
]

export const FAQ = [
  { q: 'Can I join more than one event?', a: "Yes. Register for each event from your dashboard. Check the Schedule page for time clashes once it is published." },
  { q: 'Can I join more than one Fr. Timm track?', a: 'Yes, if your class fits the track. Each of the five tracks (General Science, Physics, Chemistry, Mathematics, Biology and Life Sciences) is registered separately and has its own categories. General Science is for Primary and Junior. The other four are for Secondary and Higher Secondary.' },
  { q: 'Does every team member get a crest?', a: 'No. A prize goes to the winning team as one crest, not one for each member. Some events give prizes for fewer places, for example 1st and 2nd only. Each event page shows its prize places.' },
  { q: 'Which category am I in?', a: 'Categories follow your class as of November 2026: Primary (Class 1–5), Junior (Class 6–8), Secondary (Class 9–10) and Higher Secondary (Class 11–12). If you are in Class 5 in November 2026, you count as Class 5 for the whole festival.' },
  { q: 'How do I know my registration is confirmed?', a: 'Open Messages in your dashboard. The site sends no SMS.' },
  { q: 'My registration was not confirmed. Can I try again?', a: 'Yes. Read the reason in Messages, fix the problem and register for the event again from your dashboard.' },
  { q: 'How do I add teammates?', a: 'Your teammates need an account with the same institution as yours. Add them by email or phone number in the event form. They will see the team in their dashboard and do not need to register again.' },
  { q: 'How do I submit for an online event?', a: 'Register for the event first. Then open the Submissions tab in your dashboard, paste your Google Drive (or hosting) link and send it before the deadline. Make sure sharing is set to "Anyone with the link can view".' },
  { q: 'Do I need to register for the Public Quiz?', a: 'Not in advance. Registration for the Public Quiz is on the spot, and it is open to everyone including visitors.' },
  { q: 'How do I join the Paradox Forum debate?', a: 'Teams are formed with selected members of debating teams from certain schools and colleges. There is no web registration for it.' },
  { q: 'What is a promo code?', a: 'CR, DR and club partners get a personal promo code. Enter it in the event form when you register, and it counts as a referral for them.' },
  { q: 'How can I become a CR, DR or club partner?', a: 'Open the Sign up menu at the top of the page and choose Apply as CR & DR or Apply as Club Partner. Read the benefits, apply with your Google account and the organizers will email you the result. Approved promoters get a dashboard with their promo code. The Home page shows whether each application is open yet.' },
  { q: 'When and where is the festival?', a: '' },
]

export const CLASSES = ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Other']
export const GENDERS = ['Male', 'Female', 'Other']
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
export const PAY_METHODS = ['bKash', 'Nagad', 'Rocket', 'Other']

export const PROMOTER_TYPES = [
  { value: 'cr', label: 'CR' },
  { value: 'dr', label: 'DR' },
  { value: 'club_partner', label: 'Club partner' },
]

