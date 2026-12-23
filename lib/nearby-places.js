const CATEGORIES = {
  restaurant: ['Restaurante', '🍽'], cafe: ['Café', '☕'], bar: ['Bar', '🍹'],
  pub: ['Bar', '🍹'], pharmacy: ['Farmácia', '✚'], hospital: ['Hospital', '✚'],
  clinic: ['Clínica', '✚'], bank: ['Banco', '▤'], parking: ['Estacionamento', 'P'],
  supermarket: ['Supermercado', '🛒'], convenience: ['Mercado', '🛒'],
  bakery: ['Padaria', '🥖'], mall: ['Shopping', '▤'], marketplace: ['Mercado', '🛒'],
  hairdresser: ['Salão de beleza', '✂'], fuel: ['Posto de combustível', '⛽'],
  fitness_centre: ['Academia', '●'], beach: ['Praia', '≈'], attraction: ['Atração', '★']
};
const TAGS = {
  amenity: 'restaurant|cafe|bar|pub|pharmacy|hospital|clinic|bank|parking|marketplace|fuel',
  shop: 'supermarket|convenience|bakery|mall|hairdresser',
  leisure: 'fitness_centre', natural: 'beach', tourism: 'attraction'
};
const priority = ['supermarket', 'bakery', 'pharmacy', 'restaurant', 'cafe', 'beach'];

export function distanceMeters(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function normalizePlaces(elements, center, limit = 12) {
  const seen = new Set();
  const places = (Array.isArray(elements) ? elements : []).flatMap(element => {
    const name = String(element?.tags?.name || '').trim();
    const category = Object.keys(TAGS).map(key => element?.tags?.[key])
      .find(value => Object.hasOwn(CATEGORIES, value || ''));
    const point = element?.center || element;
    if (!name || !category || !['node', 'way', 'relation'].includes(element.type) ||
      !Number.isSafeInteger(element.id) || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return [];
    const distance = distanceMeters(center, point);
    if (distance > 1200) return [];
    const rawImage = String(element?.tags?.image || '').trim();
    const commons = String(element?.tags?.wikimedia_commons || '').trim();
    let photo = '';
    if (/^https:\/\//i.test(rawImage)) photo = rawImage;
    else if (/^File:/i.test(commons)) photo = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(commons.slice(5)) + '?width=640';
    return [{ name, category, label: CATEGORIES[category][0], icon: CATEGORIES[category][1], photo,
      url: 'https://www.openstreetmap.org/' + element.type + '/' + element.id, distance }];
  }).sort((a, b) => a.distance - b.distance);
  const unique = places.filter(place => {
    const key = place.name.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const chosen = [];
  for (const category of priority) {
    const place = unique.find(item => item.category === category);
    if (place && chosen.length < limit) chosen.push(place);
  }
  for (const place of unique) {
    if (chosen.length >= limit) break;
    if (!chosen.includes(place)) chosen.push(place);
  }
  return chosen;
}

const cache = new Map();
export async function nearbyPlaces(region, fetcher = fetch) {
  // A consulta usa uma grade regional, sem o endereço do imóvel.
  if (!Number.isFinite(region?.lat) || !Number.isFinite(region?.lng)) return [];
  const lat = Math.round(region.lat * 200) / 200;
  const lon = Math.round(region.lng * 200) / 200;
  const key = lat + ',' + lon;
  const cached = cache.get(key);
  if (cached && cached.until > Date.now()) return cached.places;
  const clauses = Object.entries(TAGS).map(([tag, values]) =>
    'nwr(around:1200,' + lat + ',' + lon + ')["' + tag + '"~"^(' + values + ')$"]["name"];').join('');
  const query = '[out:json][timeout:5];(' + clauses + ');out center tags;';
  try {
    const response = await fetcher('https://overpass-api.de/api/interpreter', {
      method: 'POST', headers: { 'User-Agent': 'BancoImob-RegionalPlaces/1.0', Accept: 'application/json' },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(3500)
    });
    if (!response.ok) return cached?.places || [];
    const data = await response.json();
    const places = normalizePlaces(data.elements, { lat, lon });
    if (cache.size >= 100) cache.delete(cache.keys().next().value);
    cache.set(key, { places, until: Date.now() + 30 * 60 * 1000 });
    return places;
  } catch { return cached?.places || []; }
}
