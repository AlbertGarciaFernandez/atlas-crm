// MOD-08 · Suggested next steps with their evidence and a link to the panel where each is done.
import {suggestActions} from '../src/copilot-suggestions.ts';
import {localDate} from '../src/dates.ts';
import {seedLeads} from '../src/sales.ts';
import {routeHash} from './app/route.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';

export function SuggestedActions({state, tripId}: {state: AppWorkspace; tripId?: string}) {
  const travel = travelOf(state),
    rows = suggestActions(
      {...state, travel, leads: state.leads ?? seedLeads(travel)},
      localDate(),
    ).filter((s) => !tripId || s.tripId === tripId);
  return (
    <section className="panel" aria-label="Suggested actions">
      <h2>Suggested actions</h2>
      <p className="small-note">From current records. Nothing is changed or sent.</p>
      {rows.length ? (
        <ul className="overview-list">
          {rows.slice(0, 8).map((s) => (
            <li key={s.id}>
              <div>
                <strong>{s.action}</strong>
                <small>
                  {tripId ? '' : s.destination + ' · '}
                  {s.evidence}
                </small>
              </div>
              <a href={routeHash({module: 'trips', entityId: s.tripId, panel: s.panel})}>
                Open {s.panel}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nothing to suggest right now.</p>
      )}
      {rows.length > 8 && <p className="small-note">Showing 8 of {rows.length}.</p>}
    </section>
  );
}
