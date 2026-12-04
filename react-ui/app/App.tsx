import {useEffect, useRef, useState} from 'react';
import {preloadScreens, ScreenLoaded} from './screens.tsx';
import {Sidebar, readCompactSidebar} from './Sidebar.tsx';
import {WorkspaceHeader} from './WorkspaceHeader.tsx';
import {WorkspacePage} from './WorkspacePage.tsx';
import {useWorkspaceNavigation} from './useWorkspaceNavigation.ts';
import {useWorkspaceSession} from './useWorkspaceSession.ts';
import {Settings} from '../features/settings/Settings.tsx';

function readDarkTheme() {
  try {
    return localStorage.getItem('atlas-theme') === 'dark';
  } catch {
    return false;
  }
}

export function App() {
  const [compact, setCompact] = useState(readCompactSidebar);
  const [dark, setDark] = useState(readDarkTheme);
  const main = useRef<HTMLElement>(null);
  const session = useWorkspaceSession();
  const {state, message, failed, externalChange, change, setMessage, clearIdleMessage} = session;
  const {route, go, navigate, goIfCurrent, openTrip, menuOpen, setMenuOpen, screenLoaded} =
    useWorkspaceNavigation({
      main,
      ready: !!state,
      clearIdleMessage,
    });
  const isSettings = route?.module === 'settings';

  useEffect(preloadScreens, []);

  function toggleTheme() {
    setDark((value) => !value);
  }

  useEffect(() => {
    const theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('atlas-theme', theme);
    } catch {
      // The current theme still works when preferences cannot be saved.
    }
  }, [dark]);

  return (
    <div className={compact ? 'shell compact' : 'shell'}>
      <a
        className="skip"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Skip to content
      </a>
      <Sidebar
        page={route?.module ?? 'overview'}
        ready={!!state}
        navigate={go}
        onNavigate={navigate}
        mobileOpen={menuOpen}
        setMobileOpen={setMenuOpen}
        compact={compact}
        setCompact={setCompact}
      />
      <main id="main" tabIndex={-1} ref={main}>
        <WorkspaceHeader
          route={route}
          state={state}
          dark={dark}
          toggleTheme={toggleTheme}
          go={go}
          navigate={navigate}
        />
        <div role="status" aria-label="Workspace notice" aria-live="polite" className="notice">
          {message}
        </div>
        {externalChange && (
          <p className="banner" role="alert">
            Another tab changed this workspace. Copy any unsaved fields before reloading. Atlas will
            not overwrite the newer copy.
          </p>
        )}
        {isSettings ? (
          <Settings
            state={state}
            failed={failed}
            dark={dark}
            toggleTheme={toggleTheme}
            compact={compact}
            setCompact={setCompact}
            change={change}
            notice={setMessage}
          />
        ) : state ? (
          <ScreenLoaded.Provider value={screenLoaded}>
            <WorkspacePage
              state={state}
              route={route}
              change={change}
              go={go}
              goIfCurrent={goIfCurrent}
              navigate={navigate}
              openTrip={openTrip}
              notice={setMessage}
            />
          </ScreenLoaded.Provider>
        ) : (
          <p>{failed ? 'Local storage unavailable.' : 'Opening workspace…'}</p>
        )}
      </main>
    </div>
  );
}
