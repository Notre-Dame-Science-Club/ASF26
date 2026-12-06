/*
  Festival schedule. The page shows a tab per day.
  Add rows to `items` as the schedule is announced:
    { time: '10:00 AM', title: 'Inauguration', place: 'Main stage', eventId: 'robo-soccer' }
  `place` and `eventId` are optional. eventId is an event slug from data/events.js; it turns the title into a link.
  Days with no rows show "not announced yet".
*/
export const SCHEDULE_DAYS = [
  { id: 'day-1', label: 'Day 1', date: '2027-03-18', items: [] },
  { id: 'day-2', label: 'Day 2', date: '2027-03-19', items: [] },
  { id: 'day-3', label: 'Day 3', date: '2027-03-20', items: [] },
]
