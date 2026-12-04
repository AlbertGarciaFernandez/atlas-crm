import {useState} from 'react';
import {exportWorkspace} from '../export-workspace.ts';
import {initialWorkspace, travelOf, type AppWorkspace, type WorkspaceChange} from '../workspace.ts';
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
  change: WorkspaceChange;
  notice: (message: string) => void;
};

export function WorkspaceHeader({
  route,
  state,
  dark,
  toggleTheme,
  go,
  navigate,
  change,
  notice,
}: Props) {
  const [exporting, setExporting] = useState(false);
  const tripName =
    state && route?.module === 'trips' && route.entityId
      ? travelOf(state).trips.find((trip) => trip.id === route.entityId)?.destination
      : undefined;

  async function handleExport() {
    if (
      !state ||
      !confirm(
        'Export all local records, including any private agreements and attachments, as an unencrypted archive? Keep it private. It can be restored only as a separate copy (Overview).',
      )
    )
      return;

    setExporting(true);
    try {
      const url = URL.createObjectURL(await exportWorkspace(state));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'atlas-local-archive.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notice('Local archive exported. Keep it private.');
    } catch (error) {
      notice(error instanceof Error ? error.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  }

  function handleReset() {
    if (confirm('Reset all local demo data?')) void change(initialWorkspace);
  }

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
        <button
          className="secondary"
          disabled={!state || exporting}
          onClick={() => void handleExport()}
        >
          {exporting ? 'Exporting…' : 'Export local data'}
        </button>
        <button className="secondary" disabled={!state} onClick={handleReset}>
          Reset demo
        </button>
      </div>
    </header>
  );
}
