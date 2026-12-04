// Everything shown around the player besides the stream itself. Edit freely before the launch.
//
// SAMPLE CONTENT: the celebrations and photos below come from the WeddingVale website
// (Wedding-Vale/src/lib/site.ts and its public/images), and the agenda times are placeholders.
// Replace them with the confirmed launch details.

const site = process.env.SITE_URL || 'https://weddingvale.in';
const photo = (name: string) => `${site}/images/${name}.webp`;

export interface FeaturedProject {
  title: string;
  partner: string;
  place: string;
  kind: string;
  image: string;
  href: string;
}

// Kept under the same shape as before: `partner` is the line under the title, `kind` the tag.
export const FEATURED_PROJECTS: FeaturedProject[] = [
  { title: 'Haldi', partner: 'Morning, in yellow', place: 'Marigold ladis, haldi bowls, floral swing', kind: 'Ritual', image: photo('haldi'), href: `${site}/#rituals` },
  { title: 'Mehendi', partner: 'Afternoon, in colour', place: 'Mehendi artists, cushion seating, dholki', kind: 'Ritual', image: photo('mehndi'), href: `${site}/#rituals` },
  { title: 'Sangeet', partner: 'Evening, on stage', place: 'Stage, lights, DJ and choreographer', kind: 'Ritual', image: photo('sangeet'), href: `${site}/#rituals` },
  { title: 'Royal Palaces', partner: 'Destination weddings', place: 'Udaipur, Jaipur and Jodhpur', kind: 'Destination', image: photo('palace-lake'), href: `${site}/#destinations` },
  { title: 'Sunset Beaches', partner: 'Destination weddings', place: 'Goa, Kerala and the Andamans', kind: 'Destination', image: photo('beach-arch'), href: `${site}/#destinations` },
  { title: 'Hill Stations', partner: 'Destination weddings', place: 'Mussoorie, Shimla and Rishikesh', kind: 'Destination', image: photo('hill-mandap'), href: `${site}/#destinations` },
  { title: 'Décor & florals', partner: 'Services', place: 'Mandaps, stages, entry gates in fresh flowers', kind: 'Service', image: photo('stage-florals'), href: `${site}/#services` },
  { title: 'Reception', partner: 'The grand finale', place: 'Lakeside and palace receptions', kind: 'Ritual', image: photo('reception-lake'), href: `${site}/#rituals` },
];

export interface AgendaItem {
  time: string;
  title: string;
  detail: string;
}

// Placeholder times: set these to the real running order.
export const AGENDA: AgendaItem[] = [
  { time: '6:00 PM', title: 'Welcome', detail: 'Opening and a short introduction to the evening.' },
  { time: '6:10 PM', title: 'Introducing WeddingVale', detail: 'What WeddingVale is and how one team plans the whole wedding, roka to reception.' },
  { time: '6:25 PM', title: 'Rituals & services', detail: 'Haldi, mehendi, sangeet and pheras, with décor, food, photography and music.' },
  { time: '6:40 PM', title: 'Destinations & packages', detail: 'Palaces, beaches and hill stations, and the Intimate, Grand and Royal packages.' },
  { time: '7:00 PM', title: 'Your questions', detail: 'Questions from the live chat, answered on stream.' },
];

export interface Partner {
  name: string;
  logo: string;
}

// Add vendor or venue partner logos here (put the files in public/partners). Empty for now.
export const PARTNERS: Partner[] = [];
