import test from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters, normalizePlaces, nearbyPlaces } from '../lib/nearby-places.js';

test('distance and category diversity, duplicates and invalid points', () => {
  const center = { lat: -23.76, lon: -45.73 };
  assert.equal(distanceMeters(center, center), 0);
  const node = (id, name, tag) => ({ type: 'node', id, lat: center.lat, lon: center.lon, tags: { name, ...tag } });
  const places = normalizePlaces([
    node(1, 'Café', { amenity: 'cafe' }), node(2, 'Cafe', { amenity: 'cafe' }),
    node(3, 'Mercado', { shop: 'supermarket' }), node(4, '', { amenity: 'bar' }),
    { ...node(5, 'Longe', { amenity: 'bar' }), lat: 0 }
  ], center);
  assert.deepEqual(places.map(p => p.name), ['Mercado', 'Café']);
  assert.equal(places[0].url, 'https://www.openstreetmap.org/node/3');
});

test('service failures return an empty result', async () => {
  assert.deepEqual(await nearbyPlaces({ lat: -23.7, lng: -45.7 }, async () => { throw Error('offline'); }), []);
});
test('regional results are cached', async () => {
  let calls = 0;
  const fetcher = async () => { calls++; return { ok: true, json: async () => ({ elements: [] }) }; };
  await nearbyPlaces({ lat: -23.6, lng: -45.6 }, fetcher);
  await nearbyPlaces({ lat: -23.6, lng: -45.6 }, fetcher);
  assert.equal(calls, 1);
});
