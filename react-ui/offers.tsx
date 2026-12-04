import {useState, type FormEvent} from 'react';
import {
  offerSummary,
  approveOffer,
  offerText,
  presets,
  type OfferOptionInput,
} from '../src/offers.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
import {createQuote} from '../src/application/quotes.ts';
import {QuoteLeadPicker, leadChoiceFrom} from './quote-lead.tsx';
const id = () => crypto.randomUUID();
const option = (label: string): OfferOptionInput => ({
  id: id(),
  label,
  lines: [{id: id(), description: '', quantity: 1, unit: ''}],
  inclusions: '',
  exclusions: '',
});
const money = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
export function Offers({
  state,
  tripId,
  change,
}: {
  state: AppWorkspace;
  tripId: string;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
}) {
  const travel = travelOf(state),
    trip = travel.trips.find((t) => t.id === tripId);
  const rows = (state.proposals ?? []).filter((p) => p.tripId === tripId);
  const groups = [...new Set(rows.flatMap((p) => (p.offerGroupId ? [p.offerGroupId] : [])))];
  const [title, setTitle] = useState(''),
    [valid, setValid] = useState(''),
    [options, setOptions] = useState(() => [option('Standard'), option('Premium')]),
    [busy, setBusy] = useState(false),
    [preview, setPreview] = useState('');
  const patch = (i: number, p: Partial<OfferOptionInput>) =>
    setOptions((a) => a.map((o, j) => (j === i ? {...o, ...p} : o)));
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const choice = leadChoiceFrom(new FormData(e.currentTarget));
    setBusy(true);
    try {
      const groupId = id();
      if (
        await change((s) => ({
          ...s,
          ...createQuote(
            s,
            travelOf(s),
            {kind: 'offer', groupId, tripId, title, validUntil: valid, options},
            choice,
          ),
        }))
      ) {
        setTitle('');
        setValid('');
        setOptions([option('Standard'), option('Premium')]);
        setPreview('');
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>Offer alternatives</h2>
      <p>
        Prepare mutually exclusive alternatives for the same travel file. Each option has its own
        itemized total and revision. Only one option can be booked.
      </p>
      <form onSubmit={create}>
        <fieldset disabled={busy}>
          <label>
            Offer title
            <input
              value={title}
              required
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Offer valid through
            <input
              type="date"
              value={valid}
              max={trip?.start}
              required
              onChange={(e) => setValid(e.target.value)}
            />
          </label>
          <div className="quote-grid">
            {options.map((o, i) => (
              <fieldset key={o.id}>
                <legend>Alternative {i + 1}</legend>
                <label>
                  Alternative name {i + 1}
                  <input
                    required
                    maxLength={50}
                    value={o.label}
                    onChange={(e) => patch(i, {label: e.target.value})}
                  />
                </label>
                <label>
                  Service preset
                  <select
                    aria-label={'Preset ' + (i + 1)}
                    value=""
                    onChange={(e) => {
                      const key = e.target.value as keyof typeof presets;
                      if (
                        key &&
                        presets[key] &&
                        confirm('Replace the current draft lines with this preset?')
                      )
                        patch(i, {
                          lines: presets[key].map((description) => ({
                            id: id(),
                            description,
                            quantity: 1,
                            unit: '',
                          })),
                        });
                    }}
                  >
                    <option value="">Choose preset…</option>
                    <option value="cruise">Cruise</option>
                    <option value="parks">Theme parks</option>
                    <option value="combined">Cruise + parks</option>
                    <option value="custom">Tailor-made</option>
                  </select>
                </label>
                {o.lines.map((l, j) => (
                  <div className="offer-line" key={l.id}>
                    <label>
                      Option {i + 1} service {j + 1}
                      <input
                        required
                        maxLength={180}
                        value={l.description}
                        onChange={(e) =>
                          patch(i, {
                            lines: o.lines.map((x, k) =>
                              k === j ? {...x, description: e.target.value} : x,
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      Qty
                      <input
                        aria-label={'Option ' + (i + 1) + ' quantity ' + (j + 1)}
                        type="number"
                        min={1}
                        max={999}
                        required
                        value={l.quantity}
                        onChange={(e) =>
                          patch(i, {
                            lines: o.lines.map((x, k) =>
                              k === j ? {...x, quantity: Number(e.target.value)} : x,
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      Unit EUR
                      <input
                        aria-label={'Option ' + (i + 1) + ' unit ' + (j + 1)}
                        required
                        value={l.unit}
                        onChange={(e) =>
                          patch(i, {
                            lines: o.lines.map((x, k) =>
                              k === j ? {...x, unit: e.target.value} : x,
                            ),
                          })
                        }
                      />
                    </label>
                    {o.lines.length > 1 && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => patch(i, {lines: o.lines.filter((_, k) => k !== j)})}
                      >
                        Remove line
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  className="secondary"
                  disabled={o.lines.length >= 50}
                  onClick={() =>
                    patch(i, {
                      lines: [...o.lines, {id: id(), description: '', quantity: 1, unit: ''}],
                    })
                  }
                >
                  Add service
                </button>
                <label>
                  Includes
                  <textarea
                    maxLength={2000}
                    value={o.inclusions}
                    onChange={(e) => patch(i, {inclusions: e.target.value})}
                  />
                </label>
                <label>
                  Excludes
                  <textarea
                    maxLength={2000}
                    value={o.exclusions}
                    onChange={(e) => patch(i, {exclusions: e.target.value})}
                  />
                </label>
                {options.length > 2 && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setOptions((a) => a.filter((_, j) => j !== i))}
                  >
                    Remove alternative
                  </button>
                )}
              </fieldset>
            ))}
          </div>
          <div className="actions">
            <button
              type="button"
              className="secondary"
              disabled={options.length >= 5}
              onClick={() => setOptions((a) => [...a, option('Option ' + (a.length + 1))])}
            >
              Add alternative
            </button>
            <QuoteLeadPicker state={state} tripId={tripId} />
            <button>Save offer alternatives</button>
          </div>
        </fieldset>
      </form>
      {groups.map((g) => {
        const s = offerSummary(rows, g),
          booked = travel.bookings.find((b) =>
            rows.some((p) => p.id === b.proposalId && p.offerGroupId === g),
          );
        return (
          <div className="reservation-record" key={g}>
            <h3>Offer comparison</h3>
            <p>
              {money(s.min)} – {money(s.max)} · choose one ·{' '}
              {booked
                ? 'One alternative recorded as booked'
                : s.ready
                  ? 'Internally approved'
                  : 'Review required'}
            </p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {['Alternative', 'Revision', 'Total', 'Validity', 'Status'].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.current.map((p) => (
                    <tr key={p.id}>
                      <td>{p.optionLabel}</td>
                      <td>{p.revision ?? 1}</td>
                      <td>{money(p.amountCents)}</td>
                      <td>{p.validUntil}</td>
                      <td>{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!s.ready && !booked && (
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm('Approve all current alternatives internally?'))
                    void change((w) => ({...w, proposals: approveOffer(w.proposals ?? [], g)}));
                }}
              >
                Approve offer alternatives
              </button>
            )}
            {s.ready && (
              <button
                className="secondary"
                onClick={() => setPreview(offerText(rows, g, trip?.destination ?? ''))}
              >
                Preview offer comparison
              </button>
            )}
            <p>Review and record the selected option in Detailed quotes &amp; versions below.</p>
          </div>
        );
      })}
      {preview && (
        <div className="proposal-preview">
          <label>
            Offer comparison text
            <textarea readOnly rows={12} value={preview} />
          </label>
          <div className="proposal-print">
            <pre>{preview}</pre>
          </div>
          <div className="actions">
            <button className="secondary" onClick={() => window.print()}>
              Print offer / save PDF
            </button>
            <button className="secondary" onClick={() => setPreview('')}>
              Close comparison
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
