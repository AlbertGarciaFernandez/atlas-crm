import {useEffect, useRef, useState} from 'react';
import {AtlasMark, Icon} from '../icons.tsx';
import {RouteLink} from './RouteLink.tsx';
import {areas, moduleArea, moduleLabels} from './navigation.ts';
import type {Navigate, Page} from './route.ts';

const compactKey = 'atlas-sidebar-compact';
export function readCompactSidebar() {
  try {
    return localStorage.getItem(compactKey) === 'true';
  } catch {
    return false;
  }
}
const areaIcons = [
  'overview',
  'sales',
  'trips',
  'suppliers',
  'bookings',
  'communications',
  'rules',
  'copilot',
];

export function Sidebar({
  page,
  ready,
  navigate,
  onNavigate,
  mobileOpen,
  setMobileOpen,
  compact,
  setCompact,
}: {
  page: Page;
  ready: boolean;
  navigate: Navigate;
  onNavigate: (page: Page) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  compact: boolean;
  setCompact: (value: boolean) => void;
}) {
  const [choice, setChoice] = useState<{page: Page; area: string | null}>();
  const toggle = useRef<HTMLButtonElement>(null);
  const active = moduleArea.get(page);
  const opened = choice?.page === page ? choice.area : active;
  useEffect(() => {
    try {
      localStorage.setItem(compactKey, String(compact));
    } catch {
      /* preference is optional */
    }
  }, [compact]);
  function select(target: Page) {
    if (target === page && mobileOpen) toggle.current?.focus();
    onNavigate(target);
  }

  return (
    <aside
      className={mobileOpen ? 'menu-open' : ''}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && mobileOpen && toggle.current?.getClientRects().length) {
          setMobileOpen(false);
          toggle.current.focus();
        }
      }}
    >
      <div className="brand-row">
        <RouteLink
          className="brand"
          aria-label="Atlas home"
          route={{module: 'overview'}}
          navigate={(route) => {
            if (route.module === page && mobileOpen) toggle.current?.focus();
            navigate(route);
          }}
        >
          <span>
            <AtlasMark />
          </span>
          <div>
            atlas.<small>TRAVEL OPERATIONS</small>
          </div>
        </RouteLink>
        <button
          ref={toggle}
          className="mobile-menu"
          aria-label="Toggle navigation"
          aria-controls="sidebar-navigation"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          <Icon name="menu" size={22} />
        </button>
        <button
          className="rail-toggle"
          aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => setCompact(!compact)}
        >
          <Icon name="sidebar" />
        </button>
      </div>
      <div className="nav-content" id="sidebar-navigation">
        <nav className="workspace-nav" aria-label="Workspace modules">
          {Object.entries(areas).map(([area, pages], index) => {
            const id = `nav-area-${index}`,
              expanded = opened === area;
            if (area === 'Home' || area === 'Settings') {
              const target = pages[0];
              const label = moduleLabels[target];
              return (
                <button
                  key={area}
                  className="nav-direct"
                  onClick={() => select(target)}
                  aria-label={label}
                  title={label}
                  aria-current={page === target ? 'page' : undefined}
                  disabled={!ready && target !== 'settings'}
                >
                  <Icon name={target === 'settings' ? 'rules' : 'overview'} />
                  <span>{label}</span>
                </button>
              );
            }
            return (
              <div key={area}>
                <button
                  className="nav-group"
                  aria-label={area}
                  title={area}
                  aria-controls={id}
                  aria-expanded={(expanded && !compact) || (expanded && mobileOpen)}
                  data-active={active === area || undefined}
                  onClick={() => {
                    const onMobile = !!toggle.current?.getClientRects().length;
                    if (compact && !onMobile) setCompact(false);
                    setChoice({page, area: expanded && (!compact || onMobile) ? null : area});
                  }}
                >
                  <Icon name={areaIcons[index]} />
                  <span>{area}</span>
                  <Icon name="chevron" size={13} />
                </button>
                <div className="nav-children" id={id} hidden={!expanded}>
                  {pages.map((target) => (
                    <button
                      key={target}
                      onClick={() => select(target)}
                      aria-current={target === page ? 'page' : undefined}
                      disabled={!ready}
                    >
                      <Icon name={target} size={16} />
                      {moduleLabels[target]}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
        <a className="legacy-link" href={new URL('../legacy.html', import.meta.url).href}>
          Legacy interface ↗
        </a>
        <footer>
          <span className="local-dot" /> LOCAL WORKSPACE
        </footer>
      </div>
    </aside>
  );
}
