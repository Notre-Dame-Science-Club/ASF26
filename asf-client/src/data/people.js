/*
  People shown on the About page (contact section) and the Committee page.
  photo:    file in public/img/team/ (4:5 portrait works best)
  phone / whatsapp: Bangladesh numbers as dialled locally, for example 01568171970
  emails:   one or more
  facebook: profile link. The Facebook button shows only when this is filled.
*/
export const PEOPLE = {
  gs: {
    name: 'Fahim Faisal Arnob', post: 'General Secretary', photo: '/img/team/gs.jpg',
    phone: '01568171970', whatsapp: '01568171970',
    emails: ['arnob@ndscbd.net', 'fahimfaisalarnob@gmail.com'], facebook: '',
  },
  ags: {
    name: 'Md. Ridwanul Alam Bhuiyan', post: 'Associate General Secretary', photo: '/img/team/ags.jpg',
    phone: '01770439038', whatsapp: '01770439038',
    emails: ['ridwansazid48@gmail.com'], facebook: '',
  },
  president: {
    name: 'Sheikh Musfikur Rahman', post: 'President (Administration)', photo: '/img/team/president.jpg',
    phone: '01752745685', whatsapp: '01752745685',
    emails: ['skmusfik75@gmail.com'], facebook: '',
  },
}

/* Order of the "For further information, please contact" cards on the About page. */
export const CONTACT_IDS = ['gs', 'ags', 'president']
