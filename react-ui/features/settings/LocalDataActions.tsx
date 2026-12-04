import {useState} from 'react';
import {localDate} from '../../../src/dates.ts';
import {downloadArchive} from '../../export-workspace.ts';
import {Panel} from '../../ui/layout.tsx';
import type {AppWorkspace, WorkspaceChange} from '../../workspace.ts';
import {ReplaceWorkspace} from './ReplaceWorkspace.tsx';

type Props = {
  state: AppWorkspace | null;
  failed: boolean;
  change: WorkspaceChange;
  notice: (message: string) => void;
};

export function LocalDataActions({state, failed, change, notice}: Props) {
  const [pending, setPending] = useState<'export' | null>(null),
    [resetting, setResetting] = useState(false);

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
      await downloadArchive(state);
      notice('Local archive exported. Keep it private.');
    } catch (error) {
      notice(error instanceof Error ? error.message : 'Export failed.');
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
      <h3>Reset workspace</h3>
      <p>
        Replace the current workspace with the full agency, dated from today. You will see what is
        removed and can keep a copy before anything changes.
      </p>
      {!state && (
        <p>
          {failed
            ? 'Atlas could not read the current workspace. Export and reset are unavailable.'
            : 'Opening workspace…'}
        </p>
      )}
      {state && resetting ? (
        <ReplaceWorkspace
          state={state}
          change={change}
          notice={notice}
          target={{key: 'full', referenceDate: localDate(), reason: 'reset'}}
          onClose={() => setResetting(false)}
        />
      ) : (
        <button
          className="secondary"
          disabled={!state || !!pending}
          onClick={() => setResetting(true)}
        >
          Reset workspace
        </button>
      )}
    </Panel>
  );
}
