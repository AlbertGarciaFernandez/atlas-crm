export const modules = [
  'overview',
  'customers',
  'inquiries',
  'intake',
  'sales',
  'archive',
  'tasks',
  'communications',
  'campaigns',
  'agency-automation',
  'alerts',
  'calendar',
  'trips',
  'bookings',
  'portal',
  'analytics',
  'commission-ledger',
  'suppliers',
  'documents',
  'pricing',
  'commercial',
  'proposals',
  'copilot',
  'rules',
  'automation',
  'reminders',
  'settings',
] as const;
export type Page = (typeof modules)[number];
const panels = [
  'overview',
  'travelers',
  'sourcing',
  'quotes',
  'reservations',
  'itinerary',
  'documents',
  'commissions',
  'guide',
  'publication',
  'copilot',
  'activity',
] as const;
export type TripPanel = (typeof panels)[number];
export type Source =
  | {kind: 'service' | 'booking' | 'task'; id: string}
  | {kind: 'payment'; id: string; installment: string};
export type TripRoute = {module: 'trips'; entityId: string; panel: TripPanel; source?: Source};
export type Route =
  | {module: Page; entityId?: undefined; source?: undefined}
  | TripRoute
  | {module: 'portal'; entityId: string; source?: undefined}
  | {module: 'tasks'; entityId?: undefined; source: Source & {kind: 'task'}};
export type Navigate = (route: Route) => void;

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
// App/legacy write UUIDs; only the built-in records have short identifiers.
const tripId = (id: string) =>
  uuid.test(id) || /^t\d{1,8}$/.test(id) || /^sample-t-[a-z]{1,30}$/.test(id);
const bookingId = (id: string) => uuid.test(id) || /^b[1-4]$/.test(id);
const installmentId = (value: string) => /^(deposit|balance(?:-[1-9]\d?)?)$/.test(value);
function sourceId(kind: Source['kind'], id: string) {
  if (uuid.test(id)) return true;
  if (kind === 'payment' || kind === 'booking') return bookingId(id);
  if (kind !== 'task') return false;
  const [prefix, type, record, label, ...rest] = id.split(':');
  if (prefix !== 'auto' || rest.length) return false;
  if (type === 'service' || type === 'inquiry')
    return label === undefined && uuid.test(record ?? '');
  return (
    type === 'payment' && bookingId(record ?? '') && installmentId(installmentToken(label ?? ''))
  );
}
const has = <T extends string>(values: readonly T[], value: string): value is T =>
  values.some((v) => v === value);
const task = (id: string) => ({kind: 'task', id}) as const;

export function parseRoute(hash: string): Route | null {
  if (!hash || hash === '#main') return {module: 'overview'};
  if (!hash.startsWith('#/')) return null;
  const parts = hash.slice(2).split('/'),
    [module, id, panel, kind, source, installment] = parts;
  if (!has(modules, module)) return null;
  if (parts.length === 1) return {module};
  const unescape = (value: string) => {
    try {
      return decodeURIComponent(value);
    } catch {
      return '';
    }
  };
  if (
    module === 'tasks' &&
    id === 'task' &&
    parts.length === 3 &&
    sourceId('task', unescape(panel))
  )
    return {module, source: task(unescape(panel))};
  if (!tripId(id)) return null;
  if (module === 'portal' && parts.length === 2) return {module, entityId: id};
  if (module !== 'trips') return null;
  if (parts.length === 2) return {module, entityId: id, panel: 'overview'};
  if (!has(panels, panel)) return null;
  if (parts.length === 3) return {module, entityId: id, panel};
  if (
    panel === 'activity' &&
    kind === 'task' &&
    parts.length === 5 &&
    sourceId(kind, unescape(source))
  )
    return {module, entityId: id, panel, source: task(unescape(source))};
  if (panel === 'reservations') {
    if ((kind === 'service' || kind === 'booking') && parts.length === 5 && sourceId(kind, source))
      return {module, entityId: id, panel, source: {kind, id: source}};
    if (
      kind === 'payment' &&
      parts.length === 6 &&
      sourceId(kind, source) &&
      installmentId(installment)
    )
      return {module, entityId: id, panel, source: {kind, id: source, installment}};
  }
  return null;
}

export function routeHash(route: Route): string {
  const base = '#/' + route.module;
  if (route.entityId && !tripId(route.entityId)) return base;
  const panel = route.module === 'trips' && route.entityId ? '/' + route.panel : '';
  const prefix = base + (route.entityId ? '/' + route.entityId : '') + panel;
  const s = route.source;
  if (!s || !sourceId(s.kind, s.id)) return prefix;
  const hash =
    prefix + '/' + (s.kind === 'task' ? 'task/' + encodeURIComponent(s.id) : sourceKey(s));
  return parseRoute(hash) ? hash : prefix;
}

export function sourceKey(source: Source) {
  return `${source.kind}/${source.id}${source.kind === 'payment' ? '/' + source.installment : ''}`;
}
export function installmentToken(label: string) {
  return label.toLowerCase().replace(' ', '-');
}

// Alert/calendar IDs carry source identity, never use their display titles or dates.
export function eventRoute(event: {
  kind: 'departure' | 'return' | 'task' | 'service' | 'payment';
  tripId: string | null;
  id: string;
}): Route {
  const key = event.id.slice(event.id.indexOf(':') + 1);
  if (event.kind === 'task') {
    const source = task(key);
    return event.tripId
      ? {module: 'trips', entityId: event.tripId, panel: 'activity', source}
      : {module: 'tasks', source};
  }
  if (!event.tripId) return {module: 'trips'};
  const trip = (panel: TripPanel, source?: Source): TripRoute => ({
    module: 'trips',
    entityId: event.tripId!,
    panel,
    ...(source ? {source} : {}),
  });
  if (event.kind === 'service') return trip('reservations', {kind: 'service', id: key});
  if (event.kind === 'payment') {
    const separator = key.lastIndexOf(':');
    return trip('reservations', {
      kind: 'payment',
      id: key.slice(0, separator),
      installment: installmentToken(key.slice(separator + 1)),
    });
  }
  return trip('overview');
}
