import {useEffect, useRef, useState, type ReactNode} from 'react';
import {
  addSupplier,
  filterSuppliers,
  importResearch,
  supplierCategories,
  updateRegistration,
  type Supplier,
} from '../src/demo-model.ts';
import {
  describeImportPlan,
  planResearchImport,
  reconcileResearch,
} from '../src/supplier-agreements.ts';
import {FileTabs} from './file-tabs.tsx';
import {Icon} from './icons.tsx';
import {SupplierRates} from './sourcing.tsx';
import {SupplierFinder} from './supplier-finder.tsx';
import {Panel, Heading as SharedHeading, Field as SharedField} from './ui/layout.tsx';
import {SubmitForm} from './ui/SubmitForm.tsx';
import {Table} from './ui/table.tsx';
import {localDate} from '../src/dates.ts';
import {fillPlanningAssumptions} from '../src/planning-assumptions.ts';
import {readResearchZip} from '../src/research-pack.ts';
import {commissionSummary, rankSuppliers} from '../src/supplier-commission.ts';
import {
  matchesTerms,
  noTermsFilter,
  type CommissionFilter,
  type TermsFilter,
} from '../src/supplier-filters.ts';
import {partnerSuppliers, type PartnerAgreement} from '../src/partners.ts';
import {travelOf, type AppWorkspace, type WorkspaceChange} from './workspace.ts';

const statuses = {
  registered: 'Registered',
  not_registered: 'Not registered',
  pending_verification: 'Needs review',
};
const statusKeys = Object.keys(statuses) as (keyof typeof statuses)[];
const Heading = (p: {title: string; description: string}) => (
  <SharedHeading eyebrow="ATLAS · COMMERCIAL INTELLIGENCE" {...p} />
);
const eur = (cents: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(cents / 100);
const pct = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('en-IE')}%`);
const agreementState: Record<PartnerAgreement['state'], string> = {
  current: 'Current',
  'renewal due': 'Renewal due',
  expired: 'Expired',
  unsigned: 'Not signed',
};
const Field = (p: {name: string; label: string; type?: string; value?: string}) => (
  <SharedField maxLength={180} {...p} />
);
function ProfileDialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => {
      d?.close();
    };
  }, []);
  return (
    <dialog ref={ref} className="profile-dialog" aria-labelledby="profile-title" onCancel={close}>
      <div className="dialog-head">
        <div>
          <p className="eyebrow">SUPPLIER PROFILE</p>
          <h2 id="profile-title">{title}</h2>
        </div>
        <button className="secondary icon-button" aria-label="Close profile" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Suppliers({
  state,
  change,
  notice,
}: {
  state: AppWorkspace;
  change: WorkspaceChange;
  notice: (m: string) => void;
}) {
  const [query, setQuery] = useState(''),
    [status, setStatus] = useState('all'),
    [kind, setKind] = useState('all'),
    [selected, setSelected] = useState(''),
    [category, setCategory] = useState('all'),
    [terms, setTerms] = useState<TermsFilter>(noTermsFilter),
    [pageIndex, setPageIndex] = useState(0);
  const partners = partnerSuppliers({...state, travel: travelOf(state)}, localDate());
  const categories = [...new Set(state.suppliers.flatMap((s) => supplierCategories(s)))].sort();
  const visible = rankSuppliers(
      filterSuppliers(state.suppliers, query, status, kind).filter(
        (s) =>
          (category === 'all' || supplierCategories(s).includes(category)) &&
          matchesTerms(s, terms),
      ),
    ),
    profile = state.suppliers.find((x) => x.id === selected);
  const pageSize = 20,
    last = Math.max(0, Math.ceil(visible.length / pageSize) - 1),
    index = Math.min(pageIndex, last),
    shown = visible.slice(index * pageSize, (index + 1) * pageSize);
  useEffect(() => {
    setPageIndex(0);
  }, [query, status, kind, category, terms]);
  function detail(s: Supplier) {
    const d = s.details;
    return (
      <dl>
        {[
          ['Origin', s.origin],
          ['Category', s.category],
          ['Registration', statuses[s.registration]],
          ['Commission', commissionSummary(s) || 'Not recorded'],
          ['Priority', d?.priority ?? 'Not rated'],
          ['Research score', s.score ?? 'Unknown'],
          ['Brands', d?.brands.join(', ') || 'Not imported'],
          ['Still to confirm', d?.pendingFields.length ? `${d.pendingFields.length} fields` : '—'],
          ['Commission records', d?.commissionRows ?? 'Not imported'],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <>
      <Heading
        title="Supplier intelligence"
        description="Your partner suppliers with their agreements and results, and the supplier directory to find new ones. Commissions marked “est.” are your own planning figures, not supplier terms."
      />
      <SupplierFinder suppliers={state.suppliers} open={setSelected} />
      <Panel title="Partner suppliers" label="Partner suppliers">
        {partners.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    'Supplier',
                    'Agreement',
                    'Commission',
                    'Valid until',
                    'Bookings',
                    'Booking value',
                    'Commission to collect',
                  ].map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {partners.map((p) => {
                  const a = p.agreements[0];
                  return (
                    <tr key={p.id}>
                      <th scope="row">
                        <button className="text-button" onClick={() => setSelected(p.id)}>
                          {p.name} <Icon name="arrow" size={14} />
                        </button>
                        <small className="cell-note">{p.category}</small>
                      </th>
                      <td>
                        {a ? a.product : 'No agreement recorded'}
                        {a && <small className="cell-note">{a.reference}</small>}
                      </td>
                      <td className="nowrap">
                        {a && a.state === 'unsigned' ? (
                          <>
                            Not agreed
                            <small className="cell-note">
                              {pct(a.grossPct)} gross on rate card
                            </small>
                          </>
                        ) : a ? (
                          <>
                            {pct(a.netPct)} net
                            <small className="cell-note">
                              {pct(a.grossPct)} gross · {pct(a.sharePct)} agency share
                            </small>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="nowrap">
                        {a?.until ?? '—'}
                        {a && (
                          <small
                            className={'cell-note' + (a.state === 'current' ? '' : ' alert-high')}
                          >
                            {agreementState[a.state]}
                          </small>
                        )}
                      </td>
                      <td>{p.bookings}</td>
                      <td>{eur(p.bookingValueCents)}</td>
                      <td>{eur(p.toCollectCents)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            No partners yet. Open a supplier in the directory and record its commission agreement,
            or book a quote with it.
          </p>
        )}
      </Panel>
      <Panel title="Supplier directory">
        <div className="fields">
          <label>
            Search suppliers
            <input value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label>
            Registration
            <select
              aria-label="Registration"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">All</option>
              {statusKeys.map((k) => (
                <option key={k} value={k}>
                  {statuses[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Record type
            <select aria-label="Record type" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="all">All</option>
              <option value="supplier">Supplier</option>
              <option value="resource">Research resource</option>
            </select>
          </label>
        </div>
        <label className="category-filter">
          Category
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <div className="fields">
          {(['brand', 'product', 'market'] as const).map((k) => (
            <label key={k}>
              {{brand: 'Brand', product: 'Product', market: 'Market (country code)'}[k]}
              <input value={terms[k]} onChange={(e) => setTerms({...terms, [k]: e.target.value})} />
            </label>
          ))}
          <label>
            Commission terms
            <select
              aria-label="Commission terms"
              value={terms.commission}
              onChange={(e) => setTerms({...terms, commission: e.target.value as CommissionFilter})}
            >
              <option value="all">All</option>
              <option value="recorded">Recorded</option>
              <option value="none">Not recorded</option>
            </select>
          </label>
        </div>
        <p className="small-note">
          {state.suppliers.filter((s) => s.registration === 'registered').length} registered ·{' '}
          {state.suppliers.filter((s) => commissionSummary(s)).length} with a recorded commission.
          Registered and commissionable suppliers are listed first.
        </p>
        <button
          className="secondary"
          onClick={async () => {
            const today = localDate();
            const preview = fillPlanningAssumptions(state, today);
            if (!preview.rates && !preview.scores) {
              notice('Every supplier already has a commission and a score.');
              return;
            }
            if (
              confirm(
                `Add assumed commissions (10–16%) to ${preview.rates} suppliers and assumed scores to ${preview.scores}? They are your own planning figures, marked "est.", not supplier terms.`,
              ) &&
              (await change((w) => ({...w, ...fillPlanningAssumptions(w, today).workspace})))
            )
              notice(`Added ${preview.rates} assumed commissions and ${preview.scores} scores.`);
          }}
        >
          Fill gaps with estimates
        </button>
        <div className="result-bar">
          <p>
            {visible.length} of {state.suppliers.length} records
          </p>
          <button
            className="secondary"
            onClick={() => {
              setQuery('');
              setStatus('all');
              setKind('all');
              setCategory('all');
              setTerms(noTermsFilter);
              setPageIndex(0);
            }}
          >
            Clear filters
          </button>
        </div>
        <Table
          heads={['Supplier', 'Category', 'Commission', 'Registration', 'Score']}
          rows={shown.map((s) => [
            <button className="text-button" onClick={() => setSelected(s.id)}>
              {s.name} <Icon name="arrow" size={14} />
            </button>,
            s.category,
            commissionSummary(s) || 'Not recorded',
            <select
              aria-label={'Registration for ' + s.name}
              value={s.registration}
              onChange={(e) => {
                const v = e.target.value as Supplier['registration'];
                void change((w) => ({...w, ...updateRegistration(w, s.id, v)}));
              }}
            >
              {statusKeys.map((k) => (
                <option key={k} value={k}>
                  {statuses[k]}
                </option>
              ))}
            </select>,
            s.score ?? 'Not rated',
          ])}
        />
        <div className="pagination">
          <span>
            {visible.length ? index * pageSize + 1 : 0}–
            {Math.min((index + 1) * pageSize, visible.length)} of {visible.length}
          </span>
          <div>
            <button
              className="secondary"
              disabled={index === 0}
              onClick={() => setPageIndex(index - 1)}
            >
              Previous
            </button>
            <button
              className="secondary"
              disabled={index === last}
              onClick={() => setPageIndex(index + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </Panel>
      {profile && (
        <ProfileDialog title={profile.name} close={() => setSelected('')}>
          <FileTabs
            key={profile.id}
            label="Supplier file"
            tabs={[
              {id: 'overview', label: 'Overview', content: detail(profile)},
              {
                id: 'commercial',
                label: 'Products & markets',
                content: <SupplierRates supplier={profile} section="commercial" />,
              },
              {
                id: 'rates',
                label: 'Commission agreements',
                content: <SupplierRates supplier={profile} change={change} section="rates" />,
              },
              {
                id: 'sources',
                label: 'Evidence',
                content: <SupplierRates supplier={profile} section="sources" />,
              },
            ]}
          />
        </ProfileDialog>
      )}
      <Panel title="Import authorized research">
        <p>
          The research pack (.zip) or a single catalog file, up to 10 MB. Merges the supplier
          catalog and imports commission records into this browser only. Do not import confidential
          data on an untrusted or shared device.
        </p>
        <label>
          Research file
          <input
            type="file"
            accept=".zip,.json,application/json,application/zip"
            onChange={async (e) => {
              const input = e.currentTarget,
                file = input.files?.[0];
              if (!file) return;
              try {
                if (file.size > 10 * 1024 * 1024) throw Error('File exceeds 10 MB.');
                const result = importResearch(
                  file.name.toLowerCase().endsWith('.zip')
                    ? await readResearchZip(await file.arrayBuffer())
                    : JSON.parse(await file.text()),
                  new Date().toISOString(),
                );
                const plan = planResearchImport(state, result.workspace);
                if (plan.summary.conflicts.length) {
                  notice(describeImportPlan(plan.summary));
                  return;
                }
                if (
                  confirm(
                    'Merge private supplier research from ' +
                      result.report.total +
                      ' records? ' +
                      describeImportPlan(plan.summary),
                  ) &&
                  (await change((w) => ({
                    ...w,
                    // Whatever the research leaves blank is filled with marked estimates.
                    ...fillPlanningAssumptions(reconcileResearch(w, result.workspace), localDate())
                      .workspace,
                  })))
                )
                  notice('Imported research: ' + describeImportPlan(plan.summary));
              } catch (error) {
                notice(error instanceof Error ? error.message : 'Import failed.');
              } finally {
                input.value = '';
              }
            }}
          />
        </label>
      </Panel>
      <Panel title="Add supplier">
        <SubmitForm
          action="Add supplier"
          onSave={(g) =>
            change((s) => ({
              ...s,
              ...addSupplier(s, g('name'), g('category'), crypto.randomUUID()),
            }))
          }
        >
          <Field name="name" label="Name" />
          <Field name="category" label="Category" />
        </SubmitForm>
      </Panel>
    </>
  );
}
