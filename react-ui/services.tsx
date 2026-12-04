import {useId, useRef, useState, type FormEvent} from 'react';
import {
  createService,
  needsReview,
  updateService,
  serviceKinds,
  serviceNext,
  type Service,
  type ServiceDetails,
  type ServiceKind,
  type ServiceStatus,
} from '../src/services.ts';
import type {Traveler} from '../src/reservations.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';

type Change = (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
type ServiceDraft = Pick<Service, 'bookingId' | 'reference' | 'status'>;
type ServiceBooking = {id: string; title: string};
const missingReference = 'Confirmation reference required.';
const missingReason = 'Record why the service is cancelled.';
const saveFailed = 'Could not save this service. Try again.';

function rebaseEdits(edits: Partial<ServiceDraft>, service: Service) {
  // Untouched fields follow the workspace; conflicting edits stay visible until resolved.
  const status = edits.status === service.status ? undefined : edits.status;
  const reference = edits.reference === service.reference ? undefined : edits.reference;
  const bookingId = edits.bookingId === service.bookingId ? undefined : edits.bookingId;
  return status === edits.status && reference === edits.reference && bookingId === edits.bookingId
    ? edits
    : {status, reference, bookingId};
}

function ServiceRow({
  service,
  bookings,
  travelers,
  change,
}: {
  service: Service;
  bookings: ServiceBooking[];
  travelers: Traveler[];
  change: Change;
}) {
  const [edits, setEdits] = useState<Partial<ServiceDraft>>({});
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const errorId = useId();
  const statuses = [service.status, ...serviceNext(service.status)];

  const rebased = rebaseEdits(edits, service);
  if (rebased !== edits) setEdits(rebased);
  const {status, reference, bookingId} = rebased;
  const statusConflict = status !== undefined && !statuses.includes(status);
  const bookingConflict = bookingId != null && !bookings.some((b) => b.id === bookingId);
  const conflict = [
    statusConflict ? 'Choose an available status; the saved status has changed.' : '',
    bookingConflict
      ? 'Choose an available booking; the selected booking is no longer available.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  const draft = {
    status: status ?? service.status,
    reference: reference ?? service.reference,
    bookingId: bookingId === undefined ? service.bookingId : bookingId,
  };

  function edit<K extends keyof ServiceDraft>(field: K, value: ServiceDraft[K]) {
    if (inFlight.current) return;
    setEdits((current) => ({...current, [field]: value}));
    setError('');
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current || conflict) return;
    if ((draft.status === 'confirmed' || draft.status === 'issued') && !draft.reference.trim()) {
      setError(missingReference);
      return;
    }
    if (draft.status === 'cancelled' && service.status !== 'cancelled' && !reason.trim()) {
      setError(missingReason);
      return;
    }
    inFlight.current = true;
    setSaving(true);
    setError('');
    let failure = saveFailed;
    try {
      const saved = await change((workspace) => {
        try {
          const rows = workspace.services ?? [];
          const latest = rows.find((row) => row.id === service.id);
          if (!latest) throw Error('This service no longer exists.');
          // Merge only the edited fields into the transaction's current record.
          return {
            ...workspace,
            services: updateService(rows, travelOf(workspace), service.id, {
              bookingId: bookingId === undefined ? latest.bookingId : bookingId,
              reference: reference ?? latest.reference,
              status: status ?? latest.status,
              reason,
            }),
          };
        } catch (cause) {
          if (cause instanceof Error) failure = cause.message;
          throw cause;
        }
      });
      if (saved) {
        setEdits({});
        setReason('');
      } else setError(failure);
    } catch {
      setError(failure);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="reservation-record">
      <h3 tabIndex={-1} data-route-source={'service/' + service.id}>
        {service.title}
      </h3>
      <p>
        {service.kind} · {service.date} · Confirm by {service.deadline}
      </p>
      <p>Persisted status: {service.status}</p>
      <p>{service.notes}</p>
      {service.details?.kind === 'hotel' && (
        <p>
          Hotel: {service.details.checkIn} → {service.details.checkOut}
          {service.details.room && ' · ' + service.details.room}
          {service.details.board && ' · ' + service.details.board}
        </p>
      )}
      {service.details?.kind === 'cruise' && (
        <p>
          Cruise: {service.details.ship}
          {service.details.cabin && ' · cabin ' + service.details.cabin} · {service.details.embark}{' '}
          → {service.details.disembark}
        </p>
      )}
      {!!service.travelerIds?.length && (
        <p>
          Travelers:{' '}
          {service.travelerIds
            .map((id) => {
              const t = travelers.find((x) => x.id === id);
              return t ? t.firstName + ' ' + t.lastName : 'Unknown traveler';
            })
            .join(', ')}
        </p>
      )}
      {service.cancellationReason && (
        <p>
          Cancellation reason: {service.cancellationReason}. No refund was simulated; review
          payments separately.
        </p>
      )}
      {needsReview(service) && (
        <p role="note">
          The booking or reference changed after the confirmation was reviewed. Review a new
          confirmation document.
        </p>
      )}
      {service.confirmationEvidence && (
        <details>
          <summary>Reviewed confirmation evidence</summary>
          <p>
            {service.confirmationEvidence.reference} · {service.confirmationEvidence.reviewedAt}
          </p>
          <ul>
            {service.confirmationEvidence.lines.map((l, i) => (
              <li key={i}>
                Line {l.line}: {l.excerpt}
              </li>
            ))}
          </ul>
        </details>
      )}
      {!!service.history?.length && (
        <details>
          <summary>Change history ({service.history.length})</summary>
          <ol>
            {service.history.map((h, i) => (
              <li key={i}>
                {h.at.slice(0, 16).replace('T', ' ')} · {h.from} → {h.to}
                {h.reason && ' · ' + h.reason}
                {h.previousReference && ' · previous reference ' + h.previousReference}
                {h.supersededEvidence && ' · earlier reviewed evidence kept as history'}
              </li>
            ))}
          </ol>
        </details>
      )}
      <form className="fields" onSubmit={save} aria-busy={saving}>
        <label>
          Linked booking
          <select
            name="booking"
            value={draft.bookingId ?? ''}
            onChange={(e) => edit('bookingId', e.target.value || null)}
            disabled={saving}
          >
            <option value="">Not linked</option>
            {bookingConflict && (
              <option value={bookingId ?? ''} disabled>
                Unavailable booking (draft)
              </option>
            )}
            {bookings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Service confirmation
          <input
            name="reference"
            value={draft.reference}
            onChange={(e) => edit('reference', e.target.value)}
            maxLength={100}
            disabled={saving}
            aria-invalid={error === missingReference || undefined}
            aria-describedby={error === missingReference ? errorId : undefined}
          />
        </label>
        <label>
          Service status
          <select
            name="status"
            value={draft.status}
            onChange={(e) => edit('status', e.target.value as ServiceStatus)}
            disabled={saving}
          >
            {statusConflict && (
              <option value={status} disabled>
                {status} (unavailable)
              </option>
            )}
            {statuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Change reason
          <input
            name="reason"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setError('');
            }}
            maxLength={500}
            disabled={saving}
            aria-required={draft.status === 'cancelled' && service.status !== 'cancelled'}
            aria-invalid={error === missingReason || undefined}
            aria-describedby={error === missingReason ? errorId : undefined}
          />
        </label>
        <button disabled={saving || !!conflict}>Save service status</button>
      </form>
      {saving && <p role="status">Saving service…</p>}
      {(conflict || error) && (
        <p id={errorId} role="alert">
          {conflict || error}
        </p>
      )}
    </div>
  );
}

export function Services({
  state,
  tripId,
  change,
}: {
  state: AppWorkspace;
  tripId: string;
  change: Change;
}) {
  const travel = travelOf(state),
    trip = travel.trips.find((t) => t.id === tripId),
    bookings = travel.bookings.filter((b) => b.tripId === tripId),
    rows = (state.services ?? []).filter((s) => s.tripId === tripId);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<ServiceKind>(serviceKinds[0]);
  if (!trip) return null;
  const tripTravelers = (state.travelers ?? []).filter((t) => t.tripId === tripId);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form),
      g = (k: string) => String(f.get(k) ?? '');
    const details: ServiceDetails | undefined =
      kind === 'hotel' && g('checkIn')
        ? {
            kind: 'hotel',
            checkIn: g('checkIn'),
            checkOut: g('checkOut'),
            room: g('room'),
            board: g('board'),
          }
        : kind === 'cruise' && g('ship')
          ? {
              kind: 'cruise',
              ship: g('ship'),
              cabin: g('cabin'),
              embark: g('embark'),
              disembark: g('disembark'),
            }
          : undefined;
    const travelerIds = f.getAll('travelers').map(String);
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          services: createService(
            s.services ?? [],
            travelOf(s),
            {
              id: crypto.randomUUID(),
              tripId,
              kind,
              title: g('title'),
              date: g('date'),
              deadline: g('deadline'),
              bookingId: g('booking') || null,
              reference: '',
              notes: g('notes'),
              ...(details ? {details} : {}),
              ...(travelerIds.length ? {travelerIds} : {}),
            },
            {travelers: s.travelers},
          ),
        }))
      )
        form.reset();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>Services & confirmations</h2>
      <p>
        Track each service separately from the commercial quote and booking balance. A reservation
        can cover several services. Confirmed and issued services require a recorded reference.
      </p>
      <form className="fields" onSubmit={save}>
        <label>
          Service type
          <select
            name="kind"
            aria-label="Service type"
            value={kind}
            onChange={(e) => setKind(e.target.value as ServiceKind)}
          >
            {serviceKinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Service title
          <input name="title" required maxLength={180} />
        </label>
        <label>
          Service date
          <input
            type="date"
            name="date"
            min={trip.start}
            max={trip.end}
            defaultValue={trip.start}
            required
          />
        </label>
        <label>
          Confirmation deadline
          <input type="date" name="deadline" max={trip.end} required />
        </label>
        <label>
          Service booking
          <select name="booking" aria-label="Service booking">
            <option value="">Not linked yet</option>
            {bookings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Operational notes
          <input name="notes" maxLength={2000} />
        </label>
        {kind === 'hotel' && (
          <>
            <label>
              Check-in
              <input type="date" name="checkIn" min={trip.start} max={trip.end} />
            </label>
            <label>
              Check-out
              <input type="date" name="checkOut" min={trip.start} max={trip.end} />
            </label>
            <label>
              Room
              <input name="room" maxLength={120} />
            </label>
            <label>
              Board
              <input name="board" maxLength={60} />
            </label>
          </>
        )}
        {kind === 'cruise' && (
          <>
            <label>
              Ship
              <input name="ship" maxLength={120} />
            </label>
            <label>
              Cabin
              <input name="cabin" maxLength={60} />
            </label>
            <label>
              Embarkation
              <input type="date" name="embark" min={trip.start} max={trip.end} />
            </label>
            <label>
              Disembarkation
              <input type="date" name="disembark" min={trip.start} max={trip.end} />
            </label>
          </>
        )}
        {!!tripTravelers.length && (
          <fieldset>
            <legend>Travelers on this service</legend>
            {tripTravelers.map((t) => (
              <label key={t.id}>
                <input type="checkbox" name="travelers" value={t.id} />
                {t.firstName} {t.lastName}
              </label>
            ))}
          </fieldset>
        )}
        <button disabled={busy}>Add service record</button>
      </form>
      {rows.map((service) => (
        <ServiceRow
          key={service.id}
          service={service}
          bookings={bookings}
          travelers={state.travelers ?? []}
          change={change}
        />
      ))}
      {!rows.length && <p>No operational services recorded.</p>}
    </section>
  );
}
