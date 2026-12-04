import {useEffect, useState} from 'react';
import {decodeArchive, inspectArchive, type ArchiveSummary} from '../src/workspace-archive.ts';
import {listRestoredCopies, saveRestoredCopy} from './restore-space.ts';
const labelOf = (k: string) =>
  k
    .replace(/^travel\./, '')
    .replace(/([A-Z])/g, ' $1')
    .toLowerCase();
/** Inspect an archive and restore it into a separate local copy. The live workspace is never replaced. */
export function ArchiveRestore() {
  const [file, setFile] = useState<{name: string; text: string; summary: ArchiveSummary} | null>(
      null,
    ),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [copies, setCopies] = useState<{id: string; restoredAt: string; fileName: string}[]>([]),
    [done, setDone] = useState('');
  const refresh = () =>
    listRestoredCopies()
      .then(setCopies)
      .catch(() => setCopies([]));
  useEffect(() => {
    void refresh();
  }, []);
  async function choose(input: HTMLInputElement) {
    const f = input.files?.[0];
    setError('');
    setDone('');
    setFile(null);
    if (!f) return;
    try {
      const text = await f.text();
      setFile({name: f.name, text, summary: inspectArchive(text).summary});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read this archive.');
    } finally {
      input.value = '';
    }
  }
  async function restore() {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const {workspace} = decodeArchive(file.text);
      await saveRestoredCopy({
        id: crypto.randomUUID(),
        restoredAt: new Date().toISOString(),
        fileName: file.name,
        summary: file.summary,
        workspace,
      });
      setDone(
        'Archive restored into a separate local copy. Your current workspace was not changed.',
      );
      setFile(null);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Restore failed.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel" aria-label="Restore a local archive">
      <h2>Restore a local archive (separate copy)</h2>
      <p>
        An Atlas archive is a private, unencrypted file with every record and attachment. Restoring
        checks it first and stores it as a separate copy; it never replaces the workspace you are
        using.
      </p>
      <label>
        Archive file
        <input
          type="file"
          accept="application/json,.json"
          disabled={busy}
          onChange={(e) => void choose(e.currentTarget)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {file && (
        <div aria-label="Archive contents">
          <p>
            {file.name} · exported {file.summary.exportedAt.slice(0, 16).replace('T', ' ')} · format
            version {file.summary.archiveVersion} · not encrypted
          </p>
          <ul>
            {Object.entries(file.summary.collections)
              .filter(([, n]) => n > 0)
              .map(([k, n]) => (
                <li key={k}>
                  {n} {labelOf(k)}
                </li>
              ))}
            <li>
              {file.summary.attachments.count} attachment(s) ·{' '}
              {(file.summary.attachments.bytes / 1024).toFixed(1)} KB
            </li>
          </ul>
          <button disabled={busy} onClick={() => void restore()}>
            Restore into a separate copy
          </button>
        </div>
      )}
      {done && <p role="status">{done}</p>}
      {copies.length > 0 && (
        <p className="small-note">
          {copies.length} restored cop{copies.length === 1 ? 'y' : 'ies'} kept separately in this
          browser · latest{' '}
          {copies
            .map((c) => c.restoredAt)
            .sort()
            .at(-1)!
            .slice(0, 16)
            .replace('T', ' ')}
          .
        </p>
      )}
    </section>
  );
}
