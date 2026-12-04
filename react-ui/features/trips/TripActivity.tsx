// MOD-03 · The travel file's recorded activity (newest first), each entry linking to the panel that holds
// the record. Only stored timestamps are shown; see src/trip-activity.ts.
import {tripActivity, type ActivityPanel} from '../../../src/trip-activity.ts';
import type {Navigate} from '../../app/route.ts';
import {travelOf, type AppWorkspace} from '../../workspace.ts';

const panelLabel: Record<ActivityPanel, string> = {
  reservations: 'Reservations & payments',
  documents: 'Documents',
  publication: 'Client pack',
  commissions: 'Commissions',
  activity: 'Tasks',
};
const when = (at: string) =>
  new Date(at).toLocaleString('en-GB', {dateStyle: 'medium', timeStyle: 'short'});

export function TripActivity({
  state,
  tripId,
  go,
}: {
  state: AppWorkspace;
  tripId: string;
  go: Navigate;
}) {
  const rows = tripActivity({...state, travel: travelOf(state)}, tripId);
  return (
    <section className="panel" aria-labelledby="file-activity-title">
      <h2 id="file-activity-title">File activity</h2>
      <p className="small-note">
        What was recorded in this file, newest first, at the time it was recorded. Quotes and due
        dates are not events; nothing here is estimated.
      </p>
      {rows.length ? (
        <ol className="file-activity">
          {rows.map((r, i) => (
            <li key={r.at + r.title + i}>
              <time dateTime={r.at}>{when(r.at)}</time>
              <div>
                <strong>{r.title}</strong>
                <small>{r.detail}</small>
              </div>
              {r.panel && r.panel !== 'activity' && (
                <button
                  type="button"
                  className="secondary"
                  aria-label={`Open ${panelLabel[r.panel]} for: ${r.title}, ${r.detail}`}
                  onClick={() => go({module: 'trips', entityId: tripId, panel: r.panel!})}
                >
                  Open {panelLabel[r.panel]}
                </button>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p>Nothing recorded in this file yet.</p>
      )}
    </section>
  );
}
