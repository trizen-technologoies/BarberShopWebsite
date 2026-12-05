// Everything the site says about the shop: change these to re-skin it for a client.
// Strop is fictional, and so are its barbers, prices and reviews.

export const SHOP = {
  name: 'Strop',
  owner: 'Sully',
  since: 2016,
  area: 'Northern Quarter',
  city: 'Manchester',
  address: ['7 Copper Row', 'Northern Quarter', 'Manchester M4'],
  // Ofcom keeps 0161 496 0xxx and 07700 900xxx for drama, so these are never anyone's real number.
  phone: '0161 496 0718',
  phoneLink: 'tel:+441614960718',
  instagram: '@strop.nq',
  timeZone: 'Europe/London',
  // Opening hours, Sunday first: [opens, closes] in hours.
  hours: [
    [10, 16],
    [9, 20],
    [9, 20],
    [9, 20],
    [9, 20],
    [9, 20],
    [8, 18],
  ],
  // Where the pin goes on the map, and where the map starts before it glides in: the nearest big
  // station. For a real client, use their own address.
  location: { lat: 53.48318, lng: -2.23395 }, // by Stevenson Square
  approach: { lat: 53.4774, lng: -2.2309, name: 'Piccadilly' },
};

export const BARBERS = [
  {
    id: 'sully',
    name: 'Sully',
    role: 'Owner · razor & hot towel',
    chair: 1,
    years: 30,
    off: [1], // Mondays
    photo: 's4-sully',
    line: 'Opened Strop in 2016 after thirty years with a razor. Ask him for the hot towel and clear your evening.',
    skills: ['Hot towel shaves', 'Beard work', 'Classic cuts'],
  },
  {
    id: 'dev',
    name: 'Dev',
    role: 'Fade specialist',
    chair: 2,
    years: 9,
    off: [0], // Sundays
    photo: 's3-dev',
    line: 'Skin fades so clean they look drawn on. His chair books up first, every single week.',
    skills: ['Skin fades', 'Designs', 'Line-ups'],
  },
  {
    id: 'jade',
    name: 'Jade',
    role: 'Scissors & kids’ cuts',
    chair: 3,
    years: 11,
    off: [2], // Tuesdays
    photo: 's5-jade',
    line: 'Scissor work, textured crops and the calmest hands in Manchester for a first haircut.',
    skills: ['Scissor cuts', 'Textured crops', 'Kids’ cuts'],
  },
];

// `board` is how the line is spelled out on the letter board.
export const SERVICES = [
  { id: 'fade', name: 'Skin fade', board: 'SKIN FADE', minutes: 45, price: 32, best: 'dev', line: 'Down to the skin, blended up to whatever you like on top.' },
  { id: 'classic', name: 'Classic cut', board: 'CLASSIC CUT', minutes: 40, price: 28, best: 'jade', line: 'Scissors and clippers, a wash, and a warm towel on the neck.' },
  { id: 'beard', name: 'Beard sculpt', board: 'BEARD SCULPT', minutes: 25, price: 18, best: 'sully', line: 'Shaped, lined with a straight razor and finished with oil.' },
  { id: 'towel', name: 'Hot towel shave', board: 'HOT TOWEL SHAVE', minutes: 40, price: 30, best: 'sully', line: 'Three hot towels, a straight razor and twenty quiet minutes.' },
  { id: 'cutbeard', name: 'Cut & beard', board: 'CUT + BEARD', minutes: 60, price: 45, best: 'sully', line: 'Any cut and a beard sculpt in one sitting.' },
  { id: 'headshave', name: 'Head shave', board: 'HEAD SHAVE', minutes: 30, price: 22, best: 'dev', line: 'Clippers, then the razor, then a cold towel. Smooth all over.' },
  { id: 'lineup', name: 'Line-up', board: 'LINE-UP', minutes: 15, price: 12, best: 'dev', line: 'Edges sharpened between cuts. In and out in fifteen minutes.' },
  { id: 'kids', name: 'Kids’ cut', board: 'KIDS CUT (UNDER 12)', minutes: 30, price: 18, best: 'jade', line: 'Patience, a booster seat and a lolly at the end.' },
  { id: 'works', name: 'The full works', board: 'THE FULL WORKS', minutes: 75, price: 60, best: 'sully', line: 'Cut, beard sculpt and a hot towel shave. The best hour in Manchester.' },
];

export const REVIEWS = {
  rating: 4.9,
  count: 386,
  quotes: [
    { text: 'Best fade I’ve had in Manchester, and I’ve tried most of them. Dev is a magician with a pair of clippers.', name: 'Kieran M.', what: 'Skin fade' },
    { text: 'Joined the queue from the tram stop and was in the chair twenty minutes later. A proper barbers.', name: 'Ola A.', what: 'Walk-in' },
    { text: 'Took my lad for his first haircut. Jade had him laughing the whole way through. We’ll be back.', name: 'Rachel T.', what: 'Kids’ cut' },
  ],
};

export const money = (amount) => `£${amount.toLocaleString('en-GB')}`;
export const duration = (minutes) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}`);

export const serviceById = (id) => SERVICES.find((service) => service.id === id) ?? SERVICES[0];
export const barberById = (id) => BARBERS.find((barber) => barber.id === id) ?? null;

export const mediaUrl = (path) => `${import.meta.env.BASE_URL}media/${path}`;
