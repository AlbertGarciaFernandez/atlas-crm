import {useState} from 'react';
import {exportWorkspace} from '../../export-workspace.ts';
import {Panel} from '../../ui/layout.tsx';
import {initialWorkspace, type AppWorkspace, type WorkspaceChange} from '../../workspace.ts';

type Props = {
  state: AppWorkspace | null;
  failed: boolean;
  change: WorkspaceChange;
  notice: (message: string) => void;
};

export function LocalDataActions({state, failed, change, notice}: Props) {
  const [pending, setPending] = useState<'export' | 'reset' | null>(null);

  async function handleExport() {
    if (
      !state ||
      pending ||
      !confirm(
        'Export local records and attachments as an unencrypted archive? Keep it private. It can only be restored as a separate copy.',
      )
    )
      return;
    setPending('export');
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
      setPending(null);
    }
  }

  async function handleReset() {
    if (
      !state ||
      pending ||
      !confirm(
        'Replace your current workspace, including edits, imported research and attachments, with the original synthetic demo? To keep a copy, cancel and use Export local data first.',
      )
    )
      return;
    setPending('reset');
    try {
      await change(initialWorkspace);
    } finally {
      setPending(null);
    }
  }

  return (
    <Panel title="Local data" label="Local data">
      <p>Export an unencrypted copy of your workspace and attachments. Keep it private.</p>
      <button className="secondary" disabled={!state || !!pending} onClick={handleExport}>
        {pending === 'export' ? 'Exporting…' : 'Export local data'}
      </button>
      <h3>Reset demo</h3>
      <p>
        Replace the current workspace with the original demo. Export a copy first to keep edits,
        imported research and attachments.
      </p>
      {!state && (
        <p>
          {failed
            ? 'Atlas could not read the current workspace. Export and reset are unavailable.'
            : 'Opening workspace…'}
        </p>
      )}
      <button className="secondary" disabled={!state || !!pending} onClick={handleReset}>
        {pending === 'reset' ? 'Resetting…' : 'Reset demo'}
      </button>
    </Panel>
  );
}
