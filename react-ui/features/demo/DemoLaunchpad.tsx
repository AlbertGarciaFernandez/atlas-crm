import type {Travel} from '../../../src/travel.ts';
import {RouteLink} from '../../app/RouteLink.tsx';
import type {Navigate, Source, TripPanel, TripRoute} from '../../app/route.ts';

export function DemoLaunchpad({
  travel,
  navigate,
}: {
  travel: Travel | undefined;
  navigate: Navigate;
}) {
  // Only offer links to the original sample records still present in storage.
  const trip = travel?.trips.find(
    (t) => t.id === 't1' && t.customerId === 'c1' && t.destination === 'Orlando',
  );
  const booking = trip && travel?.bookings.find((b) => b.tripId === trip.id && b.id === 'b1');
  const sample = (panel: TripPanel, source?: Source): TripRoute => ({
    module: 'trips',
    entityId: 't1',
    panel,
    source,
  });
  return (
    <section className="panel demo-launchpad" aria-labelledby="demo-launchpad-title">
      <div>
        <p className="eyebrow">Demo data · Saved in this browser</p>
        <h2 id="demo-launchpad-title">Start with a sample travel file</h2>
        <p>
          {trip
            ? 'Follow the Orlando example, or go straight to your existing trips. Opening these links won’t change any records.'
            : 'The Orlando sample isn’t in this workspace. Continue with the trips saved here.'}
        </p>
        <div className="actions">
          {trip && (
            <RouteLink className="button-link" route={sample('overview')} navigate={navigate}>
              Explore sample data
            </RouteLink>
          )}
          <RouteLink
            className="button-link secondary"
            route={{module: 'trips'}}
            navigate={navigate}
          >
            Continue working
          </RouteLink>
        </div>
      </div>
      {trip && (
        <ol aria-label="Sample walkthrough">
          <li>
            <RouteLink route={sample('overview')} navigate={navigate}>
              Open the Orlando travel file
            </RouteLink>
          </li>
          <li>
            <RouteLink route={sample('itinerary')} navigate={navigate}>
              Review the sample itinerary
            </RouteLink>
          </li>
          {booking && (
            <li>
              <RouteLink
                route={sample('reservations', {kind: 'booking', id: booking.id})}
                navigate={navigate}
              >
                Inspect the sample booking
              </RouteLink>
            </li>
          )}
        </ol>
      )}
    </section>
  );
}
