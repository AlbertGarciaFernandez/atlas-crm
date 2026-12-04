import {useState, type FormEvent} from 'react';
import {addCompanion, removeCompanion, copyCompanion, type Companion} from '../src/companions.ts';
import {Table} from './ui/table.tsx';
import {travelOf, type AppWorkspace} from './workspace.ts';
type Props = {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
};
const types = ['adult', 'child', 'infant'] as const;
export function Companions({state, change, customerId}: Props & {customerId: string}) {
  const rows = (state.companions ?? []).filter((r) => r.customerId === customerId),
    [busy, setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          companions: addCompanion(s.companions ?? [], travelOf(s), {
            id: crypto.randomUUID(),
            customerId,
            firstName: String(f.get('first')),
            lastName: String(f.get('last')),
            type: String(f.get('type')) as Companion['type'],
          }),
        }))
      )
        form.reset();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>Saved travel companions</h2>
      <p>
        Reusable traveler profiles. Age category must be checked for each departure. Removing a
        saved profile does not alter historical travel records.
      </p>
      <form className="fields" onSubmit={save}>
        <label>
          Companion first name
          <input name="first" required maxLength={100} />
        </label>
        <label>
          Companion last name
          <input name="last" required maxLength={100} />
        </label>
        <label>
          Default age category
          <select name="type">
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <button disabled={busy}>Save companion</button>
      </form>
      {rows.length > 0 && (
        <Table
          heads={['Companion', 'Age category', '']}
          rows={rows.map((c) => [
            <strong key="n">
              {c.firstName} {c.lastName}
            </strong>,
            c.type,
            <button
              key="r"
              className="secondary"
              onClick={() => {
                if (confirm('Remove saved companion? Existing trips stay unchanged.'))
                  void change((s) => ({
                    ...s,
                    companions: removeCompanion(s.companions ?? [], customerId, c.id),
                  }));
              }}
            >
              Remove saved companion
            </button>,
          ])}
        />
      )}
      {!rows.length && <p>No saved companions.</p>}
    </section>
  );
}
export function CopyCompanion({state, change, tripId}: Props & {tripId: string}) {
  const t = travelOf(state).trips.find((t) => t.id === tripId),
    rows = (state.companions ?? []).filter(
      (c) =>
        c.customerId === t?.customerId &&
        !(state.travelers ?? []).some((r) => r.tripId === tripId && r.companionId === c.id),
    );
  const [selected, setSelected] = useState(''),
    [type, setType] = useState<Companion['type']>('adult'),
    [busy, setBusy] = useState(false);
  if (!rows.length) return null;
  return (
    <form
      className="fields"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          if (
            await change((s) => ({
              ...s,
              travelers: copyCompanion(s.travelers ?? [], s.companions ?? [], travelOf(s), {
                tripId,
                companionId: selected,
                travelerId: crypto.randomUUID(),
                type,
              }),
            }))
          )
            setSelected('');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Saved companion
        <select
          aria-label="Saved companion"
          value={selected}
          required
          onChange={(e) => {
            setSelected(e.target.value);
            setType(rows.find((c) => c.id === e.target.value)?.type ?? 'adult');
          }}
        >
          <option value="">Select…</option>
          {rows.map((c) => (
            <option key={c.id} value={c.id}>
              {c.firstName} {c.lastName}
            </option>
          ))}
        </select>
      </label>
      <label>
        Age category for this trip
        <select value={type} onChange={(e) => setType(e.target.value as Companion['type'])}>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <button disabled={busy || !selected}>Copy companion to trip</button>
    </form>
  );
}
