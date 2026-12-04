// PERF-01 · Each screen is its own chunk, fetched when first visited. Once the app is idle the rest are
// fetched too, so a screen then renders at once and keeps working if the connection drops.
// Not React.lazy: Suspense holds a fallback for a few hundred milliseconds even when the code is there.
import {createContext, useContext, useEffect, useLayoutEffect, useState} from 'react';
import type {ComponentType, ReactNode} from 'react';

const loaders: (() => Promise<unknown>)[] = [];
/** Called when a screen replaces its loading notice, so focus can move to the new heading. */
export const ScreenLoaded = createContext<() => void>(() => {});

function Loading() {
  const done = useContext(ScreenLoaded);
  useLayoutEffect(() => done, [done]);
  return <p data-loading="">Opening…</p>;
}

function screen<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  type P = M[K] extends (props: infer Props) => ReactNode ? Props & object : never;
  let Loaded: ComponentType<P> | undefined;
  const fetch = () =>
    load().then((module) => {
      Loaded = module[name] as ComponentType<P>;
    });
  loaders.push(fetch);
  return function Screen(props: P) {
    const [waiting] = useState(() => !Loaded),
      [, setReady] = useState(false),
      [failed, setFailed] = useState(false);
    // Always re-render once the code is confirmed present: the preload can finish between this render and
    // the effect, and skipping the update then would leave the loading notice up for good.
    useEffect(() => {
      if (!waiting) return;
      fetch().then(
        () => setReady(true),
        () => setFailed(true),
      );
    }, [waiting]);
    if (Loaded) return <Loaded {...props} />;
    if (!failed) return <Loading />;
    return (
      <div role="alert">
        <p>This screen could not be loaded. Your saved data is not affected.</p>
        <button type="button" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    );
  };
}

export const CommunicationCenter = screen(
  () => import('../agency-automation.tsx'),
  'CommunicationCenter',
);
export const Campaigns = screen(() => import('../agency-automation.tsx'), 'Campaigns');
export const AutomationCenter = screen(
  () => import('../automation-center.tsx'),
  'AutomationCenter',
);
export const InquiryQueue = screen(() => import('../agency-queue.tsx'), 'InquiryQueue');
export const AgencyCalendar = screen(() => import('../agency-calendar.tsx'), 'AgencyCalendar');
export const CustomerIntake = screen(() => import('../intake.tsx'), 'CustomerIntake');
export const Alerts = screen(() => import('../alerts.tsx'), 'Alerts');
export const Archive = screen(() => import('../archive.tsx'), 'Archive');
export const Bookings = screen(() => import('../Bookings.tsx'), 'Bookings');
export const CommercialPages = screen(() => import('../commercial.tsx'), 'CommercialPages');
export const CommissionLedger = screen(
  () => import('../commission-ledger.tsx'),
  'CommissionLedger',
);
export const Copilot = screen(() => import('../copilot.tsx'), 'Copilot');
export const Customers = screen(() => import('../customers.tsx'), 'Customers');
export const SalesAnalytics = screen(
  () => import('../features/sales/SalesAnalytics.tsx'),
  'SalesAnalytics',
);
export const Tasks = screen(() => import('../followup.tsx'), 'Tasks');
export const Journeys = screen(() => import('../journeys.tsx'), 'Journeys');
export const Sales = screen(() => import('../sales.tsx'), 'Sales');
export const Suppliers = screen(() => import('../Suppliers.tsx'), 'Suppliers');

export function preloadScreens() {
  // A failed preload is silent: visiting the screen tries again and reports it.
  const run = () => loaders.forEach((load) => void load().catch(() => {}));
  if ('requestIdleCallback' in window) requestIdleCallback(run);
  else setTimeout(run, 500);
}
