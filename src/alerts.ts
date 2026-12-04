import type {Travel} from './travel.ts';
import {paymentCalendar} from './reservations.ts';
import {needsReview, type Service} from './services.ts';
import type {Task} from './followup.ts';
export type Alert = {
  id: string;
  tripId: string | null;
  customerId: string;
  kind: 'payment' | 'service' | 'task';
  title: string;
  due: string;
  severity: 'high' | 'normal';
};
export type AlertReceipt = {id: string; read: boolean; snoozeUntil: string | null};
export function deriveAlerts(
  travel: Travel,
  services: Service[],
  tasks: Task[],
  today: string,
  days = 14,
): Alert[] {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(today) ||
    !Number.isFinite(Date.parse(today)) ||
    new Date(today).toISOString().slice(0, 10) !== today ||
    !Number.isInteger(days) ||
    days < 0 ||
    days > 90
  )
    throw Error('Invalid alert window.');
  const limit = new Date(Date.parse(today) + days * 86400000).toISOString().slice(0, 10);
  const rows: Alert[] = [];
  for (const p of paymentCalendar(travel, today).filter(
    (p) => p.outstanding > 0 && p.due <= limit,
  )) {
    const t = travel.trips.find((t) => t.id === p.tripId);
    if (t)
      rows.push({
        id: 'payment:' + p.bookingId + ':' + p.label,
        tripId: t.id,
        customerId: t.customerId,
        kind: 'payment',
        title: p.title + ' · ' + p.label + ' · EUR ' + (p.outstanding / 100).toFixed(2),
        due: p.due,
        severity: p.due < today ? 'high' : 'normal',
      });
  }
  for (const s of services.filter(
    (s) => ['planned', 'reserved'].includes(s.status) && s.deadline <= limit,
  )) {
    const t = travel.trips.find((t) => t.id === s.tripId);
    if (t)
      rows.push({
        id: 'service:' + s.id,
        tripId: t.id,
        customerId: t.customerId,
        kind: 'service',
        title: 'Confirm ' + s.title,
        due: s.deadline,
        severity: s.deadline < today ? 'high' : 'normal',
      });
  }
  // Evidence superseded by a booking or reference change: the confirmation must be reviewed again.
  for (const s of services.filter(needsReview)) {
    const t = travel.trips.find((t) => t.id === s.tripId);
    if (t)
      rows.push({
        id: 'service-review:' + s.id,
        tripId: t.id,
        customerId: t.customerId,
        kind: 'service',
        title: 'Review confirmation for ' + s.title,
        due: today,
        severity: 'high',
      });
  }
  for (const t of tasks.filter((t) => !t.done && t.due <= limit))
    rows.push({
      id: 'task:' + t.id,
      tripId: t.tripId,
      customerId: t.customerId,
      kind: 'task',
      title: t.title,
      due: t.due,
      severity: t.priority === 'high' || t.due < today ? 'high' : 'normal',
    });
  return rows.sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
}
export function recordAlert(
  rows: AlertReceipt[],
  id: string,
  patch: Partial<Omit<AlertReceipt, 'id'>>,
): AlertReceipt[] {
  const old = rows.find((r) => r.id === id) ?? {id, read: false, snoozeUntil: null};
  return [...rows.filter((r) => r.id !== id), {...old, ...patch}];
}
