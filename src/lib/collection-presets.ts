/** Captain Marine branded collection posters (bundled `/media/collection-cm-*` images remapped in imported-media.json). */
export type CollectionSlide = { title: string; text: string; image: string; category: string; button: string; link?: string; product?: string; [k: string]: unknown };

export const CAPTAIN_MARINE_COLLECTIONS: CollectionSlide[] = [
  { title: 'Marine Electronics & Navigation', text: 'Chartplotters, fishfinders, VHF radios, radar and autopilots for safe navigation.', image: '/media/collection-cm-electronics.webp', category: 'navigation', button: 'View All Collection', link: '', product: '' },
  { title: 'Outboard Engines & Genuine Parts', text: 'Outboard engines, genuine spare parts, filters, propellers and service kits.', image: '/media/collection-cm-outboard.webp', category: 'engine-and-propulsion', button: 'View All Collection', link: '', product: '' },
  { title: 'Marine Lighting', text: 'Deck, cabin, navigation, underwater and LED strip lights for every boat.', image: '/media/collection-cm-lighting.webp', category: 'lighting', button: 'View All Collection', link: '', product: '' },
  { title: 'Boat Care & Maintenance', text: 'Boat wash, teak care, stain removers and polishes to keep your boat in top condition.', image: '/media/collection-cm-care.webp', category: 'boat-care', button: 'View All Collection', link: '', product: '' },
  { title: 'Marine Lubricants & Fluids', text: 'Engine oils, gear oils, coolants, greases and steering fluids for marine engines.', image: '/media/collection-cm-lubricants.webp', category: 'marine-lubricants-oils', button: 'View All Collection', link: '', product: '' },
  { title: 'Marine Seating & Pedestals', text: 'Helm, bucket and suspension seats with fixed, adjustable and swivel pedestals.', image: '/media/collection-cm-seating.webp', category: 'seating-pedestals', button: 'View All Collection', link: '', product: '' },
];

/** Puts the branded posters first; existing slides for other categories stay after them in their order. */
export function applyCaptainMarineCollections(current: CollectionSlide[]): CollectionSlide[] {
  const covered = new Set(CAPTAIN_MARINE_COLLECTIONS.map(s => s.category));
  return [...CAPTAIN_MARINE_COLLECTIONS.map(s => ({ ...s })), ...current.filter(s => !covered.has(String(s.category || '')))];
}
