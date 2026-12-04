import {TripFileList} from './features/trips/TripFileList.tsx';
import {TripFileHeader} from './features/trips/TripFileHeader.tsx';
import {TripActivity} from './features/trips/TripActivity.tsx';
import {createQuote} from '../src/application/quotes.ts';
import {QuoteLeadPicker, leadChoiceFrom} from './quote-lead.tsx';
import {TripCopilot} from './trip-copilot.tsx';
import {GuideBuilder, ClientPublication, ClientSheet} from './client-experience.tsx';
import {FileTabs} from './file-tabs.tsx';
import {CommissionLedger} from './commission-ledger.tsx';
import {Services} from './services.tsx';
import {TripDocuments} from './trip-documents.tsx';

import {Tasks} from './followup.tsx';
import {TripFile} from './reservations.tsx';
import {TripSourcing} from './sourcing.tsx';
import {useState, type FormEvent, type ReactNode} from 'react';
import {
  addTrip,
  addItem,
  editItem,
  removeItem,
  itemStatus,
  itineraryDays,
  travelerView,
  type Travel,
  type Trip,
  type Item,
} from '../src/travel.ts';
import type {Service} from '../src/services.ts';
const statusText = {
  suggested: 'Suggestion (not booked)',
  planned: 'Planned activity',
  confirmed: 'Confirmed service',
  cancelled: 'Linked service cancelled',
} as const;
import {Icon} from './icons.tsx';
import {travelOf, type AppWorkspace} from './workspace.ts';
import {type Navigate, type Route, type TripPanel} from './app/route.ts';
type Props = {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
  portal?: boolean;
  route: Route;
  go: Navigate;
};
const money = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
const formatDate = (day: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(day + 'T00:00:00Z'));
const duration = (t: Trip) => Math.round((Date.parse(t.end) - Date.parse(t.start)) / 86400000) + 1;
function Section({title, children}: {title: string; children: ReactNode}) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
/** traveler: preview for the traveler, which never shows internal notes. */
function Timeline({
  travel,
  trip,
  edit,
  remove,
  services = [],
  traveler = false,
}: {
  travel: Travel;
  trip: Trip;
  edit?: (i: Item) => void;
  remove?: (i: Item) => void;
  services?: Service[];
  traveler?: boolean;
}) {
  const days = itineraryDays(travel, trip.id);
  return days.length ? (
    <>
      {traveler && days.length > 1 && (
        <div className="actions" role="group" aria-label="Jump to day">
          {days.map((d) => (
            <button
              key={d.date}
              type="button"
              className="secondary"
              onClick={() => {
                const el = document.getElementById('day-' + d.date);
                el?.scrollIntoView({block: 'start'});
                el?.focus();
              }}
            >
              Day {d.dayNumber}
            </button>
          ))}
        </div>
      )}
      <ol className="journey-timeline">
        {days.map((d) => (
          <li key={d.date} id={traveler ? 'day-' + d.date : undefined} tabIndex={-1}>
            <div className="timeline-day">
              <span>DAY {d.dayNumber}</span>
              <strong>{formatDate(d.date)}</strong>
            </div>
            <ul>
              {d.items.map((i) => (
                <li key={i.id} className="timeline-activity">
                  <span className="activity-icon">
                    <Icon name="trips" />
                  </span>
                  <div>
                    <strong>{i.title}</strong>
                    <small>
                      {i.details?.time ? i.details.time + ' local time · ' : ''}
                      {statusText[itemStatus(i, services)]}
                      {!traveler &&
                        i.serviceId &&
                        ' · ' +
                          (services.find((s) => s.id === i.serviceId)?.title ?? 'service removed')}
                    </small>
                    {i.details?.location && (
                      <p>
                        {i.details.location}{' '}
                        <a
                          href={
                            'https://www.google.com/maps/search/?api=1&query=' +
                            encodeURIComponent(i.details.location)
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open map
                        </a>
                      </p>
                    )}
                    {i.details?.transport && <p>Transport: {i.details.transport}</p>}
                    {i.details?.notes && <p>{i.details.notes}</p>}
                    {!traveler && i.details?.internalNote && (
                      <p className="small-note">Internal note: {i.details.internalNote}</p>
                    )}
                  </div>
                  {edit && remove && (
                    <div className="activity-actions">
                      <button
                        className="secondary"
                        aria-label={'Edit ' + i.title}
                        onClick={() => edit(i)}
                      >
                        Edit
                      </button>
                      <button
                        className="secondary"
                        aria-label={'Remove ' + i.title}
                        onClick={() => remove(i)}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </>
  ) : (
    <div className="empty-journey">
      <Icon name="trips" size={28} />
      <strong>No planned activities yet</strong>
      <p>Only saved activities appear here; dates without plans remain open.</p>
    </div>
  );
}
export function Journeys(props: Props) {
  const trips = travelOf(props.state).trips;
  // Resolve links against the same trip list the picker shows, including the sample fallback.
  const trip = props.route.entityId ? trips.find((x) => x.id === props.route.entityId) : trips[0];
  return <JourneyScreen key={trip?.id ?? 'missing'} {...props} trip={trip} />;
}
function JourneyScreen({state, change, portal = false, route, go, trip}: Props & {trip?: Trip}) {
  const t = travelOf(state),
    [editing, setEditing] = useState<Item | null>(null),
    [busy, setBusy] = useState(false),
    [creating, setCreating] = useState(false),
    [publishedOnly, setPublishedOnly] = useState(false);
  const panel = route.module === 'trips' && route.entityId ? route.panel : 'overview';
  const selectTrip = (id: string) =>
    go(
      portal
        ? {module: 'portal', entityId: id}
        : {module: 'trips', entityId: id, panel: 'overview'},
    );
  const view = trip ? travelerView(t, trip.id) : null;
  const packet = state.clientPackets?.find((p) => p.tripId === trip?.id && !p.revoked);
  const bookings = view?.bookings ?? [],
    total = bookings.reduce((n, b) => n + b.total, 0),
    paid = bookings.reduce((n, b) => n + b.paid, 0);
  const proposals = (state.proposals ?? []).filter((p) => p.tripId === trip?.id);
  const travelNotes = (
    <Section title="Travel notes">
      <p>
        Activities marked planned are not confirmed yet. Your travel agent confirms tickets and
        reservations before departure.
      </p>
    </Section>
  );
  function bookingSummary(outstanding: number) {
    return (
      <Section title="Booking summary">
        <div className="payment-summary">
          <small>Collected</small>
          <strong>
            {money(paid)} / {money(total)}
          </strong>
          <progress aria-label="Paid booking amount" value={paid} max={total || 1} />
          <p>
            {outstanding === 0 ? 'No outstanding balance' : money(outstanding) + ' outstanding'}
          </p>
        </div>
        <div className="booking-cards">
          {bookings.map((b, i) => (
            <div key={i}>
              <strong>{b.title}</strong>
              <small>
                Total {money(b.total)} · Paid {money(b.paid)}
              </small>
              <span className={b.paid === b.total ? 'booking-status paid' : 'booking-status'}>
                {b.paid === b.total ? 'Paid in full' : 'Balance due'}
              </span>
            </div>
          ))}
          {!bookings.length && <p>No bookings yet.</p>}
        </div>
      </Section>
    );
  }
  async function draft(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!trip) return;
    const form = e.currentTarget,
      f = new FormData(form);
    setBusy(true);
    try {
      if (
        await change((s) => {
          return {
            ...s,
            ...createQuote(
              s,
              travelOf(s),
              {
                kind: 'quick',
                id: crypto.randomUUID(),
                tripId: trip.id,
                title: String(f.get('title')),
                amount: String(f.get('amount')),
              },
              leadChoiceFrom(f),
            ),
          };
        })
      )
        form.reset();
    } finally {
      setBusy(false);
    }
  }
  const mutate = async (fn: (v: Travel) => Travel) => {
    setBusy(true);
    try {
      return await change((s) => ({...s, travel: fn(travelOf(s))}));
    } finally {
      setBusy(false);
    }
  };
  async function newTrip(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      g = (k: string) => String(f.get(k) ?? ''),
      id = crypto.randomUUID();
    if (
      await mutate((s) => addTrip(s, id, g('customer'), g('destination'), g('start'), g('end')))
    ) {
      setCreating(false);
      selectTrip(id);
    }
  }
  async function activity(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!trip) return;
    const form = e.currentTarget,
      f = new FormData(form),
      day = String(f.get('date')),
      title = String(f.get('title')),
      id = trip.id,
      details = {
        time: String(f.get('time') ?? ''),
        location: String(f.get('location') ?? ''),
        transport: String(f.get('transport') ?? ''),
        notes: String(f.get('notes') ?? ''),
        internalNote: String(f.get('internalNote') ?? ''),
      };
    const current = editing;
    setBusy(true);
    try {
      if (
        await change((s) => {
          const link = {
            serviceId: String(f.get('serviceId') ?? '') || null,
            suggested: f.get('suggested') === 'on',
            services: s.services ?? [],
          };
          const v = travelOf(s);
          return {
            ...s,
            travel: current
              ? editItem(v, id, current.id, day, title, details, link)
              : addItem(v, crypto.randomUUID(), id, day, title, details, link),
          };
        })
      ) {
        setEditing(null);
        form.reset();
      }
    } finally {
      setBusy(false);
    }
  }
  if (route.entityId && !trip)
    return (
      <>
        <div className="heading">
          <h1 tabIndex={-1}>Travel file not found</h1>
          <div>This trip isn’t in the workspace saved in this browser.</div>
        </div>
        <button className="secondary" onClick={() => go({module: route.module})}>
          Back to trip list
        </button>
      </>
    );
  return (
    <div className={portal ? 'traveler-page' : 'journey-page'}>
      <div className="heading">
        <p>ATLAS · {portal ? 'TRAVELER EXPERIENCE' : 'JOURNEY PLANNER'}</p>
        <h1 tabIndex={-1}>{portal ? 'Traveler portal' : 'Trips & itineraries'}</h1>
        <div>
          {portal
            ? 'Read-only local preview. Not a secured or shareable customer portal.'
            : 'Plan journeys, manage activities and review booking balances in context.'}
        </div>
      </div>
      {!portal && (
        <div className="journey-toolbar">
          <div>
            <strong>{t.trips.length} journeys</strong>
            <small>Choose a trip to view its itinerary</small>
          </div>
          <button onClick={() => setCreating((v) => !v)}>
            {creating ? 'Close new trip' : 'Create trip'}
          </button>
        </div>
      )}
      {!portal && creating && (
        <Section title="Plan a trip">
          <form className="fields" onSubmit={newTrip}>
            <label>
              Customer
              <select aria-label="Customer" name="customer" required defaultValue="">
                <option value="">Select…</option>
                {t.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Destination
              <input name="destination" required maxLength={180} />
            </label>
            <label>
              Start
              <input name="start" type="date" required />
            </label>
            <label>
              End
              <input name="end" type="date" required />
            </label>
            <button disabled={busy}>Save trip</button>
          </form>
        </Section>
      )}
      {/* The list belongs to the Trips route without a selected file ("Back to trip list"). */}
      {!portal && !route.entityId && <TripFileList state={state} />}
      <div className="journey-picker">
        <label>
          Trip
          <select
            aria-label="Trip"
            value={trip?.id ?? ''}
            onChange={(e) => selectTrip(e.target.value)}
            disabled={busy}
          >
            {t.trips.length ? (
              t.trips.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.destination} · {x.start}
                </option>
              ))
            ) : (
              <option value="">No trips</option>
            )}
          </select>
        </label>
        {route.entityId && (
          <button className="secondary" onClick={() => go({module: route.module})}>
            Back to trip list
          </button>
        )}
        {portal && (
          <>
            <button className="secondary" onClick={() => setPublishedOnly((v) => !v)}>
              {publishedOnly ? 'Show internal draft preview' : 'Show approved local snapshot'}
            </button>
            {!publishedOnly && (
              <button className="secondary" onClick={() => window.print()} disabled={!trip}>
                Print itinerary
              </button>
            )}
          </>
        )}
      </div>
      {portal && publishedOnly ? (
        packet ? (
          <ClientSheet packet={packet} />
        ) : (
          <Section title="No approved local snapshot">
            <p>
              Publish a reviewed snapshot from this travel file first. This is not a private online
              portal.
            </p>
          </Section>
        )
      ) : trip && view ? (
        <>
          <section className="journey-hero">
            <div>
              <p className="eyebrow">{portal ? 'YOUR TRIP' : 'TRAVEL FILE'}</p>
              <h2 tabIndex={-1} data-route-detail={route.entityId ? '' : undefined}>
                {trip.destination}
              </h2>
              <p>
                {formatDate(trip.start)} to {formatDate(trip.end)} · {duration(trip)} days
              </p>
              {!portal && (
                <p>
                  {t.customers.find((c) => c.id === trip.customerId)?.name ?? 'Unknown customer'}
                </p>
              )}
              {!portal && <TripFileHeader state={state} trip={trip} go={go} />}
            </div>
            <div className="journey-hero-icon">
              <Icon name="globe" size={56} />
            </div>
          </section>
          <div className="journey-metrics">
            <div>
              <small>Planned activities</small>
              <strong>{view.items.length}</strong>
            </div>
            <div>
              <small>Booking value</small>
              <strong>{money(total)}</strong>
            </div>
            <div>
              <small>Outstanding</small>
              <strong>{money(view.outstanding)}</strong>
            </div>
          </div>
          {portal ? (
            <div className="journey-layout">
              <div>
                <Section title="Day-by-day itinerary">
                  <Timeline travel={t} trip={trip} services={state.services ?? []} traveler />
                </Section>
              </div>
              <div>
                {bookingSummary(view.outstanding)}
                {travelNotes}
              </div>
            </div>
          ) : (
            <FileTabs<TripPanel>
              label="Travel file"
              value={panel}
              onValueChange={(panel) => go({module: 'trips', entityId: trip.id, panel})}
              tabs={[
                {
                  id: 'overview',
                  group: 'Summary',
                  label: 'Overview',
                  content: (
                    <div className="journey-layout">
                      <div>{bookingSummary(view.outstanding)}</div>
                      <div>
                        <Section title="Create in this file">
                          <p className="small-note">
                            Each opens the panel of this file where the record is created.
                          </p>
                          <div className="actions">
                            {(
                              [
                                ['quotes', 'New quote'],
                                ['reservations', 'Record a payment'],
                                ['documents', 'Attach a document'],
                                ['itinerary', 'Add an activity'],
                              ] as const
                            ).map(([panel, label]) => (
                              <button
                                key={panel}
                                type="button"
                                className="secondary"
                                onClick={() => go({module: 'trips', entityId: trip.id, panel})}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </Section>
                        <Section title="Travel file overview">
                          <p>Customer: {t.customers.find((c) => c.id === trip.customerId)?.name}</p>
                          <p>
                            {proposals.filter((p) => !p.supersededBy).length} current quote(s) ·{' '}
                            {bookings.length} recorded booking(s)
                          </p>
                          <p>
                            {
                              (state.services ?? []).filter(
                                (s) =>
                                  s.tripId === trip.id &&
                                  ['planned', 'reserved'].includes(s.status),
                              ).length
                            }{' '}
                            service(s) awaiting confirmation
                          </p>
                          <p>
                            {
                              (state.tasks ?? []).filter((s) => s.tripId === trip.id && !s.done)
                                .length
                            }{' '}
                            open task(s)
                          </p>
                        </Section>
                        {travelNotes}
                      </div>
                    </div>
                  ),
                },
                {
                  id: 'sourcing',
                  group: 'Sales',
                  label: 'Suppliers',
                  content: <TripSourcing state={state} tripId={trip.id} change={change} />,
                },
                {
                  id: 'quotes',
                  group: 'Sales',
                  label: 'Quotes',
                  content: (
                    <>
                      <Section title="Quick proposal">
                        <p>
                          Save a one-total draft. Review, approve, revise and convert it in Detailed
                          quotes &amp; versions below.
                        </p>
                        <form className="fields" onSubmit={draft}>
                          <label>
                            Proposal description
                            <input name="title" required maxLength={180} />
                          </label>
                          <label>
                            Proposal EUR
                            <input name="amount" inputMode="decimal" required />
                          </label>
                          <QuoteLeadPicker state={state} tripId={trip.id} />
                          <button disabled={busy}>Create trip proposal</button>
                        </form>
                      </Section>
                      <TripFile state={state} trip={trip} change={change} section="quotes" />
                    </>
                  ),
                },
                {
                  id: 'travelers',
                  group: 'Operations',
                  label: 'Travelers',
                  content: (
                    <TripFile state={state} trip={trip} change={change} section="travelers" />
                  ),
                },
                {
                  id: 'reservations',
                  group: 'Operations',
                  label: 'Reservations & payments',
                  content: (
                    <>
                      <TripFile state={state} trip={trip} change={change} section="payments" />
                      <Services state={state} tripId={trip.id} change={change} />
                    </>
                  ),
                },
                {
                  id: 'itinerary',
                  group: 'Operations',
                  label: 'Itinerary',
                  content: (
                    <>
                      <Section title="Day-by-day itinerary">
                        <Timeline
                          travel={t}
                          trip={trip}
                          services={state.services ?? []}
                          edit={setEditing}
                          remove={(i) => {
                            if (!busy && confirm('Remove this planned activity?'))
                              void mutate((s) => removeItem(s, trip.id, i.id)).then((ok) => {
                                if (ok && editing?.id === i.id) setEditing(null);
                              });
                          }}
                        />
                      </Section>
                      <Section title={editing ? 'Edit planned activity' : 'Add planned activity'}>
                        <form
                          key={editing?.id ?? 'new'}
                          className="fields activity-form"
                          onSubmit={activity}
                        >
                          <label>
                            Date
                            <input
                              name="date"
                              type="date"
                              min={trip.start}
                              max={trip.end}
                              defaultValue={editing?.date ?? trip.start}
                              required
                            />
                          </label>
                          <label>
                            Activity
                            <input
                              name="title"
                              defaultValue={editing?.title ?? ''}
                              maxLength={180}
                              required
                            />
                          </label>
                          <label>
                            Local time
                            <input
                              name="time"
                              type="time"
                              defaultValue={editing?.details?.time ?? ''}
                            />
                          </label>
                          <label>
                            Location / address
                            <input
                              name="location"
                              maxLength={250}
                              defaultValue={editing?.details?.location ?? ''}
                            />
                          </label>
                          <label>
                            Transport notes
                            <input
                              name="transport"
                              maxLength={250}
                              defaultValue={editing?.details?.transport ?? ''}
                            />
                          </label>
                          <label>
                            Traveler-facing activity notes
                            <input
                              name="notes"
                              maxLength={1000}
                              defaultValue={editing?.details?.notes ?? ''}
                            />
                          </label>
                          <label>
                            Internal note (never shared)
                            <input
                              name="internalNote"
                              maxLength={1000}
                              defaultValue={editing?.details?.internalNote ?? ''}
                            />
                          </label>
                          <label>
                            Linked service
                            <select
                              name="serviceId"
                              aria-label="Linked service"
                              defaultValue={editing?.serviceId ?? ''}
                            >
                              <option value="">No linked service</option>
                              {(state.services ?? [])
                                .filter((s) => s.tripId === trip.id)
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.title} · {s.status}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <label>
                            <input
                              type="checkbox"
                              name="suggested"
                              defaultChecked={!!editing?.suggested}
                            />
                            Suggestion only (not planned yet)
                          </label>
                          <button disabled={busy}>
                            {editing ? 'Save activity' : 'Add activity'}
                          </button>
                          {editing && (
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => setEditing(null)}
                            >
                              Cancel edit
                            </button>
                          )}
                        </form>
                      </Section>
                    </>
                  ),
                },
                {
                  id: 'documents',
                  group: 'Operations',
                  label: 'Documents',
                  content: <TripDocuments state={state} tripId={trip.id} change={change} />,
                },
                {
                  id: 'commissions',
                  group: 'Operations',
                  label: 'Commissions',
                  content: <CommissionLedger state={state} change={change} tripId={trip.id} />,
                },
                {
                  id: 'guide',
                  group: 'Delivery',
                  label: 'Destination guide',
                  content: <GuideBuilder state={state} tripId={trip.id} change={change} />,
                },
                {
                  id: 'publication',
                  group: 'Delivery',
                  label: 'Client pack',
                  content: <ClientPublication state={state} tripId={trip.id} change={change} />,
                },
                {
                  id: 'activity',
                  group: 'Activity',
                  label: 'Activity',
                  content: (
                    <>
                      <TripActivity state={state} tripId={trip.id} go={go} />
                      <Tasks
                        state={state}
                        change={change}
                        tripId={trip.id}
                        sourceId={route.source?.kind === 'task' ? route.source.id : undefined}
                      />
                    </>
                  ),
                },
                {
                  id: 'copilot',
                  group: 'Activity',
                  label: 'Copilot',
                  content: <TripCopilot state={state} tripId={trip.id} />,
                },
              ]}
            />
          )}
        </>
      ) : (
        <Section title="No journeys">
          <p>Create a trip to get started.</p>
        </Section>
      )}
    </div>
  );
}
