// MOD-06 · One calendar of departures, returns, payments, service deadlines and tasks, as a month or week
// grid with the same events listed underneath. Picking a day narrows the list to it.
import {useState} from 'react';
import {agencyCalendar} from '../src/agency-queue.ts';
import {calendarRange, gridDays, shiftDate, type CalendarView} from '../src/calendar-range.ts';
import {localDate} from '../src/dates.ts';
import {eventRoute, type Navigate} from './app/route.ts';
import {useStoredState} from './ui/stored-state.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';

const kinds = ['departure', 'return', 'payment', 'service', 'task'] as const;
const label = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day + 'T12:00:00').toLocaleDateString('en-GB', options);

export function AgencyCalendar({state, go}: {state: AppWorkspace; go: Navigate}) {
  const today = localDate();
  const [date, setDate] = useState(today),
    [view, setView] = useStoredState<CalendarView>('calendar-view', 'month'),
    [kind, setKind] = useStoredState('calendar-kind', 'all'),
    [day, setDay] = useState('');
  const ref = date || today,
    {start, end} = calendarRange(view, ref);
  const events = agencyCalendar(
    travelOf(state),
    state.services ?? [],
    state.tasks ?? [],
    today,
  ).filter((r) => kind === 'all' || r.kind === kind);
  const picked = day >= start && day <= end ? day : '';
  const rows = events.filter((r) =>
    picked ? r.date === picked : r.date >= start && r.date <= end,
  );
  const move = (to: string) => {
    setDate(to);
    setDay('');
  };
  return (
    <>
      <div className="heading">
        <h1 tabIndex={-1}>Agency calendar</h1>
        <p>One derived view of travel dates, payment deadlines, services and tasks.</p>
      </div>
      <section className="panel">
        <div className="fields">
          <label>
            Calendar date
            <input type="date" value={date} onChange={(e) => move(e.target.value)} />
          </label>
          <label>
            Calendar range
            <select
              aria-label="Calendar range"
              value={view}
              onChange={(e) => setView(e.target.value as CalendarView)}
            >
              <option value="month">Month</option>
              <option value="week">Week</option>
              <option value="day">Day</option>
            </select>
          </label>
          <label>
            Event type
            <select aria-label="Event type" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="all">All</option>
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="actions">
          <button
            type="button"
            className="secondary"
            onClick={() => move(shiftDate(view, ref, -1))}
          >
            Previous {view}
          </button>
          <button type="button" className="secondary" onClick={() => move(today)}>
            Today
          </button>
          <button type="button" className="secondary" onClick={() => move(shiftDate(view, ref, 1))}>
            Next {view}
          </button>
        </div>
        <h2>
          {view === 'month' ? label(start, {month: 'long', year: 'numeric'}) : `${start} to ${end}`}
        </h2>
        {view !== 'day' && (
          <ol className="calendar-grid" aria-label="Calendar days">
            {gridDays(view, ref).map((d) => {
              const inDay = events.filter((r) => r.date === d),
                outside = d < start || d > end;
              return (
                <li key={d} className={outside ? 'outside' : inDay.length ? undefined : 'quiet'}>
                  {!outside && (
                    <button
                      type="button"
                      className="calendar-day"
                      aria-pressed={picked === d}
                      aria-current={d === today ? 'date' : undefined}
                      aria-label={`${label(d, {day: 'numeric', month: 'long'})}, ${inDay.length} events`}
                      onClick={() => setDay(picked === d ? '' : d)}
                    >
                      <span className="cell-note">
                        {label(d, {weekday: 'short', day: 'numeric'})}
                      </span>
                      {inDay.slice(0, view === 'week' ? 8 : 3).map((r) => (
                        <span key={r.id} className={'calendar-chip chip-' + r.kind}>
                          {r.title}
                        </span>
                      ))}
                      {view === 'month' && inDay.length > 3 && (
                        <span className="cell-note">+{inDay.length - 3} more</span>
                      )}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>
      <section className="panel" aria-label="Agenda">
        <h2>{picked ? `Agenda for ${picked}` : 'Agenda'}</h2>
        {picked && (
          <button type="button" className="link-button" onClick={() => setDay('')}>
            Show the whole {view}
          </button>
        )}
        {rows.map((r) => (
          <div className="customer-trip" key={r.id}>
            <div>
              <strong>
                {r.date} · {r.title}
              </strong>
              <small>
                {r.kind} · {r.status}
              </small>
            </div>
            <button className="secondary" onClick={() => go(eventRoute(r))}>
              {r.tripId ? 'Open travel file' : 'Open task'}
            </button>
          </div>
        ))}
        {!rows.length && <p>No events in this range.</p>}
      </section>
    </>
  );
}
