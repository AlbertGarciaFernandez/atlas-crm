// DEMO-03 · Choose a demo scenario and preview it before anything is replaced.
import {useState} from 'react';
import {localDate} from '../../../src/dates.ts';
import {
  isSameScenario,
  scenarioInfo,
  scenarioKeys,
  type ScenarioKey,
} from '../../../src/scenarios.ts';
import {Panel} from '../../ui/layout.tsx';
import type {AppWorkspace, WorkspaceChange} from '../../workspace.ts';
import {ReplaceWorkspace, type ReplaceTarget} from './ReplaceWorkspace.tsx';

export function DemoScenarios({
  state,
  change,
  notice,
}: {
  state: AppWorkspace | null;
  change: WorkspaceChange;
  notice: (message: string) => void;
}) {
  // Starts on the scenario that is loaded, so a reset never swaps the agency by accident.
  const [key, setKey] = useState<ScenarioKey>(state?.scenario?.key ?? 'original-samples'),
    [referenceDate, setReferenceDate] = useState(localDate()),
    [target, setTarget] = useState<ReplaceTarget>();
  const current = state?.scenario;
  const same = isSameScenario(current, key, referenceDate);
  return (
    <Panel title="Sample workspaces" label="Sample workspaces">
      <p>
        {current
          ? `Loaded from “${scenarioInfo[current.key].title}”, reference date ${current.referenceDate}. Edits made since then are part of this workspace.`
          : 'This workspace was not loaded from a scenario, or predates scenarios.'}
      </p>
      {state && target ? (
        <ReplaceWorkspace
          state={state}
          change={change}
          notice={notice}
          target={target}
          onClose={() => setTarget(undefined)}
        />
      ) : (
        <>
          <fieldset>
            <legend>Scenario</legend>
            {scenarioKeys.map((k) => (
              <label key={k} className="check scenario-option">
                <input
                  type="radio"
                  name="scenario"
                  checked={key === k}
                  onChange={() => setKey(k)}
                />
                <span>
                  <strong>{scenarioInfo[k].title}</strong> · {scenarioInfo[k].description}
                </span>
              </label>
            ))}
          </fieldset>
          <div className="fields">
            <label>
              Reference date
              <input
                type="date"
                value={referenceDate}
                required
                onChange={(e) => setReferenceDate(e.target.value)}
              />
            </label>
          </div>
          {same ? (
            <>
              <p role="status">
                This scenario is already loaded with this reference date. Loading it again changes
                nothing and keeps your edits.
              </p>
              <button
                className="secondary"
                disabled={!state}
                onClick={() => setTarget({key, referenceDate, reason: 'recreate'})}
              >
                Recreate from scratch…
              </button>
            </>
          ) : (
            <button
              disabled={!state || !referenceDate}
              onClick={() => setTarget({key, referenceDate, reason: 'load'})}
            >
              Preview replacement
            </button>
          )}
        </>
      )}
    </Panel>
  );
}
