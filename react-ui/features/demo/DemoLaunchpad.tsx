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
        <p className="eyebrow">Getting started</p>
        <h2 id="demo-launchpad-title">Pick up a travel file</h2>
        <p>
          {trip
            ? 'Start from the Orlando trip, or go straight to your trips. Opening these links doesn’t change any records.'
            : 'Continue with the trips saved in this workspace.'}
        </p>
        <div className="actions">
          {trip && (
            <RouteLink className="button-link" route={sample('overview')} navigate={navigate}>
              Open the Orlando trip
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
        <ol aria-label="Walkthrough">
          <li>
            <RouteLink route={sample('overview')} navigate={navigate}>
              Open the Orlando travel file
            </RouteLink>
          </li>
          <li>
            <RouteLink route={sample('itinerary')} navigate={navigate}>
              Review the itinerary
            </RouteLink>
          </li>
          {booking && (
            <li>
              <RouteLink
                route={sample('reservations', {kind: 'booking', id: booking.id})}
                navigate={navigate}
              >
                Check the booking and payments
              </RouteLink>
            </li>
          )}
        </ol>
      )}
    </section>
  );
}
