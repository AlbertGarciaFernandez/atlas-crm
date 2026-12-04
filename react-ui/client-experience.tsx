import {useState, type FormEvent} from 'react';
import {localDate} from '../src/dates.ts';
import {
  saveGuide,
  removeGuide,
  copyGuideTemplate,
  guideTemplates,
  guideKinds,
  createClientPacket,
  previewClientPacket,
  packetFingerprint,
  replacePacket,
  revokePacket,
  packetHtml,
  type GuideEntry,
  type ClientPacket,
  type PacketInput,
} from '../src/client-experience.ts';
const itineraryStatus = {
  planned: 'Planned activity',
  confirmed: 'Confirmed',
  suggested: 'Suggestion, not booked',
} as const;
import {travelOf, type AppWorkspace} from './workspace.ts';
const money = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
type Props = {
  state: AppWorkspace;
  tripId: string;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
};
function download(file: Blob, name: string) {
  const url = URL.createObjectURL(file),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function TemplatePicker({
  tripId,
  change,
  copied,
}: {
  tripId: string;
  change: Props['change'];
  copied: string[];
}) {
  return (
    <details>
      <summary>Guide templates ({guideTemplates.length})</summary>
      <p className="small-note">
        Starting points. Copying makes an independent entry for this trip: editing it never changes
        the template or a reviewed pack. Copies are marked not verified until you check them.
      </p>
      <div className="guide-grid">
        {guideTemplates.map((t) => (
          <article key={t.id} aria-label={'Template ' + t.name}>
            <small>{t.kind}</small>
            <h3>{t.name}</h3>
            <p>{t.description}</p>
            <small>
              Source: {t.source} · Checked {t.checkedOn}
            </small>
            <button
              className="secondary"
              disabled={copied.includes(t.id)}
              onClick={() =>
                void change((s) => ({
                  ...s,
                  guideEntries: copyGuideTemplate(s.guideEntries ?? [], travelOf(s), {
                    templateId: t.id,
                    tripId,
                    id: crypto.randomUUID(),
                    copiedOn: localDate(),
                  }),
                }))
              }
            >
              {copied.includes(t.id) ? 'Already copied' : 'Copy into this trip'}
            </button>
          </article>
        ))}
      </div>
    </details>
  );
}
export function GuideBuilder({state, tripId, change}: Props) {
  const rows = (state.guideEntries ?? []).filter((g) => g.tripId === tripId),
    [editing, setEditing] = useState<GuideEntry | null>(null),
    [busy, setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form),
      g = (k: string) => String(f.get(k) ?? '');
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          guideEntries: saveGuide(s.guideEntries ?? [], travelOf(s), {
            id: editing?.id ?? crypto.randomUUID(),
            tripId,
            kind: g('kind') as GuideEntry['kind'],
            title: g('title'),
            location: g('location'),
            description: g('description'),
            sourceUrl: g('source'),
            checkedOn: g('checked'),
            ...(editing?.template
              ? {template: editing.template, verified: f.get('verified') === 'on'}
              : {}),
          }),
        }))
      ) {
        setEditing(null);
        form.reset();
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>Destination guide builder</h2>
      <p>
        Curate travel recommendations manually. Record sources and verification dates; no live
        restaurant, opening-hour or transport lookup is performed.
      </p>
      <form key={editing?.id ?? 'new'} onSubmit={save}>
        <div className="fields">
          <label>
            Guide category
            <select name="kind" defaultValue={editing?.kind ?? 'visit'}>
              {guideKinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Guide title
            <input name="title" required maxLength={180} defaultValue={editing?.title} />
          </label>
          <label>
            Location / address
            <input name="location" maxLength={250} defaultValue={editing?.location} />
          </label>
          <label>
            Source HTTPS URL
            <input name="source" type="url" defaultValue={editing?.sourceUrl} />
          </label>
          <label>
            Checked on
            <input name="checked" type="date" defaultValue={editing?.checkedOn} />
          </label>
          {editing?.template && (
            <label className="check">
              <input name="verified" type="checkbox" defaultChecked={editing.verified !== false} />
              Verified for this trip
            </label>
          )}
        </div>
        <label>
          Travel recommendation
          <textarea
            name="description"
            rows={4}
            required
            maxLength={2000}
            defaultValue={editing?.description}
          />
        </label>
        <div className="actions">
          <button disabled={busy}>{editing ? 'Save guide edit' : 'Add guide entry'}</button>
          {editing && (
            <button type="button" className="secondary" onClick={() => setEditing(null)}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
      <TemplatePicker
        tripId={tripId}
        change={change}
        copied={rows.flatMap((r) => (r.template ? [r.template.id] : []))}
      />
      <div className="guide-grid">
        {rows.map((g) => (
          <article key={g.id}>
            <small>{g.kind}</small>
            <h3>{g.title}</h3>
            <p>{g.location}</p>
            <p>{g.description}</p>
            <small>
              {g.checkedOn ? 'Checked ' + g.checkedOn : 'Verification date not recorded'}
            </small>
            {g.template && (
              <small>
                Copied from template “{g.template.name}” on {g.template.copiedOn}
                {g.verified === false
                  ? ' · Not verified for this trip'
                  : ' · Verified for this trip'}
              </small>
            )}
            {g.sourceUrl && (
              <a href={g.sourceUrl} target="_blank" rel="noopener noreferrer">
                Open source
              </a>
            )}
            <div className="actions">
              <button className="secondary" onClick={() => setEditing(g)}>
                Edit guide entry
              </button>
              <button
                className="secondary"
                onClick={() => {
                  if (confirm('Remove this guide entry? Existing snapshot remains unchanged.'))
                    void change((s) => ({
                      ...s,
                      guideEntries: removeGuide(s.guideEntries ?? [], tripId, g.id),
                    }));
                }}
              >
                Remove guide entry
              </button>
            </div>
          </article>
        ))}
      </div>
      {!rows.length && <p>No curated recommendations yet.</p>}
    </section>
  );
}
/** preview: the unpublished projection; exports are offered only for a published snapshot. */
export function ClientSheet({packet, preview = false}: {packet: ClientPacket; preview?: boolean}) {
  const [pdfBusy, setPdfBusy] = useState(false),
    [pdfError, setPdfError] = useState('');
  return (
    <div className="client-sheet">
      <div className="client-cover">
        <p>ATLAS BY ALBERT · TRAVEL COLLECTION</p>
        <h2>{packet.destination}</h2>
        <p>
          {packet.start} – {packet.end}
        </p>
        <small>Personalized travel pack · Revision {packet.revision}</small>
        {packet.coverImage && (
          <img
            className="client-cover-photo"
            src={packet.coverImage}
            alt="Selected travel photograph"
          />
        )}
      </div>
      {packet.proposal.length > 0 && (
        <section>
          <h2>
            {packet.proposal.length > 1
              ? 'Your travel alternatives — choose one'
              : 'Your travel proposal'}
          </h2>
          <div className="guide-grid">
            {packet.proposal.map((p, i) => (
              <article key={i}>
                <h3>{p.title}</h3>
                <small>
                  Version {p.revision}
                  {p.validUntil ? ' · Valid through ' + p.validUntil : ''}
                </small>
                {p.lines.map((l, j) => (
                  <div className="packet-line" key={j}>
                    <span>
                      {l.quantity} × {l.description}
                    </span>
                    <strong>{money(l.quantity * l.unitCents)}</strong>
                  </div>
                ))}
                <p className="packet-total">{money(p.total)}</p>
                <p>Includes: {p.inclusions || 'Not specified'}</p>
                <p>Excludes: {p.exclusions || 'Not specified'}</p>
              </article>
            ))}
          </div>
        </section>
      )}
      {packet.itinerary.length > 0 && (
        <section>
          <h2>Your itinerary</h2>
          {packet.itinerary.map((i, n) => (
            <article key={n}>
              <small>
                {i.date}
                {i.time ? ' · ' + i.time + ' local time' : ''}
              </small>
              <h3>{i.title.replace(/\s*\(planned\)$/i, '')}</h3>
              <p>{itineraryStatus[i.status ?? 'planned']}</p>
              {i.location && <p>{i.location}</p>}
              {i.transport && <p>Transport: {i.transport}</p>}
              {i.notes && <p>{i.notes}</p>}
            </article>
          ))}
        </section>
      )}
      {packet.guide.length > 0 && (
        <section>
          <h2>Your destination guide</h2>
          <div className="guide-grid">
            {packet.guide.map((g, i) => (
              <article key={i}>
                <small>{g.kind}</small>
                <h3>{g.title}</h3>
                <p>{g.location}</p>
                <p>{g.description}</p>
                <small>
                  {g.checkedOn ? 'Checked ' + g.checkedOn : 'Not independently checked'}
                </small>
                {g.unverified && (
                  <p>General advice, not verified for this trip. Confirm locally before travel.</p>
                )}
                {g.sourceUrl && (
                  <a href={g.sourceUrl} target="_blank" rel="noopener noreferrer">
                    Reference source
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      {packet.payments.length > 0 && (
        <section>
          <h2>Booking balances</h2>
          {packet.payments.map((b, i) => (
            <article key={i}>
              <h3>{b.title}</h3>
              <p>
                Total {money(b.total)} · Paid {money(b.paid)} · Outstanding{' '}
                {money(b.total - b.paid)}
              </p>
            </article>
          ))}
        </section>
      )}
      {packet.documents.length > 0 && (
        <section>
          <h2>Selected travel documents</h2>
          {packet.documents.map((d, i) => (
            <article key={i}>
              <h3>{d.title}</h3>
              <button className="secondary" onClick={() => download(d.file, d.fileName)}>
                Download selected document {i + 1}
              </button>
            </article>
          ))}
        </section>
      )}
      <p className="small-note">
        Travel pack, subject to availability and terms. Not a signed acceptance or booking
        confirmation. Saved/downloaded copies cannot be revoked remotely.
      </p>
      {!preview && (
        <>
          <div className="actions">
            <button
              disabled={pdfBusy}
              onClick={async () => {
                setPdfBusy(true);
                setPdfError('');
                try {
                  // pdf-lib loads only when a PDF is exported (a separate same-origin chunk).
                  const {buildClientPdf} = await import('../src/client-pdf.ts');
                  const bytes = await buildClientPdf(packet);
                  download(
                    new Blob([new Uint8Array(bytes)], {type: 'application/pdf'}),
                    'atlas-travel-pack-v' + packet.revision + '.pdf',
                  );
                } catch (e) {
                  setPdfError(e instanceof Error ? e.message : 'PDF export failed.');
                } finally {
                  setPdfBusy(false);
                }
              }}
            >
              {pdfBusy ? 'Creating PDF…' : 'Download travel pack PDF'}
            </button>
            <button
              className="secondary"
              onClick={() =>
                download(
                  new Blob([packetHtml(packet)], {type: 'text/html;charset=utf-8'}),
                  'atlas-travel-pack-v' + packet.revision + '.html',
                )
              }
            >
              Download branded travel pack (HTML / print to PDF)
            </button>
          </div>
          {pdfError && <p role="alert">{pdfError}</p>}
        </>
      )}
    </div>
  );
}
export function ClientPublication({state, tripId, change}: Props) {
  const p = state.clientPackets?.find((p) => p.tripId === tripId),
    quotes = (state.proposals ?? []).filter(
      (q) => q.tripId === tripId && q.status === 'approved' && !q.supersededBy,
    ),
    docs = (state.tripDocuments ?? []).filter((d) => d.tripId === tripId);
  const [selected, setSelected] = useState<string[]>([]),
    [documentIds, setDocumentIds] = useState<string[]>([]),
    [itinerary, setItinerary] = useState(true),
    [guide, setGuide] = useState(true),
    [payments, setPayments] = useState(false),
    [reviewed, setReviewed] = useState(''),
    [showPreview, setShowPreview] = useState(false),
    [busy, setBusy] = useState(false),
    [coverImage, setCoverImage] = useState(''),
    [imageBusy, setImageBusy] = useState(false),
    [imageError, setImageError] = useState('');
  const toggle = (a: string[], id: string, on: boolean) =>
    on ? [...a, id] : a.filter((x) => x !== id);
  const setApproved = (on: boolean) => setReviewed(on && fingerprint ? fingerprint : '');
  const sources = (s: AppWorkspace): PacketInput => ({
    services: s.services ?? [],
    travel: travelOf(s),
    proposals: s.proposals ?? [],
    guide: s.guideEntries ?? [],
    documents: s.tripDocuments ?? [],
    existing: s.clientPackets ?? [],
    tripId,
    proposalIds: selected,
    documentIds,
    includeItinerary: itinerary,
    includeGuide: guide,
    includePayments: payments,
    coverImage,
    at: new Date().toISOString(),
  });
  // The preview below and the published snapshot come from the same projection of the current sources.
  let draft: ClientPacket | null = null,
    draftError = '';
  try {
    draft = previewClientPacket(sources(state));
  } catch (e) {
    draftError = e instanceof Error ? e.message : String(e);
  }
  const fingerprint = draft ? packetFingerprint(draft) : '',
    approved = !!fingerprint && reviewed === fingerprint;
  async function publish() {
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          clientPackets: replacePacket(
            s.clientPackets ?? [],
            createClientPacket({...sources(s), approved, reviewedFingerprint: reviewed}),
          ),
        }))
      )
        setReviewed('');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>Client publication & proposal studio</h2>
      <p>
        Create a reviewed, immutable snapshot. Choose only customer-facing information, then share
        it as HTML or PDF.
      </p>
      <ol className="wizard-steps" aria-label="Publication steps">
        {['Choose content', 'Preview', 'Approve', 'Publish'].map((step, i) => (
          <li
            key={step}
            aria-current={i === (approved ? 3 : showPreview ? 2 : 0) ? 'step' : undefined}
          >
            {i + 1}. {step}
          </li>
        ))}
      </ol>
      <fieldset disabled={busy}>
        <legend>Approved quote or alternatives of one offer</legend>
        {quotes.map((q) => (
          <label key={q.id} className="check">
            <input
              type="checkbox"
              checked={selected.includes(q.id)}
              onChange={(e) => {
                setSelected((a) => toggle(a, q.id, e.target.checked));
                setApproved(false);
              }}
            />
            {q.title} · {money(q.amountCents)}
          </label>
        ))}
        {!quotes.length && <p>Approve a quote in Quotes to include it here.</p>}
        <label className="check">
          <input
            type="checkbox"
            checked={itinerary}
            onChange={(e) => {
              setItinerary(e.target.checked);
              setApproved(false);
            }}
          />
          Include planned itinerary
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={guide}
            onChange={(e) => {
              setGuide(e.target.checked);
              setApproved(false);
            }}
          />
          Include curated destination guide
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={payments}
            onChange={(e) => {
              setPayments(e.target.checked);
              setApproved(false);
            }}
          />
          Include booking balances
        </label>
        <h3>Optional cover photograph</h3>
        <p>
          Choose your own authorized JPEG or PNG. It is resized locally and included only in the
          reviewed snapshot. No external image service.
        </p>
        <label>
          Cover photograph
          <input
            type="file"
            accept="image/jpeg,image/png"
            disabled={imageBusy || busy}
            onChange={async (e) => {
              const f = e.currentTarget,
                file = f.files?.[0];
              if (!file) return;
              setImageBusy(true);
              setImageError('');
              setApproved(false);
              try {
                if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 8 * 1024 * 1024)
                  throw Error('Choose a JPEG or PNG up to 8 MB.');
                const bitmap = await createImageBitmap(file);
                try {
                  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height)),
                    canvas = document.createElement('canvas');
                  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
                  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
                  const ctx = canvas.getContext('2d');
                  if (!ctx) throw Error('Image processing unavailable.');
                  ctx.fillStyle = '#ffffff';
                  ctx.fillRect(0, 0, canvas.width, canvas.height);
                  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                  const data = canvas.toDataURL('image/jpeg', 0.78);
                  if (data.length > 1500000) throw Error('Processed cover too large.');
                  setCoverImage(data);
                } finally {
                  bitmap.close();
                }
              } catch (e) {
                setImageError(e instanceof Error ? e.message : 'Could not prepare image.');
              } finally {
                f.value = '';
                setImageBusy(false);
              }
            }}
          />
        </label>
        {imageError && <p role="alert">{imageError}</p>}
        {coverImage && (
          <>
            <img className="cover-preview" src={coverImage} alt="Proposed cover" />
            <button
              className="secondary"
              onClick={() => {
                setCoverImage('');
                setApproved(false);
              }}
            >
              Remove cover photograph
            </button>
          </>
        )}
        <h3>Explicitly selected attachments</h3>
        {docs.map((d) => (
          <label key={d.id} className="check">
            <input
              type="checkbox"
              checked={documentIds.includes(d.id)}
              onChange={(e) => {
                setDocumentIds((a) => toggle(a, d.id, e.target.checked));
                setApproved(false);
              }}
            />
            {d.title} · {d.fileName}
          </label>
        ))}
        {draft && (
          <>
            <h3>What the traveler will receive</h3>
            <ul aria-label="Pack contents">
              <li>{draft.proposal.length} quote option(s)</li>
              <li>{draft.itinerary.length} itinerary activities</li>
              <li>{draft.guide.length} guide entries</li>
              <li>{draft.payments.length} booking balance(s)</li>
              <li>{draft.documents.length} attached file(s)</li>
              <li>{coverImage ? 'A cover photograph' : 'No cover photograph'}</li>
              <li>Internal notes are never included</li>
            </ul>
          </>
        )}
        <h3>Preview of exactly what will be published</h3>
        <p className="small-note">
          Free text, photographs and attached files are copied as they are: read them before
          approving. If anything in the travel file changes, approval is cleared and you review
          again.
        </p>
        {draftError && <p role="alert">{draftError}</p>}
        <button
          type="button"
          className="secondary"
          aria-expanded={showPreview}
          onClick={() => {
            setShowPreview((v) => !v);
            setReviewed('');
          }}
        >
          {showPreview ? 'Hide publication preview' : 'Show publication preview'}
        </button>
        {showPreview && draft && (
          <div aria-label="Publication preview">
            <ClientSheet packet={draft} preview />
          </div>
        )}
        {reviewed && !approved && (
          <p role="alert">The travel file changed after review. Review the preview again.</p>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={approved}
            disabled={!draft || !showPreview}
            onChange={(e) => setApproved(e.target.checked)}
          />
          I reviewed the selected content and attachments for customer-facing use
        </label>
        <button disabled={!approved || busy || imageBusy} onClick={publish}>
          Publish local snapshot
        </button>
      </fieldset>
      {p && !p.revoked && (
        <>
          <p>
            Current local snapshot · Version {p.revision} · {p.publishedAt.slice(0, 10)}. Later
            edits do not change this copy.
          </p>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              if (
                confirm('Revoke the current local snapshot? Downloaded copies cannot be recalled.')
              )
                void change((s) => ({
                  ...s,
                  clientPackets: revokePacket(s.clientPackets ?? [], tripId),
                }));
            }}
          >
            Revoke local snapshot
          </button>
          <div aria-label="Published snapshot">
            <ClientSheet packet={p} />
          </div>
        </>
      )}
      {p?.revoked && <p>Local snapshot revoked. Create a new reviewed version to show it again.</p>}
    </section>
  );
}
