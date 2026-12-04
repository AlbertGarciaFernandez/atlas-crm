// TASS-01/02 · Customer request form, local to this browser. It is laid out as a customer would fill it in,
// but nothing is sent and no server is involved: the request is stored as an inquiry in this workspace.
import {useState, type FormEvent} from 'react';
import {submitIntake, type ContactMatch, type IntakeInput} from '../src/intake.ts';
import {profileOf} from '../src/customers.ts';
import {travelTypes, type InquiryBrief} from '../src/sales.ts';
import {BriefFields, readBriefExtras} from './features/inquiries/BriefFields.tsx';
import {travelOf, type AppWorkspace, type WorkspaceChange} from './workspace.ts';

const typeLabels: Record<InquiryBrief['type'], string> = {
  cruise: 'Cruise',
  'theme-parks': 'Theme parks',
  'tailor-made': 'Tailor-made travel',
  accommodation: 'Accommodation',
  other: 'Other',
};
const freshIds = () => ({submissionId: crypto.randomUUID(), newCustomerId: crypto.randomUUID()});
type Done = {status: 'saved' | 'already-saved'; destination: string};

export function CustomerIntake({
  state,
  change,
  openInbox,
}: {
  state: AppWorkspace;
  change: WorkspaceChange;
  openInbox: () => void;
}) {
  const [ids, setIds] = useState(freshIds),
    [formKey, setFormKey] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [pending, setPending] = useState<{input: IntakeInput; matches: ContactMatch[]}>(),
    [pick, setPick] = useState(''),
    [done, setDone] = useState<Done>();

  async function save(input: IntakeInput) {
    let outcome: Done['status'] | undefined;
    setBusy(true);
    try {
      const ok = await change(
        (s) => {
          const r = submitIntake(s, travelOf(s), input);
          if (r.status === 'needs-choice')
            throw Error('This email or phone now matches a customer. Review the matches again.');
          outcome = r.status;
          return {...s, ...r.workspace};
        },
        (message) => setError(message),
      );
      if (ok && outcome) {
        setPending(undefined);
        setDone({status: outcome, destination: input.destination});
      }
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError('');
    const f = new FormData(e.currentTarget),
      g = (k: string) => String(f.get(k) ?? '');
    const input: IntakeInput = {
      ...ids,
      contact: {
        firstName: g('firstName'),
        lastName: g('lastName'),
        email: g('email'),
        phone: g('phone'),
        language: g('language'),
      },
      consent: f.get('consent') === 'on',
      newsletter: f.get('newsletter') === 'on',
      destination: g('destination'),
      budget: g('budget'),
      brief: {
        type: g('type') as InquiryBrief['type'],
        start: g('start'),
        end: g('end'),
        adults: Number(g('adults')),
        ...readBriefExtras(f),
        departure: g('departure'),
        preferences: g('preferences'),
      },
    };
    // Check first without writing: a matching contact needs the agent's decision before anything is saved.
    try {
      const r = submitIntake(state, travelOf(state), input);
      if (r.status === 'needs-choice') {
        setPending({input, matches: r.matches});
        setPick(r.matches.length === 1 ? r.matches[0].customer.id : '');
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return;
    }
    void save(input);
  }

  function another() {
    setIds(freshIds());
    setFormKey((k) => k + 1);
    setDone(undefined);
    setPending(undefined);
    setError('');
  }

  return (
    <>
      <div className="heading">
        <p>ATLAS · CUSTOMER REQUEST</p>
        <h1 tabIndex={-1}>Customer request form</h1>
        <div>
          The form a customer fills in to ask for a quote. In this demo it stays in this browser:
          nothing is sent, and the request becomes an inquiry in the inbox.
        </div>
      </div>
      <p className="notice">
        Demo form · use fictional details only (for example @example.invalid).
      </p>
      {done ? (
        <section className="panel" role="status">
          <h2>{done.status === 'saved' ? 'Request received' : 'Request already received'}</h2>
          <p>
            {done.status === 'saved'
              ? `“${done.destination}” is now an inquiry with source Customer form.`
              : 'This request was saved before; it was not added a second time.'}
          </p>
          <div className="actions">
            <button onClick={openInbox}>Open inquiry inbox</button>
            <button className="secondary" onClick={another}>
              Start another request
            </button>
          </div>
        </section>
      ) : (
        <form key={formKey} className="customer-form panel" onSubmit={submit} aria-busy={busy}>
          <fieldset className="intake-body" disabled={!!pending}>
            <h2>Your details</h2>
            <div className="fields">
              <label>
                First name
                <input name="firstName" required maxLength={100} autoComplete="off" />
              </label>
              <label>
                Last name
                <input name="lastName" maxLength={100} autoComplete="off" />
              </label>
              <label>
                Email
                <input name="email" type="email" maxLength={180} autoComplete="off" />
              </label>
              <label>
                Phone
                <input
                  name="phone"
                  inputMode="tel"
                  placeholder="+34 600 000 000"
                  maxLength={30}
                  autoComplete="off"
                />
              </label>
              <label>
                Preferred language
                <select name="language" defaultValue="es">
                  <option value="es">Español</option>
                  <option value="en">English</option>
                  <option value="fr">Français</option>
                </select>
              </label>
            </div>
            <h2>Your trip</h2>
            <div className="fields">
              <label>
                Where would you like to go?
                <input name="destination" required maxLength={180} />
              </label>
              <label>
                Kind of trip
                <select name="type" defaultValue="theme-parks">
                  {travelTypes.map((x) => (
                    <option key={x} value={x}>
                      {typeLabels[x]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Approximate budget EUR
                <input name="budget" inputMode="decimal" required />
              </label>
              <label>
                Start date
                <input name="start" type="date" required />
              </label>
              <label>
                End date
                <input name="end" type="date" required />
              </label>
              <label>
                Adults
                <input name="adults" type="number" min={1} max={99} defaultValue={2} required />
              </label>
              <label>
                Departure city
                <input name="departure" maxLength={180} />
              </label>
            </div>
            <BriefFields requireAges />
            <label>
              Anything else we should know?
              <textarea name="preferences" rows={3} maxLength={2000} />
            </label>
            <label className="check">
              <input type="checkbox" name="consent" required />I agree that the agency stores this
              request to prepare my quote.
            </label>
            <label className="check">
              <input type="checkbox" name="newsletter" />
              Send me travel ideas by email (optional).
            </label>
          </fieldset>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {pending && (
            <fieldset className="intake-matches">
              <legend>Agency check: this contact is already known</legend>
              <p className="small-note">
                {pending.matches.length === 1
                  ? 'One customer has this email or phone. Link the request to them, or create a new customer if it is someone else.'
                  : 'Several customers share this email or phone. Choose who made the request, or create a new customer.'}{' '}
                Nothing is merged.
              </p>
              {pending.matches.map((m) => {
                const p = profileOf(m.customer);
                return (
                  <label key={m.customer.id} className="check">
                    <input
                      type="radio"
                      name="intake-customer"
                      checked={pick === m.customer.id}
                      onChange={() => setPick(m.customer.id)}
                    />
                    {m.customer.name} · matches {m.by.join(' and ')}
                    {p.status === 'archived' ? ' · archived' : ''}
                  </label>
                );
              })}
              <label className="check">
                <input
                  type="radio"
                  name="intake-customer"
                  checked={pick === 'new'}
                  onChange={() => setPick('new')}
                />
                Create a new customer with this contact
              </label>
              <div className="actions">
                <button
                  type="button"
                  disabled={busy || !pick}
                  onClick={() =>
                    void save({
                      ...pending.input,
                      choice: pick === 'new' ? {kind: 'new'} : {kind: 'existing', customerId: pick},
                    })
                  }
                >
                  {pick === 'new' ? 'Create customer and save request' : 'Link and save request'}
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => setPending(undefined)}
                >
                  Back to the form
                </button>
              </div>
            </fieldset>
          )}
          {!pending && (
            <div className="actions">
              <button disabled={busy}>{busy ? 'Saving…' : 'Submit request'}</button>
            </div>
          )}
        </form>
      )}
    </>
  );
}
