/* Sidebar structure (plan section 9.2). `to` set = built; no `to` = shown as "Soon" and disabled. */
export const NAV_GROUPS = [
  { label: 'Overview', items: [
    { label: 'Dashboard', to: '/admin', end: true },
    { label: 'Portals', to: '/admin/portals' },
    { label: 'Settings', to: '/admin/settings' },
  ] },
  { label: 'People', items: [
    { label: 'CR & DR applications', to: '/admin/applications/crdr' },
    { label: 'Club applications', to: '/admin/applications/club' },
    { label: 'Promoters', to: '/admin/promoters' },
  ] },
  { label: 'Festival', items: [
    { label: 'Segments', to: '/admin/segments' },
    { label: 'Events', to: '/admin/events' },
    { label: 'Registrations', to: '/admin/registrations' },
    { label: 'Passes and Payments', to: '/admin/passes' },
    { label: 'Participants', to: '/admin/participants' },
    { label: 'Submissions', to: '/admin/submissions' },
    { label: 'Round selection', to: '/admin/rounds' },
    { label: 'Bulk batches', to: '/admin/bulk-batches' },
    { label: 'Schedule', to: '/admin/schedule' },
    { label: 'Committee', to: '/admin/committee' },
    { label: 'About', to: '/admin/about' },
  ] },
  { label: 'Communication', items: [
    { label: 'Communication', to: '/admin/emails' },
  ] },
  { label: 'System', items: [
    { label: 'Audit log', to: '/admin/audit' },
  ] },
]
