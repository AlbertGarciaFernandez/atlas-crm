import {travelOf, type AppWorkspace} from '../workspace.ts';
import {Breadcrumb} from './Breadcrumb.tsx';
import {moduleLabels} from './navigation.ts';
import {QuickJump} from './QuickJump.tsx';
import type {Navigate, Page, Route} from './route.ts';

type Props = {
  route: Route | null;
  state: AppWorkspace | null;
  dark: boolean;
  toggleTheme: () => void;
  go: Navigate;
  navigate: (page: Page) => void;
};

export function WorkspaceHeader({route, state, dark, toggleTheme, go, navigate}: Props) {
  const tripName =
    state && route?.module === 'trips' && route.entityId
      ? travelOf(state).trips.find((trip) => trip.id === route.entityId)?.destination
      : undefined;

  return (
    <header>
      <Breadcrumb
        route={route}
        label={moduleLabels[route?.module ?? 'overview']}
        tripName={tripName}
        navigate={go}
      />
      <div className="header-actions">
        <QuickJump navigate={navigate} ready={!!state} />
        <button
          className="secondary theme-toggle"
          aria-pressed={dark}
          aria-label="Dark mode"
          onClick={toggleTheme}
        >
          {dark ? 'Light mode' : 'Dark mode'}
        </button>
      </div>
    </header>
  );
}
