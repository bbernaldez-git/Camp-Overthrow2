// Edit this file to change business details. Prices & class schedule live in the Google Sheet.
export const CAMP = {
  name: 'Camp Overthrow',
  tagline: 'Train hard. Stay disciplined. Overthrow limits.',
  address: 'V&V Bello Bldg. 3, Blk 10 Lot 17, Phase F, Brgy. Francisco Homes, Narra SJDM, Bulacan',
  landmarks: ['In front of Sacred Heart Parish, Francisco Homes 1', 'Near 7-Eleven Francisco, Francisco Homes 1'],
  facebook: 'https://www.facebook.com/Philkalasag',
  membershipFee: 1500,
  membershipLabel: '1 Year Membership',
};

export const DISCIPLINES = {
  muaythai: { label: 'Muay Thai', group: true },
  jiujitsu: { label: 'Jiu Jitsu', group: true },
  kali: { label: 'Kali', group: false },
};

// 1-on-1 sessions. Days: 0=Sun ... 6=Sat. Closed Monday.
export const PRIVATE = {
  closedDays: [1],
  open: '10:00',
  close: '16:00',
  step: 30,
  durations: [60, 90],
  capacity: 1, // how many 1-on-1 sessions can run at the same time
  minLeadMinutes: 120, // can't book a slot starting within 2 hours
  windowDays: 21, // how far ahead people can book
};

export const PROMOS = [
  { name: 'Monthly', price: 3000, note: '12 + 1 sessions' },
  { name: 'Bi-weekly', price: 1500, note: '5 + 1 sessions' },
  { name: 'Weekly', price: 900, note: '3 + 1 sessions' },
  { name: 'Back-to-back', price: '+100', note: 'Muay Thai then Jiu-jitsu on the same day: add ₱100 to your 2nd class' },
];

export const GALLERY = [
  { src: '/images/private-training.jpg', alt: '1-on-1 training rates and hours' },
  { src: '/images/group-schedule.jpg', alt: 'Group training schedule' },
  { src: '/images/rates.jpg', alt: 'Rates and promos' },
  { src: '/images/location.jpg', alt: 'How to find Camp Overthrow' },
];

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const STATUSES = ['Pending', 'Confirmed', 'Completed', 'Cancelled', 'No-show'];
export const TZ = 'Asia/Manila';

// GCash details shown to customers. Set NEXT_PUBLIC_GCASH_NUMBER and NEXT_PUBLIC_GCASH_NAME in Vercel.
export const PAYMENT = {
  gcashNumber: process.env.NEXT_PUBLIC_GCASH_NUMBER || '09XX XXX XXXX',
  gcashName: process.env.NEXT_PUBLIC_GCASH_NAME || 'Camp Overthrow',
};
