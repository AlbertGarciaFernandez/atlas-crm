import {useState, type FormEvent} from 'react';
import {
  isArchived,
  createLead,
  createTripFromInquiry,
  inquiryBriefLimits,
  inquiryProducts,
  seedLeads,
  travelTypes,
  updateInquiry,
  type InquiryBrief,
  type Lead,
} from '../src/sales.ts';
import {travelOf, type AppWorkspace, type WorkspaceChange} from './workspace.ts';
const labels: Record<InquiryBrief['type'], string> = {
  cruise: 'Cruise',
  'theme-parks': 'Theme parks',
  'tailor-made': 'Tailor-made travel',
  accommodation: 'Accommodation',
  other: 'Other',
};
type Props = {
  state: AppWorkspace;
  change: WorkspaceChange;
  customerId?: string;
  openTrip: (id: string) => void;
};
export function InquiryForm({
  state,
  change,
  customerId,
  lead,
  onClose,
  onSaved,
  onEdit,
  onBusyChange,
  onFailure,
}: Pick<Props, 'state' | 'change' | 'customerId'> & {
  openTrip?: Props['openTrip'];
  lead?: Lead;
  onClose?: () => void;
  onSaved?: () => void;
  onEdit?: () => void;
  onBusyChange?: (busy: boolean) => void;
  onFailure?: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    t = travelOf(state),
    b = lead?.brief;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget,
      f = new FormData(form),
      g = (k: string) => String(f.get(k) ?? '');
    const input = {
      customerId: lead?.customerId ?? customerId ?? g('customer'),
      destination: g('destination'),
      budget: g('budget'),
      brief: {
        type: g('type') as InquiryBrief['type'],
        start: g('start'),
        end: g('end'),
        adults: Number(g('adults')),
        children: Number(g('children')),
        departure: g('departure'),
        preferences: g('preferences'),
        products: f.getAll('products').map(String),
        dateFlexibility: g('dateFlexibility'),
        nextAction: g('nextAction'),
      },
    };
    setBusy(true);
    onBusyChange?.(true);
    try {
      const saved = await change((s) => {
        const travel = travelOf(s),
          ctx = {travel, proposals: s.proposals ?? []},
          rows = s.leads ?? seedLeads(travel);
        const leads = lead
          ? updateInquiry(rows, ctx, lead.id, input)
          : createLead(rows, ctx, {
              ...input,
              id: crypto.randomUUID(),
              receivedAt: new Date().toISOString(),
              source: g('source') || 'Manual',
            });
        return {...s, leads};
      }, onFailure);
      if (saved) {
        if (lead) onClose?.();
        else form.reset();
        onSaved?.();
      }
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  return (
    <form className="customer-form" onSubmit={submit} onChange={onEdit} aria-busy={busy}>
      {lead?.tripId && (
        <p className="small-note">
          These edits apply only to the inquiry. The linked trip will stay unchanged.
        </p>
      )}
      <div className="fields">
        {!customerId && !lead && (
          <label>
            Customer
            <select
              aria-label="Inquiry customer"
              name="customer"
              required
              defaultValue=""
              data-initial-focus=""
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
          Inquiry destination
          <input name="destination" defaultValue={lead?.destination} required maxLength={180} />
        </label>
        <label>
          Travel type
          <select aria-label="Travel type" name="type" defaultValue={b?.type ?? 'cruise'}>
            {travelTypes.map((x) => (
              <option key={x} value={x}>
                {labels[x]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Budget EUR
          <input
            name="budget"
            inputMode="decimal"
            defaultValue={lead ? (lead.budgetCents / 100).toFixed(2) : ''}
            required
          />
        </label>
        <label>
          Preferred start
          <input name="start" type="date" defaultValue={b?.start} required />
        </label>
        <label>
          Preferred end
          <input name="end" type="date" defaultValue={b?.end} required />
        </label>
        <label>
          Date flexibility
          <input
            name="dateFlexibility"
            placeholder="e.g. ±3 days (optional)"
            defaultValue={b?.dateFlexibility}
            maxLength={inquiryBriefLimits.dateFlexibility}
          />
        </label>
        <label>
          Adults
          <input
            name="adults"
            type="number"
            min={1}
            max={99}
            defaultValue={b?.adults ?? 2}
            required
          />
        </label>
        <label>
          Children
          <input
            name="children"
            type="number"
            min={0}
            max={99}
            defaultValue={b?.children ?? 0}
            required
          />
        </label>
        <label>
          Departure city
          <input name="departure" defaultValue={b?.departure} maxLength={180} />
        </label>
        {!lead && (
          <label>
            Inquiry source
            <select name="source">
              <option>Manual</option>
              <option>Website</option>
              <option>WhatsApp</option>
              <option>Email</option>
              <option>Referral</option>
            </select>
          </label>
        )}
      </div>
      <fieldset>
        <legend>Requested products (optional)</legend>
        <div className="product-checks">
          {inquiryProducts.map((p) => (
            <label key={p} className="check">
              <input
                type="checkbox"
                name="products"
                value={p}
                defaultChecked={b?.products?.includes(p)}
              />
              {p}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Inquiry preferences
        <textarea name="preferences" rows={3} defaultValue={b?.preferences} maxLength={2000} />
      </label>
      <label>
        Next action
        <input
          name="nextAction"
          placeholder="e.g. Confirm dates with customer (optional)"
          defaultValue={b?.nextAction}
          maxLength={inquiryBriefLimits.nextAction}
        />
      </label>
      <div className={onSaved ? 'actions customer-form-actions' : 'actions'}>
        <button disabled={busy}>{busy ? 'Saving…' : lead ? 'Save brief' : 'Add inquiry'}</button>
        {onClose && (
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
export function InquiryActions({lead, state, change, openTrip}: Props & {lead: Lead}) {
  const [busy, setBusy] = useState(false),
    [editing, setEditing] = useState(false),
    b = lead.brief,
    archived = isArchived(lead);
  async function convert() {
    setBusy(true);
    const id = crypto.randomUUID();
    try {
      if (
        await change((s) => {
          const travel = travelOf(s);
          return {
            ...s,
            ...createTripFromInquiry(s.leads ?? seedLeads(travel), travel, lead.id, id),
          };
        })
      )
        openTrip(id);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="inquiry-context">
      {b && (
        <>
          <small>
            {labels[b.type]} · {b.start} to {b.end} · {b.adults} adult(s), {b.children} child(ren)
            {b.departure ? ' · From ' + b.departure : ''}
            {b.preferences ? ' · ' + b.preferences : ''}
          </small>
          {b.products?.length ? <small>Requested products: {b.products.join(', ')}</small> : null}
          {b.dateFlexibility && <small>Date flexibility: {b.dateFlexibility}</small>}
          {b.nextAction && <small>Next action: {b.nextAction}</small>}
        </>
      )}
      {editing && !archived ? (
        <InquiryForm lead={lead} state={state} change={change} onClose={() => setEditing(false)} />
      ) : (
        <div className="actions">
          {!archived && (
            <button disabled={busy} className="secondary" onClick={() => setEditing(true)}>
              Edit brief
            </button>
          )}
          {lead.tripId ? (
            <button className="secondary" onClick={() => openTrip(lead.tripId!)}>
              Open inquiry trip
            </button>
          ) : (
            b &&
            !archived &&
            ['new', 'qualified'].includes(lead.stage) && (
              <button disabled={busy} className="secondary" onClick={convert}>
                Create trip from inquiry
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
