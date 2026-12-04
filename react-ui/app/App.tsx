import {useEffect, useRef, useState} from 'react';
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
  const {route, go, navigate, goIfCurrent, openTrip, menuOpen, setMenuOpen} =
    useWorkspaceNavigation({
      main,
      ready: !!state,
      clearIdleMessage,
    });
  const isSettings = route?.module === 'settings';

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
        <div className="banner">
          <span className="local-dot" /> <strong>Demo workspace</strong>
          <span>Research-derived supplier names · Synthetic travel data</span>
        </div>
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
        ) : (
          <p>{failed ? 'Local storage unavailable.' : 'Opening workspace…'}</p>
        )}
      </main>
    </div>
  );
}
