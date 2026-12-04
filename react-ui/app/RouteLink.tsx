import type {ReactNode} from 'react';
import {routeHash, type Navigate, type Route} from './route.ts';

export function RouteLink({
  route,
  navigate,
  children,
  className,
  'aria-label': label,
}: {
  route: Route;
  navigate: Navigate;
  children: ReactNode;
  className?: string;
  'aria-label'?: string;
}) {
  return (
    <a
      className={className}
      aria-label={label}
      href={routeHash(route)}
      onClick={(e) => {
        if (
          e.button !== 0 ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey ||
          e.altKey ||
          e.defaultPrevented
        )
          return;
        e.preventDefault();
        navigate(route);
      }}
    >
      {children}
    </a>
  );
}
