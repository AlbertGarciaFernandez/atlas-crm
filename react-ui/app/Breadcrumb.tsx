import {RouteLink} from './RouteLink.tsx';
import {moduleArea, tripPanelLabel} from './navigation.ts';
import type {Navigate, Route} from './route.ts';

export function Breadcrumb({
  route,
  label,
  tripName,
  navigate,
}: {
  route: Route | null;
  label?: string;
  tripName?: string;
  navigate: Navigate;
}) {
  const section = route ? moduleArea.get(route.module) : undefined;
  const trip = route?.module === 'trips' && route.entityId && tripName ? route : null;
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      {route?.module === 'overview' ? (
        <span>Workspace</span>
      ) : (
        <RouteLink route={{module: 'overview'}} navigate={navigate}>
          Workspace
        </RouteLink>
      )}
      {section && section !== 'Home' && section !== label && (
        <>
          <span aria-hidden="true">/</span>
          <span>{section}</span>
        </>
      )}
      <span aria-hidden="true">/</span>
      {trip ? (
        <>
          <RouteLink route={{module: 'trips'}} navigate={navigate}>
            {label}
          </RouteLink>
          <span aria-hidden="true">/</span>
          {trip.panel === 'overview' ? (
            <strong aria-current="page">{tripName}</strong>
          ) : (
            <>
              <RouteLink
                route={{module: 'trips', entityId: trip.entityId, panel: 'overview'}}
                navigate={navigate}
              >
                {tripName}
              </RouteLink>
              <span aria-hidden="true">/</span>
              <strong aria-current="page">{tripPanelLabel[trip.panel]}</strong>
            </>
          )}
        </>
      ) : (
        <strong aria-current="page">{route ? (label ?? 'Workspace') : 'Unknown link'}</strong>
      )}
    </nav>
  );
}
