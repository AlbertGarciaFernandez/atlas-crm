import {ArchiveRestore} from '../../archive-restore.tsx';
import {Heading, Panel} from '../../ui/layout.tsx';
import type {AppWorkspace, WorkspaceChange} from '../../workspace.ts';
import {LocalDataActions} from './LocalDataActions.tsx';
import {DemoScenarios} from './DemoScenarios.tsx';
import {SampleDataLoader} from '../../sample-data.tsx';

type Props = {
  state: AppWorkspace | null;
  failed: boolean;
  dark: boolean;
  toggleTheme: () => void;
  compact: boolean;
  setCompact: (compact: boolean) => void;
  change: WorkspaceChange;
  notice: (message: string) => void;
};

export function Settings({
  state,
  failed,
  dark,
  toggleTheme,
  compact,
  setCompact,
  change,
  notice,
}: Props) {
  return (
    <>
      <Heading
        eyebrow="ATLAS · WORKSPACE"
        title="Settings"
        description="Set your appearance and manage the data stored in this browser."
      />
      <Panel title="Appearance" label="Appearance">
        <p>These preferences stay in this browser and are not part of your workspace archive.</p>
        <div className="actions">
          <button className="secondary" aria-pressed={dark} onClick={toggleTheme}>
            Dark mode
          </button>
          <button className="secondary" aria-pressed={compact} onClick={() => setCompact(!compact)}>
            Compact desktop sidebar
          </button>
        </div>
      </Panel>
      <DemoScenarios state={state} change={change} notice={notice} />
      {state && <SampleDataLoader state={state} change={change} />}
      <LocalDataActions state={state} failed={failed} change={change} notice={notice} />
      <ArchiveRestore />
    </>
  );
}
