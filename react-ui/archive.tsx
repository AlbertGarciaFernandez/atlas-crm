import {useState, type FormEvent} from 'react';
import {archiveLead, restoreLead, isArchived, seedLeads, type Lead} from '../src/sales.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
type Props = {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
};
const all = (s: AppWorkspace) => s.leads ?? seedLeads(travelOf(s));
export function ArchiveAction({change, lead}: {change: Props['change']; lead: Lead}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  if (isArchived(lead) || lead.stage === 'won') return null;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          leads: archiveLead(all(s), lead.id, {
            reason: String(f.get('reason') ?? ''),
            tags: String(f.get('tags') ?? '').split(','),
            reviewDate: String(f.get('date') ?? '') || null,
            at: new Date().toISOString(),
          }),
        }))
      )
        setOpen(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className="secondary" onClick={() => setOpen((v) => !v)}>
        {open ? 'Cancel archive' : 'Archive inquiry'}
      </button>
      {open && (
        <form className="archive-form" onSubmit={save}>
          <label>
            Archive reason
            <input name="reason" required maxLength={500} />
          </label>
          <label>
            Tags (comma separated)
            <input name="tags" maxLength={500} />
          </label>
          <label>
            Review date (optional)
            <input type="date" name="date" />
          </label>
          <button disabled={busy}>Confirm archive</button>
        </form>
      )}
    </>
  );
}
export function Archive({
  state,
  change,
  openSales,
}: {
  state: AppWorkspace;
  change: Props['change'];
  openSales: () => void;
}) {
  const [q, setQ] = useState(''),
    rows = all(state).filter(isArchived),
    t = travelOf(state);
  const shown = rows.filter((l) =>
    [
      l.destination,
      t.customers.find((c) => c.id === l.customerId)?.name,
      l.archive?.reason,
      ...(l.archive?.tags ?? []),
    ]
      .join(' ')
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <>
      <div className="heading">
        <p>ATLAS · COMMERCIAL RECOVERY</p>
        <h1 tabIndex={-1}>Archived inquiries</h1>
        <div>
          Recover the existing inquiry, preserving its customer, context, proposal and trip.
          Archiving does not imply marketing consent.
        </div>
      </div>
      <section className="panel">
        <h2>Archive register</h2>
        <label>
          Search archived inquiries
          <input value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <p>
          {shown.length} of {rows.length} archived inquiries
        </p>
        {shown.map((l) => (
          <div className="customer-trip" key={l.id}>
            <div>
              <strong>{l.destination}</strong>
              <small>
                {t.customers.find((c) => c.id === l.customerId)?.name} ·{' '}
                {l.archive?.at.slice(0, 10)} · {l.archive?.previousStage}
              </small>
              <p>{l.archive?.reason}</p>
              <small>
                {l.archive?.tags.join(', ') || 'No tags'} ·{' '}
                {l.archive?.reviewDate ? 'Review ' + l.archive.reviewDate : 'No review date'}
              </small>
            </div>
            {!!l.archiveHistory?.length && (
              <details>
                <summary>Archive history ({l.archiveHistory.length})</summary>
                <ol>
                  {l.archiveHistory.map((h, i) => (
                    <li key={i}>
                      {h.at.slice(0, 16).replace('T', ' ')} · {h.action}
                      {h.reason ? ' · ' + h.reason : ''}
                    </li>
                  ))}
                </ol>
              </details>
            )}
            <form
              className="fields"
              onSubmit={async (e) => {
                e.preventDefault();
                const why = String(new FormData(e.currentTarget).get('why') ?? '');
                if (
                  await change((s) => ({
                    ...s,
                    leads: restoreLead(all(s), l.id, new Date().toISOString(), why),
                  }))
                )
                  openSales();
              }}
            >
              <label>
                Reactivation note
                <input name="why" maxLength={500} />
              </label>
              <button className="secondary">Reactivate inquiry</button>
            </form>
          </div>
        ))}
        {!shown.length && <p>No matching archived inquiries.</p>}
      </section>
    </>
  );
}
