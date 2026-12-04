// MOD-03 · Travel file header: the derived status (same rule as the trip list), the booking balance and the
// most urgent open alert of this trip, with a link to the panel where it is handled. Nothing here is stored.
import {localDate} from '../../../src/dates.ts';
import {tripHeader, tripStatusLabel} from '../../../src/trip-status.ts';
import type {Trip} from '../../../src/travel.ts';
import type {Navigate, TripPanel} from '../../app/route.ts';
import {travelOf, type AppWorkspace} from '../../workspace.ts';

const money = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
const alertPanel: Record<'payment' | 'service' | 'task', TripPanel> = {
  payment: 'reservations',
  service: 'reservations',
  task: 'activity',
};

export function TripFileHeader({state, trip, go}: {state: AppWorkspace; trip: Trip; go: Navigate}) {
  const today = localDate();
  const h = tripHeader(trip, travelOf(state), state.services ?? [], state.tasks ?? [], today);
  const a = h.nextAlert;
  return (
    <dl className="trip-file-header" aria-label="Travel file status">
      <div>
        <dt>Status</dt>
        <dd>
          <strong className={'trip-status trip-status-' + h.status}>
            {tripStatusLabel[h.status]}
          </strong>{' '}
          <small>{h.reason}</small>
        </dd>
      </div>
      <div>
        <dt>Balance</dt>
        <dd>
          {h.totalCents === 0
            ? 'No booking recorded'
            : h.outstandingCents === 0
              ? `Paid in full · ${money(h.totalCents)}`
              : `${money(h.outstandingCents)} outstanding of ${money(h.totalCents)}`}
        </dd>
      </div>
      <div>
        <dt>Next alert</dt>
        <dd>
          {a ? (
            <>
              <span className={a.severity === 'high' ? 'alert-high' : undefined}>
                {a.title} · {a.due < today ? 'overdue since' : 'due'} {a.due}
              </span>{' '}
              {h.alertCount > 1 && <small>(+{h.alertCount - 1} more)</small>}{' '}
              <button
                type="button"
                className="link-button"
                onClick={() => go({module: 'trips', entityId: trip.id, panel: alertPanel[a.kind]})}
              >
                {a.kind === 'task' ? 'Open activity' : 'Open reservations & payments'}
              </button>
            </>
          ) : (
            'None in the next 14 days'
          )}
        </dd>
      </div>
    </dl>
  );
}
