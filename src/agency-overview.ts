// MOD-01 · The agency at a glance, derived only from stored records on the agency's local calendar day.
// Every figure states its rule (`rule`) so the screen can show how it was counted, and every list entry
// carries the record it came from, so a click lands on records that add up to the figure.
import {agencyCalendar, type CalendarEntry} from './agency-queue.ts';
import {deriveAlerts, type Alert, type AlertReceipt} from './alerts.ts';
import {commissionRows, type CommissionRecord, type EstimateLink} from './commission-ledger.ts';
import {addDays} from './dates.ts';
import type {Task} from './followup.ts';
import {paymentCalendar} from './reservations.ts';
import {isArchived, stages, type Lead, type Stage} from './sales.ts';
import type {Service} from './services.ts';
import {tripActivity, type TripActivityEntry, type TripActivitySource} from './trip-activity.ts';
import {tripStatus, type TripStatus} from './trip-status.ts';
import type {Travel} from './travel.ts';

export type OverviewSource = TripActivitySource & {
  travel: Travel;
  leads?: Lead[];
  services?: Service[];
  tasks?: Task[];
  commercialLinks?: EstimateLink[];
  commissionLedger?: CommissionRecord[];
  alertReceipts?: AlertReceipt[];
};
export type OverviewKpi = {
  key: 'inquiries' | 'pipeline' | 'departures' | 'balances' | 'commission' | 'tasks';
  label: string;
  /** Amounts in cents when `money`, otherwise a count. */
  value: number;
  money: boolean;
  detail: string;
  /** Second figure that needs action (overdue amount or count); 0 when nothing is late. */
  late: number;
  rule: string;
};
export type Departure = {
  tripId: string;
  destination: string;
  customerName: string;
  start: string;
  end: string;
  status: TripStatus;
  /** null when the trip has no booking yet. */
  outstandingCents: number | null;
};
export type StageRow = {stage: Stage; count: number; budgetCents: number};
export type OverviewActivity = TripActivityEntry & {tripId: string; destination: string};
export type AgencyOverview = {
  today: string;
  kpis: OverviewKpi[];
  attention: Alert[];
  departures: Departure[];
  pipeline: StageRow[];
  activity: OverviewActivity[];
  /** Next 14 days, only days with something open on them. */
  calendar: {date: string; entries: CalendarEntry[]}[];
};

const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);

export function agencyOverview(src: OverviewSource, today: string): AgencyOverview {
  const {travel} = src,
    leads = (src.leads ?? []).filter((l) => !isArchived(l)),
    services = src.services ?? [],
    tasks = src.tasks ?? [];
  const customer = (id: string) => travel.customers.find((c) => c.id === id)?.name ?? 'Customer';
  const in30 = addDays(today, 30),
    weekAgo = addDays(today, -7);

  const fresh = leads.filter((l) => l.stage === 'new');
  const open = leads.filter((l) => l.stage === 'qualified' || l.stage === 'proposal');
  const statusOf = (tripId: string) => {
    const trip = travel.trips.find((t) => t.id === tripId)!;
    return tripStatus(trip, travel, services, today).status;
  };
  const outstandingOf = (tripId: string) =>
    sum(travel.bookings.filter((b) => b.tripId === tripId).map((b) => b.total - b.paid));
  const soon = travel.trips
    .filter((t) => t.start >= today && t.start <= in30 && statusOf(t.id) !== 'cancelled')
    .sort((a, b) => a.start.localeCompare(b.start));
  const balance = sum(travel.bookings.map((b) => b.total - b.paid)),
    overdueBalance = sum(
      paymentCalendar(travel, today)
        .filter((p) => p.outstanding > 0 && p.due < today)
        .map((p) => p.outstanding),
    );
  const commission = commissionRows(
    travel,
    src.commercialLinks ?? [],
    src.commissionLedger ?? [],
  ).filter((r) => r.outstanding !== null && r.outstanding > 0);
  const openTasks = tasks.filter((t) => !t.done);

  const kpis: OverviewKpi[] = [
    {
      key: 'inquiries',
      label: 'New inquiries',
      value: fresh.length,
      money: false,
      detail: `${fresh.filter((l) => (l.receivedAt ?? '') >= weekAgo).length} received in the last 7 days`,
      late: 0,
      rule: 'Inquiries in the New stage, archived ones excluded.',
    },
    {
      key: 'pipeline',
      label: 'Open pipeline',
      value: sum(open.map((l) => l.budgetCents)),
      money: true,
      detail: `${open.length} opportunities qualified or quoted`,
      late: 0,
      rule: 'Sum of customer budgets of inquiries in Qualified or Proposal. Budgets, not quotes.',
    },
    {
      key: 'departures',
      label: 'Departures in 30 days',
      value: soon.length,
      money: false,
      detail: soon.length ? `Next: ${soon[0].destination} on ${soon[0].start}` : 'None scheduled',
      late: 0,
      rule: 'Trips starting today or in the next 30 days, cancelled trips excluded.',
    },
    {
      key: 'balances',
      label: 'Customer balances due',
      value: balance,
      money: true,
      detail: 'Booking value not yet collected',
      late: overdueBalance,
      rule: 'Booking totals minus payments recorded. Overdue: installments past their due date.',
    },
    {
      key: 'commission',
      label: 'Commission to collect',
      value: sum(commission.map((r) => r.outstanding!)),
      money: true,
      detail: `${commission.length} confirmed commissions not fully received`,
      late: sum(
        commission.filter((r) => r.expectedAt && r.expectedAt < today).map((r) => r.outstanding!),
      ),
      rule: 'Supplier-confirmed net commission minus receipts. Estimates are not counted. Overdue: past the expected date.',
    },
    {
      key: 'tasks',
      label: 'Open tasks',
      value: openTasks.length,
      money: false,
      detail: `${openTasks.filter((t) => t.due === today).length} due today`,
      late: openTasks.filter((t) => t.due < today).length,
      rule: 'Tasks not completed. Overdue: due date before today.',
    },
  ];

  const departures: Departure[] = travel.trips
    .filter((t) => t.end >= today && statusOf(t.id) !== 'cancelled')
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 6)
    .map((t) => ({
      tripId: t.id,
      destination: t.destination,
      customerName: customer(t.customerId),
      start: t.start,
      end: t.end,
      status: statusOf(t.id),
      outstandingCents: travel.bookings.some((b) => b.tripId === t.id) ? outstandingOf(t.id) : null,
    }));

  const pipeline: StageRow[] = stages.map((stage) => {
    const rows = leads.filter((l) => l.stage === stage);
    return {stage, count: rows.length, budgetCents: sum(rows.map((l) => l.budgetCents))};
  });

  const activity: OverviewActivity[] = travel.trips
    .flatMap((t) =>
      tripActivity(src, t.id).map((e) => ({...e, tripId: t.id, destination: t.destination})),
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 8);

  const until = addDays(today, 13);
  const upcoming = agencyCalendar(travel, services, tasks, today).filter(
    (e) =>
      e.date >= today &&
      e.date <= until &&
      (e.kind === 'payment'
        ? e.status !== 'paid'
        : e.kind === 'task'
          ? e.status === 'open'
          : e.kind !== 'service' || e.status === 'planned' || e.status === 'reserved'),
  );
  const calendar = [...new Set(upcoming.map((e) => e.date))]
    .sort()
    .map((date) => ({date, entries: upcoming.filter((e) => e.date === date)}));

  return {
    today,
    calendar,
    kpis,
    // Snoozed alerts stay hidden until their date, as in Alerts & deadlines.
    attention: deriveAlerts(travel, services, tasks, today).filter(
      (a) =>
        !src.alertReceipts?.some((r) => r.id === a.id && r.snoozeUntil && r.snoozeUntil > today),
    ),
    departures,
    pipeline,
    activity,
  };
}
