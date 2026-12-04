import {useState, type FormEvent} from 'react';
import type {Alert} from '../src/alerts.ts';
import {createTask} from '../src/followup.ts';
import {addDays} from '../src/dates.ts';
import type {AppWorkspace} from './workspace.ts';
import {travelOf} from './workspace.ts';
type Change = (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
/** Schedule the next follow-up for an alert as a local task. The alert's source is not changed. */
export function NextAction({
  alert,
  reference,
  change,
}: {
  alert: Alert;
  reference: string;
  change: Change;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  if (!open)
    return (
      <button className="secondary" onClick={() => setOpen(true)}>
        Schedule next action
      </button>
    );
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          tasks: createTask(s.tasks ?? [], travelOf(s), {
            id: crypto.randomUUID(),
            customerId: alert.customerId,
            tripId: alert.tripId,
            title: String(f.get('title') ?? ''),
            due: String(f.get('due') ?? ''),
            priority: alert.severity === 'high' ? 'high' : 'normal',
          }),
        }))
      )
        setOpen(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="fields" onSubmit={save} aria-label={'Next action for ' + alert.title}>
      <label>
        Next action
        <input name="title" required maxLength={180} defaultValue={'Follow up: ' + alert.title} />
      </label>
      <label>
        Next action date
        <input
          type="date"
          name="due"
          required
          min={reference}
          defaultValue={addDays(reference, 1)}
        />
      </label>
      <button disabled={busy}>Save next action</button>
      <button type="button" className="secondary" onClick={() => setOpen(false)}>
        Cancel
      </button>
    </form>
  );
}
