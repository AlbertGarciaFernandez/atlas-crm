import {useEffect, useState, type FormEvent} from 'react';
import {
  attachDocument,
  inspectAttachment,
  removeDocument,
  documentKinds,
  type TripDocument,
} from '../src/trip-documents.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
import {inspectDocument} from '../src/documents.ts';
import {applyAttachmentConfirmation, attachmentReviewKey} from '../src/document-confirmation.ts';
import {needsReview} from '../src/services.ts';
import {extractAttachmentText, fingerprintOf} from './pdf-intake.ts';
type Change = (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
const fieldLabels = {
  title: 'Service',
  date: 'Date',
  reference: 'Reference',
  supplier: 'Supplier',
  amount: 'Amount',
} as const;
/** Page of a line in text produced by extractPdfText ("[PDF page n]" markers); null for TXT. */
function pageOf(lines: string[], line: number) {
  for (let i = line - 1; i >= 0; i--) {
    const m = /^\[PDF page (\d+)\]$/.exec(lines[i] ?? '');
    if (m) return Number(m[1]);
  }
  return null;
}

/** Review one attachment as a service confirmation. Attaching is not verifying; nothing is sent. */
function AttachmentReview({
  state,
  doc,
  change,
  close,
}: {
  state: AppWorkspace;
  doc: TripDocument;
  change: Change;
  close: () => void;
}) {
  const [loaded, setLoaded] = useState<{text: string; fingerprint: string} | null>(null),
    [error, setError] = useState(''),
    [serviceId, setServiceId] = useState(''),
    [reviewedKey, setReviewedKey] = useState(''),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState('');
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [text, fingerprint] = await Promise.all([
          extractAttachmentText(doc.file),
          fingerprintOf(doc.file),
        ]);
        if (live) setLoaded({text, fingerprint});
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : 'Could not read this attachment.');
      }
    })();
    return () => {
      live = false;
    }; // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read only when the attachment itself changes
  }, [doc.id, doc.file.size]);
  const services = (state.services ?? []).filter(
    (s) => s.tripId === doc.tripId && s.bookingId && (s.status === 'reserved' || needsReview(s)),
  );
  let result: ReturnType<typeof inspectDocument> | null = null,
    inspectError = '';
  if (loaded) {
    try {
      result = inspectDocument(loaded.text);
    } catch (e) {
      inspectError = e instanceof Error ? e.message : String(e);
    }
  }
  const lines = loaded?.text.replace(/\r\n?/g, '\n').split('\n') ?? [];
  const key =
    loaded && serviceId
      ? attachmentReviewKey({documentId: doc.id, fingerprint: loaded.fingerprint, serviceId})
      : '';
  async function apply() {
    if (!loaded || !key) return;
    setBusy(true);
    setError('');
    let message = '';
    try {
      const ok = await change((s) => {
        try {
          return {
            ...s,
            services: applyAttachmentConfirmation(
              s.services ?? [],
              travelOf(s),
              s.tripDocuments ?? [],
              {
                documentId: doc.id,
                fingerprint: loaded.fingerprint,
                serviceId,
                text: loaded.text,
                reviewed: reviewedKey === key,
                reviewedKey,
                reviewedAt: new Date().toISOString(),
              },
            ),
          };
        } catch (e) {
          message = e instanceof Error ? e.message : String(e);
          throw e;
        }
      });
      if (ok) {
        setDone(
          'Reviewed confirmation recorded from this attachment. No supplier request was sent and no payment changed.',
        );
        setReviewedKey('');
      } else if (message) setError(message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="reservation-record" aria-label={'Review ' + doc.title}>
      <h3>Review {doc.title} as a confirmation</h3>
      <p className="small-note">
        Values below are read locally from the file. Attaching a file does not verify it: check each
        value against the source. Scanned documents need manual transcription.
      </p>
      {!loaded && !error && <p role="status">Reading attachment…</p>}
      {(error || inspectError) && <p role="alert">{error || inspectError}</p>}
      {result && (
        <table aria-label="Extracted values">
          <thead>
            <tr>
              {['Field', 'Value', 'Source', 'Issue'].map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(Object.keys(fieldLabels) as (keyof typeof fieldLabels)[]).map((k) => {
              const f = result![k];
              return (
                <tr key={k}>
                  <td>{fieldLabels[k]}</td>
                  <td>{f.value ?? '—'}</td>
                  <td>
                    {f.evidence
                      .map((e) => {
                        const page = pageOf(lines, e.line);
                        return (
                          (page ? 'page ' + page + ', ' : '') + 'line ' + e.line + ': ' + e.excerpt
                        );
                      })
                      .join(' | ') || '—'}
                  </td>
                  <td>{f.issue ?? ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {loaded && (
        <div className="fields">
          <label>
            Service to confirm
            <select
              aria-label="Service to confirm"
              value={serviceId}
              onChange={(e) => {
                setServiceId(e.target.value);
                setReviewedKey('');
                setDone('');
              }}
            >
              <option value="">Select…</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} · {s.date}
                  {needsReview(s) ? ' · needs new review' : ''}
                </option>
              ))}
            </select>
          </label>
          {!services.length && <p>No reserved service with a booking in this travel file.</p>}
          <label>
            <input
              type="checkbox"
              disabled={!key}
              checked={!!key && reviewedKey === key}
              onChange={(e) => setReviewedKey(e.target.checked ? key : '')}
            />
            I checked these values against this attachment for the selected service
          </label>
          <div className="actions">
            <button disabled={busy || !key || reviewedKey !== key} onClick={() => void apply()}>
              Confirm service from attachment
            </button>
            <button className="secondary" onClick={close}>
              Close review
            </button>
          </div>
        </div>
      )}
      {done && <p role="status">{done}</p>}
    </div>
  );
}

export function TripDocuments({
  state,
  tripId,
  change,
}: {
  state: AppWorkspace;
  tripId: string;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [reviewing, setReviewing] = useState('');
  const rows = (state.tripDocuments ?? []).filter((r) => r.tripId === tripId);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form),
      file = f.get('file');
    setBusy(true);
    setError('');
    try {
      if (!(file instanceof File)) throw Error('Choose an attachment.');
      const mime = await inspectAttachment(file, file.name),
        blob = new Blob([file], {type: mime});
      if (
        await change((s) => ({
          ...s,
          tripDocuments: attachDocument(s.tripDocuments ?? [], travelOf(s), {
            id: crypto.randomUUID(),
            tripId,
            title: String(f.get('title')),
            kind: String(f.get('kind')) as TripDocument['kind'],
            fileName: file.name,
            file: blob,
            createdAt: new Date().toISOString(),
          }),
        }))
      )
        form.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not attach file.');
    } finally {
      setBusy(false);
    }
  }
  function download(d: TripDocument) {
    const url = URL.createObjectURL(d.file),
      a = document.createElement('a');
    a.href = url;
    a.download = d.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const shared = state.clientPackets?.find((p) => p.tripId === tripId && !p.revoked);
  return (
    <section className="panel">
      <h2>Trip documents</h2>
      <p>
        Store PDFs and text files with this trip (5 MB each, 30 MB total). Files stay in this
        workspace and are read only when you review one. Do not store passport scans here.
      </p>
      <form className="fields" onSubmit={save}>
        <label>
          Document title
          <input name="title" required maxLength={180} />
        </label>
        <label>
          Document category
          <select name="kind" aria-label="Document category">
            {documentKinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Document attachment
          <input name="file" type="file" accept=".pdf,.txt,application/pdf,text/plain" required />
        </label>
        <button disabled={busy}>Attach document</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {rows.map((d) => (
        <div className="customer-trip" key={d.id}>
          <div>
            <strong>{d.title}</strong>
            <small>
              {d.kind} · {d.fileName} · {(d.file.size / 1024).toFixed(1)} KB ·{' '}
              {new Date(d.createdAt).toLocaleDateString()}
            </small>
            <small>
              {shared?.documents.some((x) => x.fileName === d.fileName && x.title === d.title)
                ? `In the published travel pack, version ${shared.revision}`
                : 'Not shared with the traveler'}
            </small>
          </div>
          <div className="rule-actions">
            <button className="secondary" onClick={() => download(d)}>
              Download {d.title}
            </button>
            <button className="secondary" onClick={() => setReviewing(d.id)}>
              Review {d.title} as confirmation
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                if (confirm('Remove this local attachment?'))
                  void change((s) => ({
                    ...s,
                    tripDocuments: removeDocument(s.tripDocuments ?? [], tripId, d.id),
                  }));
              }}
            >
              Remove document
            </button>
          </div>
        </div>
      ))}
      {!rows.length && <p>No attachments in this travel file.</p>}
      {rows
        .filter((d) => d.id === reviewing)
        .map((d) => (
          <AttachmentReview
            key={d.id + d.file.size}
            state={state}
            doc={d}
            change={change}
            close={() => setReviewing('')}
          />
        ))}
    </section>
  );
}
