import {useState} from 'react';
import {localDate} from '../src/dates.ts';
import {deriveAlerts, recordAlert} from '../src/alerts.ts';
import {completeTask} from '../src/followup.ts';
import {addDays} from '../src/dates.ts';
import {NextAction} from './next-action.tsx';
import {travelOf, type AppWorkspace} from './workspace.ts';
import {eventRoute, type Navigate} from './app/route.ts';
const today = () => localDate();
export function Alerts({
  state,
  change,
  go,
}: {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
  go: Navigate;
}) {
  const travel = travelOf(state),
    [date, setDate] = useState(today()),
    [filter, setFilter] = useState('active'),
    [kind, setKind] = useState('all');
  const all = deriveAlerts(travel, state.services ?? [], state.tasks ?? [], date || today()),
    receipts = state.alertReceipts ?? [];
  const rows = all.filter((a) => {
    const r = receipts.find((r) => r.id === a.id),
      snoozed = !!r?.snoozeUntil && r.snoozeUntil > (date || today());
    return (
      (kind === 'all' || a.kind === kind) &&
      (filter === 'all' ||
        (filter === 'snoozed' && snoozed) ||
        (filter === 'unread' && !r?.read && !snoozed) ||
        (filter === 'active' && !snoozed))
    );
  });
  return (
    <>
      <div className="heading">
        <p>ATLAS · ATTENTION CENTER</p>
        <h1 tabIndex={-1}>Alerts & deadlines</h1>
        <div>
          Derived from the local payment schedule (one alert per installment), service confirmation
          deadlines and tasks, on the reference date you choose (local calendar day). Reading or
          snoozing an alert does not resolve its source.
        </div>
      </div>
      <section className="panel">
        <h2>Requires attention</h2>
        <div className="fields">
          <label>
            Alert reference date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Alert status
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="active">Active</option>
              <option value="unread">Unread</option>
              <option value="snoozed">Snoozed</option>
              <option value="all">All</option>
            </select>
          </label>
          <label>
            Alert type
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="all">All</option>
              <option value="payment">Payments</option>
              <option value="service">Services</option>
              <option value="task">Tasks</option>
            </select>
          </label>
        </div>
        <p>
          {all.length} source alerts through the next 14 days ·{' '}
          {all.filter((a) => a.severity === 'high').length} high priority.
        </p>
        {rows.map((a) => {
          const receipt = receipts.find((r) => r.id === a.id);
          return (
            <div className="customer-trip" key={a.id}>
              <div>
                <strong>{a.title}</strong>
                <small>
                  {a.kind} · {a.due} · {a.severity} · {receipt?.read ? 'Read' : 'Unread'} ·{' '}
                  {travel.customers.find((c) => c.id === a.customerId)?.name}
                </small>
                {receipt?.snoozeUntil && <small>Snoozed until {receipt.snoozeUntil}</small>}
              </div>
              <div className="rule-actions">
                <button className="secondary" onClick={() => go(eventRoute(a))}>
                  Open source
                </button>
                {a.kind === 'task' && (
                  <button
                    className="secondary"
                    onClick={() =>
                      void change((s) => ({
                        ...s,
                        tasks: completeTask(
                          s.tasks ?? [],
                          a.id.slice(5),
                          true,
                          new Date().toISOString(),
                        ),
                      }))
                    }
                  >
                    Complete task
                  </button>
                )}
                <NextAction alert={a} reference={date || today()} change={change} />
                <button
                  className="secondary"
                  onClick={() =>
                    void change((s) => ({
                      ...s,
                      alertReceipts: recordAlert(s.alertReceipts ?? [], a.id, {
                        read: !receipt?.read,
                      }),
                    }))
                  }
                >
                  {receipt?.read ? 'Mark unread' : 'Mark read'}
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    void change((s) => ({
                      ...s,
                      alertReceipts: recordAlert(s.alertReceipts ?? [], a.id, {
                        snoozeUntil: receipt?.snoozeUntil ? null : addDays(date || today(), 1),
                      }),
                    }))
                  }
                >
                  {receipt?.snoozeUntil ? 'Clear snooze' : 'Snooze one day'}
                </button>
              </div>
            </div>
          );
        })}
        {!rows.length && <p>No matching alerts.</p>}
        <p>
          Alerts disappear when the related payment is fulfilled, service confirmed or task
          completed. No external notifications or scheduled execution.
        </p>
      </section>
    </>
  );
}
