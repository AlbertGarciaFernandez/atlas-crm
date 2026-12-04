// The research pack is written in Spanish and the app is in English. Its fixed vocabulary (categories,
// products, standard notes) is translated on import; any other free text is kept exactly as researched.
type Row = Record<string, unknown>;

const categories: Record<string, string> = {
  cruceros: 'Ocean cruises',
  fluviales: 'River cruises',
  alojamiento: 'Hotels, resorts and villas',
  'alojamiento-b2b': 'B2B accommodation',
  parques: 'Theme parks and tickets',
  actividades: 'Tours and activities',
  circuitos: 'Circuits and packages',
  'viajes-a-medida': 'Tailor-made and ground handlers',
  aereos: 'Flights',
  movilidad: 'Rail, transfers and vehicles',
  asistencia: 'Insurance and assistance',
  otros: 'Other or unclassified',
};
const phrases: Record<string, string> = {
  'Condiciones generales': 'General terms',
  Cruceros: 'Cruises',
  Hoteles: 'Hotels',
  Aéreo: 'Flights',
  'Alquiler de vehículos': 'Car rental',
  Actividades: 'Activities',
  'Viajes por Europa': 'Trips within Europe',
  'Resto de viajes': 'All other trips',
  'Billetes aéreos': 'Air tickets',
  'Resorts todo incluido': 'All-inclusive resorts',
  'Alojamiento European Plan': 'European Plan accommodation',
  'Sin porcentaje verificable para este acuerdo.': 'No verifiable percentage for this agreement.',
  'Referencia de Atlas. Confirmación comercial pendiente.':
    'Atlas reference. Commercial confirmation pending.',
  'Depende de aerolínea, ruta y clase.': 'Depends on airline, route and class.',
};
const text = (v: unknown) => (typeof v === 'string' ? (phrases[v] ?? v) : v);

export function englishPack<T extends {suppliers: Row[]; commissions: Row[]; categories: Row[]}>(
  pack: T,
): T {
  const names = new Map<unknown, unknown>();
  const translated = pack.categories.map((c) => {
    const name = categories[String(c.category_id)] ?? c.name;
    names.set(c.category_id, name);
    return {...c, name};
  });
  return {
    ...pack,
    categories: translated,
    commissions: pack.commissions.map((c) => ({
      ...c,
      product_name: text(c.product_name),
      market_context: text(c.market_context),
    })),
    suppliers: pack.suppliers.map((s) =>
      String(s.description ?? '').startsWith('Oferta identificada en el directorio') &&
      Array.isArray(s.category_ids)
        ? {
            ...s,
            description:
              'Directory listing: ' + s.category_ids.map((id) => names.get(id)).join(', ') + '.',
          }
        : s,
    ),
  };
}
