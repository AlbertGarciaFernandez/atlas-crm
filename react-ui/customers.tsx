import {OPEN_CUSTOMER_KEY} from './open-customer.ts';
import {localDate} from '../src/dates.ts';
import {Companions} from './companions.tsx';
import {FileTabs} from './file-tabs.tsx';
import {isArchived} from '../src/sales.ts';
import {InquiryForm, InquiryActions} from './inquiries.tsx';
import {Tasks, Templates} from './followup.tsx';
import {useRef, useEffect, useState, type FormEvent, type ReactNode} from 'react';
import {
  saveCustomer,
  profileOf,
  contactLinks,
  customerOverview,
  type CustomerProfile,
} from '../src/customers.ts';
import {Composer, CommunicationList} from './composer.tsx';
import {addTrip, type Customer} from '../src/travel.ts';
import {seedLeads} from '../src/sales.ts';
import {travelOf, type AppWorkspace, type WorkspaceChange} from './workspace.ts';
import {FormDialog} from './ui/form-dialog.tsx';
import {Drawer} from './ui/drawer.tsx';
import {useStoredState} from './ui/stored-state.ts';
type Props = {state: AppWorkspace; change: WorkspaceChange; openTrip: (id: string) => void};
const money = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
function Section({title, children}: {title: string; children: ReactNode}) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
const empty: CustomerProfile = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  country: '',
  language: 'es',
  newsletterConsent: false,
  status: 'active',
  notes: '',
  preferences: '',
  origin: '',
};
function CustomerForm({
  customer,
  save,
  busy,
  onCancel,
  onEdit,
  onSaved,
}: {
  customer?: Customer;
  save: (
    p: CustomerProfile,
    shared: boolean,
    onFailure: (message: string) => void,
  ) => Promise<boolean>;
  busy: boolean;
  onCancel?: () => void;
  onEdit?: () => void;
  onSaved?: () => void;
}) {
  const p = customer ? profileOf(customer) : empty;
  const [error, setError] = useState(''),
    inFlight = useRef(false),
    errorRef = useRef<HTMLParagraphElement>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current || busy) return;
    const f = new FormData(e.currentTarget),
      g = (k: string) => String(f.get(k) ?? '');
    inFlight.current = true;
    setError('');
    try {
      const ok = await save(
        {
          firstName: g('name'),
          lastName: g('lastName'),
          email: g('email'),
          phone: g('phone'),
          country: g('country'),
          language: g('language'),
          status: g('status') as CustomerProfile['status'],
          newsletterConsent: f.has('consent'),
          notes: g('notes'),
          preferences: g('preferences'),
          origin: g('origin'),
          tags: g('tags').split(','),
        },
        f.has('shared'),
        (message) => {
          setError(message);
          requestAnimationFrame(() => errorRef.current?.focus());
        },
      );
      if (ok) onSaved?.();
    } finally {
      inFlight.current = false;
    }
  }
  return (
    <form
      className="customer-form"
      onSubmit={submit}
      onChange={() => {
        onEdit?.();
        if (error) setError('');
      }}
      aria-busy={busy}
    >
      {error && (
        <p className="form-error" role="alert" tabIndex={-1} ref={errorRef}>
          {error}
        </p>
      )}
      <div className="fields">
        <label>
          Name
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={p.firstName}
            data-initial-focus=""
          />
        </label>
        <label>
          Last name
          <input name="lastName" maxLength={100} defaultValue={p.lastName} />
        </label>
        <label>
          Email
          <input name="email" type="email" maxLength={180} defaultValue={p.email} />
        </label>
        <label>
          Phone (international)
          <input name="phone" type="tel" placeholder="+ country code" defaultValue={p.phone} />
        </label>
        <label>
          Country code
          <input name="country" maxLength={2} placeholder="ES" defaultValue={p.country} />
        </label>
        <label>
          Preferred language
          <input name="language" required maxLength={5} defaultValue={p.language} />
        </label>
        <label>
          Acquisition source
          <input name="origin" maxLength={100} defaultValue={p.origin} />
        </label>
        <label>
          Status
          <select aria-label="Status" name="status" defaultValue={p.status}>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </label>
      </div>
      <label>
        Customer tags (comma separated)
        <input name="tags" maxLength={800} defaultValue={(p.tags ?? []).join(', ')} />
      </label>
      <label className="check">
        <input type="checkbox" name="shared" />
        Allow shared email or phone after checking for duplicates
      </label>
      <label>
        Travel preferences
        <textarea name="preferences" rows={3} maxLength={2000} defaultValue={p.preferences} />
      </label>
      <label>
        Internal notes
        <textarea name="notes" rows={3} maxLength={5000} defaultValue={p.notes} />
      </label>
      <label className="check">
        <input type="checkbox" name="consent" defaultChecked={p.newsletterConsent} />
        Newsletter consent recorded
      </label>
      <p className="small-note">Contact details are stored in this workspace only.</p>
      <div className="actions customer-form-actions">
        {onCancel && (
          <button type="button" className="secondary" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        )}
        <button disabled={busy}>
          {busy ? 'Saving…' : customer ? 'Save customer' : 'Add customer'}
        </button>
      </div>
    </form>
  );
}
function CustomerPreview({
  state,
  customer,
  onClose,
  openTrip,
  openProfile,
}: {
  state: AppWorkspace;
  customer: Customer;
  onClose: () => void;
  openTrip: (id: string) => void;
  openProfile: () => void;
}) {
  const t = travelOf(state),
    p = profileOf(customer),
    v = customerOverview(
      t,
      customer.id,
      state.proposals ?? [],
      state.leads ?? seedLeads(t),
      state.communications ?? [],
    ),
    tasks = (state.tasks ?? []).filter((x) => x.customerId === customer.id && !x.done),
    companions = (state.companions ?? []).filter((x) => x.customerId === customer.id);
  const list = (title: string, items: ReactNode[]) => (
    <section>
      <h3>
        {title} ({items.length})
      </h3>
      <ul>{items}</ul>
    </section>
  );
  return (
    <Drawer title={customer.name} onClose={onClose}>
      <p>
        {p.email || 'No email'} · {p.phone || 'No phone'}
      </p>
      <button type="button" onClick={openProfile}>
        Open full profile
      </button>
      {list(
        'Trips',
        v.trips.map((x) => (
          <li key={x.id}>
            <button type="button" className="link-button" onClick={() => openTrip(x.id)}>
              {x.destination}
            </button>{' '}
            {x.start} to {x.end}
          </li>
        )),
      )}
      {list(
        'Inquiries',
        v.leads.map((x) => (
          <li key={x.id}>
            {x.destination} · {isArchived(x) ? 'archived' : x.stage}
          </li>
        )),
      )}
      {list(
        'Proposals',
        v.proposals.map((x) => (
          <li key={x.id}>
            {x.title} · {money(x.amountCents)} · {x.status}
          </li>
        )),
      )}
      {list(
        'Payments',
        v.bookings.map((x) => (
          <li key={x.id}>
            {x.title} · {money(x.paid)} of {money(x.total)}
          </li>
        )),
      )}
      {list(
        'Open tasks',
        tasks.map((x) => (
          <li key={x.id}>
            {x.title} · {x.due}
          </li>
        )),
      )}
      {list(
        'Companions',
        companions.map((x) => (
          <li key={x.id}>
            {x.firstName} {x.lastName} · {x.type}
          </li>
        )),
      )}
      {list(
        'History',
        v.communications.slice(0, 5).map((x) => (
          <li key={x.id}>
            {x.at.slice(0, 10)} · {x.summary}
          </li>
        )),
      )}
    </Drawer>
  );
}
export function Customers({state, change, openTrip}: Props) {
  const t = travelOf(state),
    [selected, setSelected] = useState(() => sessionStorage.getItem(OPEN_CUSTOMER_KEY) ?? ''),
    [query, setQuery] = useState(''),
    [tag, setTag] = useStoredState('customer-tag', 'all'),
    [status, setStatus] = useState('all'),
    [sort, setSort] = useStoredState('customer-sort', 'added'),
    [preview, setPreview] = useState(''),
    [editing, setEditing] = useState(false),
    [busy, setBusy] = useState(false);
  const customer = t.customers.find((c) => c.id === selected);
  const save: WorkspaceChange = async (fn, onFailure) => {
    setBusy(true);
    try {
      return await change(fn, onFailure);
    } finally {
      setBusy(false);
    }
  };
  const heading = (
    <div className="heading">
      <p>ATLAS · CUSTOMER RELATIONSHIPS</p>
      <h1 tabIndex={-1}>Customers</h1>
      <div>Contact profiles, requests, journeys, proposals and communications in one place.</div>
    </div>
  );
  useEffect(() => sessionStorage.removeItem(OPEN_CUSTOMER_KEY), []);
  if (!customer) {
    const visible = t.customers.filter((c) => {
      const p = profileOf(c);
      return (
        (c.name + ' ' + p.email + ' ' + p.phone + ' ' + (p.tags ?? []).join(' '))
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (tag === 'all' || p.tags?.includes(tag)) &&
        (status === 'all' || p.status === status)
      );
    });
    const trips = (id: string) => t.trips.filter((x) => x.customerId === id).length;
    if (sort === 'name') visible.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'trips') visible.sort((a, b) => trips(b.id) - trips(a.id));
    const quick = t.customers.find((c) => c.id === preview);
    const openInquiries = (id: string) =>
      (state.leads ?? []).filter(
        (l) => l.customerId === id && !['won', 'lost'].includes(l.stage) && !isArchived(l),
      ).length;
    const bookedValue = (id: string) => {
      const mine = new Set(t.trips.filter((x) => x.customerId === id).map((x) => x.id));
      const total = t.bookings.filter((b) => mine.has(b.tripId)).reduce((n, b) => n + b.total, 0);
      return total
        ? new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(total / 100)
        : '—';
    };
    const nextDeparture = (id: string) =>
      t.trips
        .filter((x) => x.customerId === id && x.start >= localDate())
        .map((x) => x.start)
        .sort()[0] ?? '—';
    return (
      <>
        {heading}
        <section className="panel customer-directory">
          <div className="directory-heading">
            <h2>Customer directory</h2>
            <FormDialog
              title="New customer"
              trigger="New customer"
              description="Add a contact to use in inquiries and travel files."
              busy={busy}
            >
              {({edited, cancel, saved}) => (
                <CustomerForm
                  busy={busy}
                  onEdit={edited}
                  onCancel={cancel}
                  onSaved={saved}
                  save={(p, shared, onFailure) =>
                    save(
                      (s) => ({
                        ...s,
                        travel: saveCustomer(travelOf(s), crypto.randomUUID(), p, shared),
                      }),
                      onFailure,
                    )
                  }
                />
              )}
            </FormDialog>
          </div>
          <div className="fields directory-filters">
            <label>
              Search customers
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <label>
              Customer tag
              <select
                aria-label="Customer tag"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
              >
                <option value="all">All</option>
                {[...new Set(t.customers.flatMap((c) => profileOf(c).tags ?? []))].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Customer status
              <select
                aria-label="Customer status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label>
              Sort customers
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="added">As added</option>
                <option value="name">Name A–Z</option>
                <option value="trips">Most trips</option>
              </select>
            </label>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    'Customer',
                    'Email',
                    'Phone',
                    'Trips',
                    'Status',
                    'Open inquiries',
                    'Booked value',
                    'Next departure',
                    '',
                  ].map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((c) => {
                  const p = profileOf(c);
                  return (
                    <tr key={c.id}>
                      <td>
                        <button
                          className="text-button"
                          onClick={() => {
                            setSelected(c.id);
                            setEditing(false);
                          }}
                        >
                          {c.name}
                        </button>
                      </td>
                      <td>{p.email || '—'}</td>
                      <td>{p.phone || '—'}</td>
                      <td>{t.trips.filter((x) => x.customerId === c.id).length}</td>
                      <td>{p.status}</td>
                      <td>{openInquiries(c.id)}</td>
                      <td className="nowrap">{bookedValue(c.id)}</td>
                      <td className="nowrap">{nextDeparture(c.id)}</td>
                      <td>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => setPreview(c.id)}
                        >
                          Preview
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {!visible.length && (
                  <tr>
                    <td colSpan={9}>No matching customers.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
        {quick && (
          <CustomerPreview
            state={state}
            customer={quick}
            onClose={() => setPreview('')}
            openTrip={openTrip}
            openProfile={() => {
              setSelected(quick.id);
              setPreview('');
              setEditing(false);
            }}
          />
        )}
      </>
    );
  }
  const p = profileOf(customer),
    links = contactLinks(customer),
    v = customerOverview(
      t,
      customer.id,
      state.proposals ?? [],
      state.leads ?? seedLeads(t),
      state.communications ?? [],
    );
  async function createTrip(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      g = (k: string) => String(f.get(k) ?? ''),
      id = crypto.randomUUID();
    if (
      await save((s) => ({
        ...s,
        travel: addTrip(travelOf(s), id, customer!.id, g('destination'), g('start'), g('end')),
      }))
    )
      openTrip(id);
  }
  return (
    <>
      {heading}
      <div className="journey-toolbar">
        <button
          className="secondary"
          onClick={() => {
            setSelected('');
            setEditing(false);
          }}
        >
          Back to customers
        </button>
        <button onClick={() => setEditing((v) => !v)}>
          {editing ? 'Close editor' : 'Edit customer'}
        </button>
      </div>
      <section className="journey-hero">
        <div>
          <p className="eyebrow">CUSTOMER PROFILE · {p.status.toUpperCase()}</p>
          <h2>{customer.name}</h2>
          <p>
            {p.email || 'No email'} · {p.phone || 'No phone'}
          </p>
          <p>
            {p.country || 'Country not set'} · {p.language}
          </p>
        </div>
      </section>
      <div className="actions">
        {links.email && (
          <a className="button-link" href={links.email}>
            Write email
          </a>
        )}
        {links.whatsapp && (
          <a
            className="button-link"
            href={links.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open WhatsApp
          </a>
        )}
        {links.phone && (
          <a className="button-link secondary" href={links.phone}>
            Call customer
          </a>
        )}
      </div>
      <p className="small-note">
        Contact actions open your own messaging application. They do not send automatically or mark
        a message as sent.
      </p>
      {editing && (
        <Section title="Edit contact information">
          <CustomerForm
            key={customer.id}
            customer={customer}
            busy={busy}
            save={async (p, shared) => {
              const ok = await save((s) => ({
                ...s,
                travel: saveCustomer(travelOf(s), customer.id, p, shared),
              }));
              if (ok) setEditing(false);
              return ok;
            }}
          />
        </Section>
      )}
      <div className="journey-metrics">
        <div>
          <small>Trips</small>
          <strong>{v.trips.length}</strong>
        </div>
        <div>
          <small>Proposals</small>
          <strong>{v.proposals.length}</strong>
        </div>
        <div>
          <small>Outstanding</small>
          <strong>{money(v.bookings.reduce((n, b) => n + b.total - b.paid, 0))}</strong>
        </div>
      </div>
      <FileTabs
        key={customer.id}
        label="Customer file"
        tabs={[
          {
            id: 'overview',
            label: 'Overview',
            content: (
              <>
                <Section title="Contact and preferences">
                  <dl>
                    {[
                      ['Email', p.email],
                      ['Phone', p.phone],
                      ['Country', p.country],
                      ['Language', p.language],
                      ['Source', p.origin],
                      ['Newsletter consent', p.newsletterConsent ? 'Yes' : 'No'],
                      ['Tags', (p.tags ?? []).join(', ')],
                      ['Travel preferences', p.preferences],
                      ['Internal notes', p.notes],
                    ].map(([k, value]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{value || 'Not set'}</dd>
                      </div>
                    ))}
                  </dl>
                </Section>
              </>
            ),
          },
          {
            id: 'companions',
            label: 'Companions',
            content: <Companions state={state} change={change} customerId={customer.id} />,
          },
          {
            id: 'inquiries',
            label: 'Inquiries',
            content: (
              <>
                <Section title="Linked inquiries">
                  {v.leads.map((l) => (
                    <div className="customer-trip" key={l.id}>
                      <div>
                        <strong>{l.destination}</strong>
                        <small>
                          {isArchived(l) ? 'Archived' : l.stage} · {money(l.budgetCents)}
                        </small>
                        <InquiryActions
                          lead={l}
                          state={state}
                          change={change}
                          openTrip={openTrip}
                        />
                      </div>
                    </div>
                  ))}
                  {!v.leads.length && <p>No linked inquiries.</p>}
                  <h3>New customer inquiry</h3>
                  <InquiryForm
                    state={state}
                    change={change}
                    customerId={customer.id}
                    openTrip={openTrip}
                  />
                </Section>
              </>
            ),
          },
          {
            id: 'trips',
            label: 'Trips',
            content: (
              <>
                <Section title="Travel files">
                  {v.trips.map((tr) => (
                    <div className="customer-trip" key={tr.id}>
                      <div>
                        <strong>{tr.destination}</strong>
                        <small>
                          {tr.start} to {tr.end} ·{' '}
                          {v.items.filter((i) => i.tripId === tr.id).length} activities ·{' '}
                          {v.proposals.filter((p) => p.tripId === tr.id).length} proposals
                        </small>
                      </div>
                      <button className="secondary" onClick={() => openTrip(tr.id)}>
                        Open trip
                      </button>
                    </div>
                  ))}
                  {!v.trips.length && <p>No trips yet.</p>}
                  <h3>Create linked trip</h3>
                  <form className="fields" onSubmit={createTrip}>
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
                    <button disabled={busy}>Create linked trip</button>
                  </form>
                </Section>
              </>
            ),
          },
          {
            id: 'quotes',
            label: 'Quotes',
            content: (
              <>
                <Section title="Linked proposals">
                  {v.proposals.map((q) => (
                    <div className="customer-trip" key={q.id}>
                      <div>
                        <strong>{q.title}</strong>
                        <small>
                          {money(q.amountCents)} · {q.status}
                        </small>
                      </div>
                      <button className="secondary" onClick={() => openTrip(q.tripId)}>
                        Open trip
                      </button>
                    </div>
                  ))}
                  {!v.proposals.length && <p>No proposals yet.</p>}
                </Section>
              </>
            ),
          },
          {
            id: 'activity',
            label: 'Activity',
            content: (
              <>
                <Tasks key={customer.id} state={state} change={change} customerId={customer.id} />
                <Templates
                  key={'templates-' + customer.id}
                  state={state}
                  customerId={customer.id}
                />
                <Section title="Communication history">
                  <Composer
                    state={state}
                    change={change}
                    customerId={customer.id}
                    submitLabel="Log communication"
                  />
                  <CommunicationList state={state} change={change} rows={v.communications} />
                </Section>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
