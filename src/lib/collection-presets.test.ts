import { expect, it } from 'vitest';
import { applyCaptainMarineCollections, CAPTAIN_MARINE_COLLECTIONS } from './collection-presets';
import { homeCollectionsSchema } from './home-products';

it('branded posters replace slides of the same category and keep the others after them', () => {
  const r = applyCaptainMarineCollections([
    { title: 'Old lighting', text: '', image: '/media/collection-lighting.jpg', category: 'lighting', button: 'View The Collection' },
    { title: 'Pumps', text: '', image: '/media/collection-pumps.jpg', category: 'pumps-and-thrusters', button: 'View The Collection' },
  ]);
  expect(r.map(s => s.category)).toEqual([...CAPTAIN_MARINE_COLLECTIONS.map(s => s.category), 'pumps-and-thrusters']);
  expect(r.find(s => s.category === 'lighting')?.image).toBe('/media/collection-cm-lighting.webp');
});

it('branded posters pass the saved-settings validation', () => {
  expect(() => homeCollectionsSchema.parse(applyCaptainMarineCollections([]))).not.toThrow();
});
