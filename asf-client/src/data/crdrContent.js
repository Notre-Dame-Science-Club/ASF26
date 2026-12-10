/* CR & DR page text. Appendix A of the build plan, used exactly as the club wrote it. */

export const CRDR_HERO = {
  label: 'RECRUITMENT OPEN | NDSC 2026',
  title: 'Become a Festival Representative',
  subtitle: "Represent your institution or division and contribute to one of the nation's most prestigious science festivals.",
  cta: 'APPLY NOW \u2192',
}

export const CRDR_ROLES = [
  {
    key: 'cr', accent: 'cr', short: 'CR', name: 'Campus Representative (CR)', category: 'DHAKA DIVISION',
    text: 'A Campus Representative (CR) represents their educational institution within Dhaka Division. CRs act as the primary communication link between NDSC and their respective institutions, promoting the festival and encouraging students to participate in its various segments.',
    who: ['Students currently studying at an educational institution located in Dhaka Division.', 'Applicants willing to represent their own institution.'],
    primary: 'Institutional outreach and participant mobilization.',
  },
  {
    key: 'dr', accent: 'dr', short: 'DR', name: 'Divisional Representative (DR)', category: 'OUTSIDE DHAKA DIVISION',
    text: "A Divisional Representative (DR) represents one of the seven divisions outside Dhaka Division. DRs work to expand the festival's reach across their respective divisions, coordinate institutional outreach, and encourage students to participate in the Online Divisional Round of Project Expo 2026 and other festival segments.",
    who: ['Students currently studying at an educational institution outside Dhaka Division.', 'Applicants willing to represent their respective division.'],
    primary: 'Divisional outreach and participant mobilization.',
  },
]

export const CRDR_DISTINCTION = {
  title: 'Important Eligibility Distinction',
  items: [
    'Students from institutions located in Dhaka Division can apply for CR.',
    'Students from institutions located outside Dhaka Division can apply for DR.',
  ],
}

export const CRDR_BENEFITS = {
  title: 'Why Become a CR/DR?',
  intro: 'This is an opportunity for dedicated and enthusiastic students from across the country to represent their institutions or divisions and contribute to one of the nation\u2019s most prestigious science festivals.',
  items: [
    ['Leadership Development', 'Take on real responsibilities and enhance your leadership skills.'],
    ['Nationwide Networking', 'Connect with students from institutions across the country.'],
    ['Communication Skills', 'Develop coordination and outreach experience.'],
    ['Event Management Experience', 'Contribute to a national-level science festival and gain practical event management experience.'],
    ['Official Recognition', 'Receive an official certificate for your contribution.'],
  ],
  extraTitle: 'Outstanding Performance Recognition',
  extraIntro: 'Representatives demonstrating exceptional dedication, active promotion and significant participant mobilization may receive additional recognition, including:',
  extra: ['Exclusive NDSC Festival T-shirts.', "Special recognition on NDSC's official social media platforms.", 'Additional appreciation for outstanding contributions.'],
  note: 'These additional rewards are performance-based and are not guaranteed to every representative.',
}

export const CRDR_DUTIES = {
  title: 'Duties & Responsibilities',
  groups: [
    { key: 'common', title: 'Common Responsibilities', tag: 'CR + DR', items: [
      [1, 'Promote the Notre Dame Annual Science Festival 2026 & 36th GKC within your institution or division through effective communication.'],
      [2, 'Encourage students to participate in the different segments of the festival.'],
      [3, 'Maintain regular communication with the organizing team and follow all instructions provided through official platforms.'],
      [4, 'Assist in outreach and coordination activities to expand participation nationwide.'],
    ] },
    { key: 'dr', title: 'Additional Responsibilities of Divisional Representatives (DR)', tag: 'DR only', items: [
      [5, 'Ensure maximum participation from your respective division in the Online Divisional Round of Project Expo 2026.'],
      [6, 'Encourage and facilitate selected participants from your region to participate in the main festival at Notre Dame College.'],
    ] },
    { key: 'cr', title: 'Additional Responsibilities of Campus Representatives (CR)', tag: 'CR only', items: [
      [7, 'Ensure active participation from students of your own institution in different segments of the festival.'],
    ] },
  ],
}

export const CRDR_ELIGIBILITY = {
  title: 'Eligibility & Who Can Apply?',
  cr: { title: 'For Campus Representatives (CR)', items: [
    'Must be a currently enrolled student of an educational institution located in Dhaka Division.',
    'Must be willing to represent their institution.',
    'Must have the ability to communicate with and encourage fellow students.',
    'Must be willing to actively promote the festival.',
  ] },
  dr: { title: 'For Divisional Representatives (DR)', items: [
    'Must be a currently enrolled student of an educational institution outside Dhaka Division.',
    'Must apply for their respective division.',
    'Must be capable of reaching and communicating with students across their region.',
    'Must be willing to actively promote the festival and encourage participation.',
  ] },
  note: 'Previous volunteering or organizational experience is an advantage, not a requirement.',
}

export const CRDR_CTA = {
  title: 'Ready to Represent Your Institution or Division?',
  text: 'Take the opportunity to develop your leadership skills, expand your network and become a part of Notre Dame Annual Science Festival 2026 & 36th GKC.',
  button: 'APPLY NOW \u2192',
}

export const CRDR_CONSENTS = [
  ['consentAccurate', 'I confirm that all the information provided is accurate.'],
  ['consentDuties', 'I understand the duties and responsibilities of a CR/DR.'],
  ['consentPromote', 'I am willing to actively promote the festival and maintain regular communication with the NDSC organizing team.'],
  ['consentGuidelines', 'I agree to follow the instructions and guidelines provided by NDSC.'],
]

export const CRDR_DONE = {
  title: 'Application Submitted Successfully!',
  message: 'Thank you for your interest in becoming a Festival Representative of Notre Dame Annual Science Festival 2026 & 36th GKC. Your application has been received and will be reviewed by the NDSC organizing team.',
}

export const CRDR_QUESTIONS = {
  volunteer: 'Have you previously worked as a volunteer, organizer or representative?',
  volunteerDescribe: 'If yes, briefly describe your previous experience.',
  events: 'Have you previously participated in or organized any science festivals, competitions or educational events?',
  reach: 'Approximately how many students can you reach through your institutional or regional network?',
  promote: 'How do you plan to promote the festival and encourage participation?',
  why: 'Why do you want to become a CR/DR of NDSC Annual Science Festival 2026 & 36th GKC?',
  drPlan: 'How do you plan to ensure maximum participation from your division in the Online Divisional Round of Project Expo 2026?',
}

export const CRDR_STATUS = {
  pending: 'Pending Review',
  shortlisted: 'Shortlisted',
  waitlisted: 'Waitlisted',
  approved: 'Approved',
  rejected: 'Not selected',
}
