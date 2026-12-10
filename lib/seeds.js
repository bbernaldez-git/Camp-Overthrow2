// Written to the Google Sheet the first time the app runs. Edit afterwards in the Sheet or the admin page.
const sched = (id, discipline, day, time, style = '') => ({ id, discipline, day, time, style, capacity: 20, active: 'TRUE' });

export const SCHEDULE_SEED = [
  sched('mt-tue', 'muaythai', 2, '17:00'),
  sched('mt-wed', 'muaythai', 3, '18:00'),
  sched('mt-thu', 'muaythai', 4, '17:00'),
  sched('mt-fri', 'muaythai', 5, '18:00'),
  sched('mt-sat', 'muaythai', 6, '17:00'),
  sched('mt-sun', 'muaythai', 0, '17:00'),
  sched('bjj-tue', 'jiujitsu', 2, '19:00', 'Gi'),
  sched('bjj-wed', 'jiujitsu', 3, '19:00', 'No Gi'),
  sched('bjj-thu', 'jiujitsu', 4, '19:00', 'Gi'),
  sched('bjj-fri', 'jiujitsu', 5, '19:00', 'No Gi'),
  sched('bjj-sat', 'jiujitsu', 6, '10:00', 'Gi'),
  sched('bjj-sun', 'jiujitsu', 0, '10:00', 'No Gi'),
];

// NOTE: the two flyers disagree on non-member 1-on-1 prices (₱500/550 vs ₱450/500). Confirm and edit in the Rates tab.
export const RATES_SEED = [
  { id: 'muaythai_1on1', label: 'Muay Thai 1-on-1 (per hour)', member: 400, nonMember: 500 },
  { id: 'jiujitsu_1on1', label: 'Jiu-jitsu 1-on-1 (per hour)', member: 450, nonMember: 550 },
  { id: 'kali_1on1', label: 'Kali (per hour)', member: 300, nonMember: 350 },
  { id: 'group', label: 'Group training', member: 300, nonMember: 400 },
  { id: 'teens', label: 'Teens (members)', member: 250, nonMember: '' },
  { id: 'kids', label: 'Kids (members)', member: 200, nonMember: '' },
];
