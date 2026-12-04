import {CommunicationCenter, Campaigns} from '../agency-automation.tsx';
import {AutomationCenter} from '../automation-center.tsx';
import {InquiryQueue} from '../agency-queue.tsx';
import {AgencyCalendar} from '../agency-calendar.tsx';
import {CustomerIntake} from '../intake.tsx';
import {Alerts} from '../alerts.tsx';
import {Archive} from '../archive.tsx';
import {Bookings} from '../Bookings.tsx';
import {CommercialPages} from '../commercial.tsx';
import {CommissionLedger} from '../commission-ledger.tsx';
import {Copilot} from '../copilot.tsx';
import {Customers} from '../customers.tsx';
import {Overview} from '../features/overview/Overview.tsx';
import {SalesAnalytics} from '../features/sales/SalesAnalytics.tsx';
import {Tasks} from '../followup.tsx';
import {Journeys} from '../journeys.tsx';
import {Sales} from '../sales.tsx';
import {Suppliers} from '../Suppliers.tsx';
import {Heading} from '../ui/layout.tsx';
import type {AppWorkspace, WorkspaceChange} from '../workspace.ts';
import type {Navigate, Page, Route} from './route.ts';

type Props = {
  state: AppWorkspace;
  route: Route | null;
  change: WorkspaceChange;
  go: Navigate;
  goIfCurrent: Navigate;
  navigate: (page: Page) => void;
  openTrip: (id: string) => void;
  notice: (message: string) => void;
};

export function WorkspacePage({
  state,
  route,
  change,
  go,
  goIfCurrent,
  navigate,
  openTrip,
  notice,
}: Props) {
  if (!route) {
    return (
      <>
        <Heading
          eyebrow="ATLAS · TRAVEL OPERATIONS"
          title="Workspace link not recognized"
          description="Open a module from the navigation, or return to the overview."
        />
        <button onClick={() => navigate('overview')}>Return to overview</button>
      </>
    );
  }

  const page = route.module;
  switch (page) {
    case 'overview':
      return <Overview state={state} navigate={navigate} go={go} />;
    case 'suppliers':
      return <Suppliers state={state} change={change} notice={notice} />;
    case 'sales':
      return <Sales state={state} change={change} openTrip={openTrip} />;
    case 'analytics':
      return <SalesAnalytics state={state} />;
    case 'agency-automation':
    case 'rules':
    case 'reminders':
    case 'automation':
      return (
        <AutomationCenter
          key={page}
          state={state}
          change={change}
          notice={notice}
          initial={
            page === 'agency-automation' ? 'follow-ups' : page === 'automation' ? 'checks' : 'rules'
          }
        />
      );
    case 'communications':
      return <CommunicationCenter state={state} change={change} />;
    case 'campaigns':
      return <Campaigns state={state} change={change} />;
    case 'intake':
      return (
        <CustomerIntake state={state} change={change} openInbox={() => navigate('inquiries')} />
      );
    case 'inquiries':
      return <InquiryQueue state={state} change={change} openTrip={openTrip} />;
    case 'calendar':
      return <AgencyCalendar state={state} go={go} />;
    case 'commission-ledger':
      return <CommissionLedger state={state} change={change} openTrip={openTrip} />;
    case 'archive':
      return <Archive state={state} change={change} openSales={() => navigate('sales')} />;
    case 'alerts':
      return <Alerts state={state} change={change} go={go} />;
    case 'tasks':
      return <Tasks state={state} change={change} sourceId={route.source?.id} />;
    case 'copilot':
      return <Copilot state={state} />;
    case 'customers':
      return <Customers state={state} change={change} openTrip={openTrip} />;
    case 'trips':
    case 'portal':
      return (
        <Journeys
          key={page}
          state={state}
          change={change}
          portal={page === 'portal'}
          route={route}
          go={goIfCurrent}
        />
      );
    case 'bookings':
      return <Bookings state={state} change={change} openTrip={openTrip} />;
    case 'settings':
      return null; // App renders Settings even when the workspace cannot be read.
    default:
      return (
        <CommercialPages key={page} page={page} state={state} change={change} notice={notice} />
      );
  }
}
