// DEMO-03 / UX-08 · Replacing the workspace (load a scenario or reset the demo) is one guided, explicit step:
// preview what is removed and what is loaded, offer a copy first, require confirmation, then write once.
// The write goes through the normal versioned commit, so another tab's change makes it fail with nothing
// replaced. A failed copy never counts as a copy: replacing then needs a new, explicit decision.
import {useEffect, useMemo, useRef, useState} from 'react';
import {
  generateScenario,
  scenarioInfo,
  workspaceCounts,
  type ScenarioKey,
  type WorkspaceCounts,
} from '../../../src/scenarios.ts';
import {downloadArchive} from '../../export-workspace.ts';
import type {AppWorkspace, WorkspaceChange} from '../../workspace.ts';

const rows: [keyof WorkspaceCounts, string][] = [
  ['customers', 'Customers'],
  ['trips', 'Trips'],
  ['inquiries', 'Active inquiries'],
  ['archivedInquiries', 'Archived inquiries'],
  ['quotes', 'Quotes'],
  ['bookings', 'Bookings'],
  ['paymentMovements', 'Payments and refunds'],
  ['services', 'Services'],
  ['itineraryItems', 'Itinerary activities'],
  ['tasks', 'Tasks'],
  ['communications', 'Communications'],
  ['commissionRecords', 'Commission records'],
  ['clientPacks', 'Client packs'],
  ['attachments', 'Attachments'],
];
const size = (bytes: number) =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1048576
      ? `${Math.round(bytes / 1024)} KB`
      : `${(bytes / 1048576).toFixed(1)} MB`;

export type ReplaceTarget = {
  key: ScenarioKey;
  referenceDate: string;
  reason: 'load' | 'reset' | 'recreate';
};

export function ReplaceWorkspace({
  state,
  change,
  notice,
  target,
  onClose,
}: {
  state: AppWorkspace;
  change: WorkspaceChange;
  notice: (message: string) => void;
  target: ReplaceTarget;
  onClose: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [backup, setBackup] = useState<'none' | 'saving' | 'saved' | 'failed'>('none'),
    [backupError, setBackupError] = useState(''),
    [skipBackup, setSkipBackup] = useState(false),
    [understood, setUnderstood] = useState(false),
    [busy, setBusy] = useState(false);
  const now = useMemo(() => workspaceCounts(state), [state]);
  const next = useMemo(
    () => generateScenario(target.key, {referenceDate: target.referenceDate}),
    [target.key, target.referenceDate],
  );
  useEffect(() => heading.current?.focus(), []);
  const info = scenarioInfo[target.key];
  const ready = understood && (backup === 'saved' || skipBackup) && !busy && backup !== 'saving';

  async function saveCopy() {
    setBackup('saving');
    setBackupError('');
    try {
      await downloadArchive(state);
      setBackup('saved');
    } catch (error) {
      setBackup('failed');
      setSkipBackup(false); // A failed copy needs a new decision before anything is replaced.
      setBackupError(error instanceof Error ? error.message : 'The copy could not be created.');
    }
  }

  async function replace() {
    if (!ready) return;
    setBusy(true);
    try {
      const ok = await change(
        () =>
          generateScenario(target.key, {referenceDate: target.referenceDate})
            .snapshot as AppWorkspace,
      );
      if (ok) {
        notice(
          target.reason === 'reset'
            ? 'Workspace reset.'
            : `Workspace replaced with “${info.title}”.`,
        );
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="replace-workspace" aria-labelledby="replace-title">
      <h3 id="replace-title" tabIndex={-1} ref={heading}>
        {target.reason === 'reset' ? 'Reset workspace' : `Replace workspace with “${info.title}”`}
      </h3>
      <p>
        {info.description} Reference date {target.referenceDate}. Everything in the current
        workspace is replaced in one step; nothing is merged.
      </p>
      <div className="table-scroll">
        <table>
          <caption className="visually-hidden">What is removed and what is loaded</caption>
          <thead>
            <tr>
              <th scope="col">Records</th>
              <th scope="col">Now (removed)</th>
              <th scope="col">After</th>
            </tr>
          </thead>
          <tbody>
            {rows
              .filter(([k]) => now[k] || next.counts[k])
              .map(([k, label]) => (
                <tr key={k}>
                  <th scope="row">{label}</th>
                  <td>
                    {String(now[k])}
                    {k === 'attachments' && now.attachments
                      ? ` (${size(now.attachmentBytes)})`
                      : ''}
                  </td>
                  <td>{String(next.counts[k])}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {now.importedResearch && (
        <p className="stage-refusal">Your imported supplier research is removed as well.</p>
      )}
      {next.diagnostics.map((d) => (
        <p key={d} className="small-note">
          {d}
        </p>
      ))}
      <h4>1. Keep a copy (recommended)</h4>
      <p className="small-note">
        Downloads an unencrypted archive of every record and attachment. Keep it private. It can be
        restored later as a separate copy.
      </p>
      <div className="actions">
        <button
          type="button"
          className="secondary"
          disabled={backup === 'saving' || busy}
          onClick={() => void saveCopy()}
        >
          {backup === 'saving'
            ? 'Saving copy…'
            : backup === 'saved'
              ? 'Copy downloaded · download again'
              : 'Download a copy first'}
        </button>
      </div>
      {backup === 'failed' && (
        <p className="form-error" role="alert">
          The copy failed: {backupError} Nothing was replaced. Try again, or decide below to replace
          without a copy.
        </p>
      )}
      {backup !== 'saved' && (
        <label className="check">
          <input
            type="checkbox"
            checked={skipBackup}
            onChange={(e) => setSkipBackup(e.target.checked)}
          />
          Replace without keeping a copy
        </label>
      )}
      <h4>2. Confirm</h4>
      <label className="check">
        <input
          type="checkbox"
          checked={understood}
          onChange={(e) => setUnderstood(e.target.checked)}
        />
        I understand that the current workspace, its edits and attachments are replaced and cannot
        be recovered here.
      </label>
      <div className="actions">
        <button type="button" disabled={!ready} onClick={() => void replace()}>
          {busy
            ? 'Replacing…'
            : target.reason === 'reset'
              ? 'Reset workspace now'
              : 'Replace workspace'}
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={onClose}>
          Cancel
        </button>
      </div>
    </section>
  );
}
