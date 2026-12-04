import {useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject} from 'react';
import {parseRoute, routeHash, sourceKey, type Route, type Page} from './route.ts';

export function useWorkspaceNavigation({
  main,
  ready,
  clearIdleMessage,
}: {
  main: RefObject<HTMLElement | null>;
  ready: boolean;
  clearIdleMessage: () => void;
}) {
  const [hash, setHash] = useState(() => location.hash);
  const [menuOpen, setMenuOpen] = useState(false);
  const route = parseRoute(hash);
  const currentHash = useRef(hash);
  const navigationVersion = useRef(0);

  const syncHash = useCallback(() => {
    if (currentHash.current === location.hash) return;
    currentHash.current = location.hash;
    navigationVersion.current++;
    setHash(location.hash);
    clearIdleMessage();
    setMenuOpen(false);
  }, [clearIdleMessage]);
  useEffect(() => {
    window.addEventListener('popstate', syncHash);
    window.addEventListener('hashchange', syncHash);
    return () => {
      window.removeEventListener('popstate', syncHash);
      window.removeEventListener('hashchange', syncHash);
    };
  }, [syncHash]);
  function go(to: Route) {
    const next = routeHash(to);
    if (next !== location.hash) {
      history.pushState(null, '', next);
      syncHash();
    } else setMenuOpen(false);
  }
  function navigate(p: Page) {
    go({module: p});
  }
  // A save started by the previous screen may complete after Back or a module change.
  const version = navigationVersion.current;
  function goIfCurrent(to: Route) {
    if (version === navigationVersion.current) go(to);
  }
  function openTrip(id: string) {
    goIfCurrent({module: 'trips', entityId: id, panel: 'overview'});
  }
  const previousRoute = useRef<Route | null>(null);
  // A screen still loading has no heading yet: wait, then run the focus rules once it is there.
  const [loaded, setLoaded] = useState(0);
  const waitingFocus = useRef<Element | null>(null);
  const screenLoaded = useCallback(() => setLoaded((n) => n + 1), []);
  useLayoutEffect(() => {
    const route = parseRoute(hash);
    if ((!ready && route?.module !== 'settings') || !main.current) return;
    // Remember where focus was while waiting: if the person has moved since, leave it there.
    if (main.current.querySelector('[data-loading]')) {
      waitingFocus.current = document.activeElement;
      return;
    }
    const waited = waitingFocus.current;
    waitingFocus.current = null;
    const moved =
      waited && document.activeElement !== waited && document.activeElement !== document.body;
    if (moved) {
      previousRoute.current = route;
      return;
    }
    const region = main.current,
      previous = previousRoute.current;
    previousRoute.current = route;
    const source = route?.source,
      sourceTarget =
        source &&
        region.querySelector<HTMLElement>(`[data-route-source="${CSS.escape(sourceKey(source))}"]`);
    if (sourceTarget) {
      sourceTarget.focus();
      return;
    }
    const detail = region.querySelector<HTMLElement>('[data-route-detail]');
    const sameFile =
      route?.module === 'trips' &&
      previous?.module === 'trips' &&
      (!previous.entityId || previous.entityId === route.entityId);
    const tab =
      sameFile &&
      route.entityId &&
      detail &&
      region.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (tab) {
      if (document.activeElement !== tab) tab.focus();
      return;
    }
    (detail ?? region.querySelector('h1'))?.focus();
  }, [hash, ready, main, loaded]);
  return {route, go, navigate, goIfCurrent, openTrip, menuOpen, setMenuOpen, screenLoaded};
}
