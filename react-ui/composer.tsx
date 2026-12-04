import {useState, type FormEvent} from 'react';
import {
  composeCommunication,
  markOpened,
  recordPrepared,
  sharedContacts,
} from '../src/communications.ts';
import type {Communication} from '../src/customers.ts';
import {routeHash} from './app/route.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';

type Change = (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
const channels: [Communication['channel'], string][] = [
  ['note', 'Internal note'],
  ['email', 'Email'],
  ['whatsapp', 'WhatsApp'],
  ['phone', 'Phone'],
];
const stateLabel = {
  prepared: 'Prepared, not sent',
  opened: 'Opened in your own app, not confirmed',
  recorded: 'Recorded manually',
} as const;

/**
 * COMMS-01: the one composer for the customer file (fixed customer) and the communication center (customer picker).
 * It prepares or records; it never sends. The frozen draft is checked again before it is recorded.
 */
export function Composer({
  state,
  change,
  customerId,
  submitLabel,
}: {
  state: AppWorkspace;
  change: Change;
  customerId?: string;
  submitLabel: string;
}) {
  const t = travelOf(state),
    [picked, setPicked] = useState(''),
    [channel, setChannel] = useState<Communication['channel']>('note'),
    [ack, setAck] = useState(false),
    [busy, setBusy] = useState(false);
  const who = customerId ?? picked,
    trips = t.trips.filter((x) => x.customerId === who),
    shared = who ? sharedContacts(t, who, channel) : [];
  async function submit(e: FormEvent<HTMLFormElement>, mode: 'record' | 'prepare') {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form),
      g = (k: string) => String(f.get(k) ?? '');
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          communications: composeCommunication(s.communications ?? [], travelOf(s), {
            id: crypto.randomUUID(),
            customerId: who,
            tripId: g('trip') || undefined,
            channel,
            subject: g('subject'),
            summary: g('summary'),
            requestedBy: g('requestedBy'),
            at: new Date().toISOString(),
            mode,
            acknowledgeShared: ack,
          }),
        }))
      ) {
        form.reset();
        setAck(false);
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={(e) =>
        void submit(
          e,
          (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'prepare'
            ? 'prepare'
            : 'record',
        )
      }
    >
      <div className="fields">
        {!customerId && (
          <label>
            Communication customer
            <select
              name="customer"
              required
              value={picked}
              onChange={(e) => {
                setPicked(e.target.value);
                setAck(false);
              }}
            >
              <option value="">Select…</option>
              {t.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Channel
          <select
            aria-label="Channel"
            name="channel"
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value as Communication['channel']);
              setAck(false);
            }}
          >
            {channels.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          Related trip (optional)
          <select name="trip" defaultValue="">
            <option value="">No specific trip</option>
            {trips.map((x) => (
              <option key={x.id} value={x.id}>
                {x.destination} · {x.start}
              </option>
            ))}
          </select>
        </label>
        <label>
          Subject
          <input name="subject" maxLength={250} />
        </label>
        <label>
          Requested by
          <input name="requestedBy" maxLength={120} placeholder="Who asked for this contact" />
        </label>
      </div>
      <label>
        Summary
        <input name="summary" required maxLength={2000} />
      </label>
      {shared.length > 0 && (
        <label className="check">
          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
          This {channel === 'email' ? 'mailbox' : 'phone'} is shared with {shared.join(', ')}. I
          confirm the message suits everyone who reads it.
        </label>
      )}
      <div className="actions">
        <button disabled={busy || !who} value="record">
          {submitLabel}
        </button>
        {channel !== 'note' && (
          <button className="secondary" disabled={busy || !who} value="prepare">
            Prepare draft
          </button>
        )}
      </div>
      <p className="small-note">
        Nothing is sent from Atlas. Prepare a draft, send it from your own mail or phone, then
        record it here.
      </p>
    </form>
  );
}

/** Shared history: same entries and actions in the customer file and the communication center. */
export function CommunicationList({
  state,
  change,
  rows,
  showCustomer,
}: {
  state: AppWorkspace;
  change: Change;
  rows: Communication[];
  showCustomer?: boolean;
}) {
  const t = travelOf(state),
    [busy, setBusy] = useState(false),
    [ack, setAck] = useState<string[]>([]);
  const act = async (fn: (s: AppWorkspace) => AppWorkspace) => {
    setBusy(true);
    try {
      await change(fn);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {rows.map((c) => {
        const trip = c.tripId ? t.trips.find((x) => x.id === c.tripId) : undefined,
          shared =
            c.state && c.state !== 'recorded' ? sharedContacts(t, c.customerId, c.channel) : [];
        return (
          <div className="customer-trip" key={c.id}>
            <div>
              <strong>
                {showCustomer
                  ? (t.customers.find((x) => x.id === c.customerId)?.name ?? 'Unknown customer') +
                    ' · '
                  : ''}
                {c.channel}
                {c.subject ? ' · ' + c.subject : ''}
              </strong>
              <small>
                {new Date(c.at).toLocaleString()} · {stateLabel[c.state ?? 'recorded']}
                {c.recipient ? ' · to ' + c.recipient : ''}
              </small>
              <p>{c.summary}</p>
              {c.requestedBy && <small>Requested by: {c.requestedBy}</small>}
              {trip && (
                <a href={routeHash({module: 'trips', entityId: trip.id, panel: 'activity'})}>
                  Trip: {trip.destination}
                </a>
              )}
              {(c.state === 'prepared' || c.state === 'opened') && (
                <div className="actions">
                  {c.state === 'prepared' && (
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() =>
                        void act((s) => ({
                          ...s,
                          communications: markOpened(
                            s.communications ?? [],
                            c.id,
                            new Date().toISOString(),
                          ),
                        }))
                      }
                    >
                      Mark opened in my app
                    </button>
                  )}
                  {shared.length > 0 && (
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={ack.includes(c.id)}
                        onChange={(e) =>
                          setAck((a) =>
                            e.target.checked ? [...a, c.id] : a.filter((x) => x !== c.id),
                          )
                        }
                      />
                      Shared with {shared.join(', ')}: confirmed
                    </label>
                  )}
                  <button
                    disabled={busy}
                    onClick={() =>
                      void act((s) => ({
                        ...s,
                        communications: recordPrepared(
                          s.communications ?? [],
                          travelOf(s),
                          c.id,
                          new Date().toISOString(),
                          ack.includes(c.id),
                        ),
                      }))
                    }
                  >
                    Record as sent manually
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
