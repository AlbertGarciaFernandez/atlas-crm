import {useState} from 'react';
import {addSampleData, hasSampleData, sampleFiles} from '../src/sample-data.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';

/** Adds fictional customers, itineraries, quotes and inquiries next to what is already there. No suppliers, bookings or payments. */
export function SampleDataLoader({
  state,
  change,
}: {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false),
    [done, setDone] = useState(false),
    loaded = hasSampleData(travelOf(state));
  return (
    <section className="panel" aria-label="Sample data">
      <h2>Sample customers, quotes and itineraries</h2>
      <p>
        Adds {sampleFiles.length} fictional customers, each with a trip, a day-by-day itinerary, a
        quote and the inquiry it answers. Nothing already in this workspace is changed or removed,
        and no suppliers, bookings or payments are created.
      </p>
      {loaded ? (
        <p>{done ? 'Sample data added. ' : ''}Sample records are loaded and marked “(sample)”.</p>
      ) : (
        <button
          disabled={busy}
          onClick={async () => {
            if (
              !confirm(
                'Add fictional sample customers, quotes and itineraries to this workspace? Existing records stay as they are.',
              )
            )
              return;
            setBusy(true);
            try {
              if (await change((s) => ({...s, ...addSampleData(s, travelOf(s))}))) setDone(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          Add sample customers, quotes and itineraries
        </button>
      )}
    </section>
  );
}
