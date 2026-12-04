import type {Companion} from '../src/companions.ts';
import type {CampaignDraft, AutomationEntry} from '../src/agency-automation.ts';
import type {GuideEntry, ClientPacket} from '../src/client-experience.ts';
import type {CommissionRecord} from '../src/commission-ledger.ts';
import type {Service} from '../src/services.ts';
import type {AlertReceipt} from '../src/alerts.ts';
import type {TripDocument} from '../src/trip-documents.ts';
import type {Task} from '../src/followup.ts';
import type {Traveler} from '../src/reservations.ts';
import type {Communication} from '../src/customers.ts';
import type {Lead} from '../src/sales.ts';
import type {Workspace} from '../src/demo-model.ts';
import {seedWorkspace} from '../src/demo-model.ts';
import {localDate} from '../src/dates.ts';
import {generateScenario} from '../src/scenarios.ts';
import {seedShowcaseTravel as seedTravel, type Travel} from '../src/travel.ts';
import type {Rule, RuleRun, applyCommercial} from '../src/commercial.ts';
import type {Proposal} from '../src/documents.ts';
import {InvalidWorkspaceError, isWorkspaceSnapshot} from '../src/workspace-integrity.ts';
import {StaleWorkspaceError, UnreadableWorkspaceError} from '../demo/store.mjs';
export {InvalidWorkspaceError};
export type AppWorkspace = Workspace & {
  travel?: Travel;
  travelers?: Traveler[];
  companions?: Companion[];
  tasks?: Task[];
  campaignDrafts?: CampaignDraft[];
  automationHistory?: AutomationEntry[];
  guideEntries?: GuideEntry[];
  clientPackets?: ClientPacket[];
  commissionLedger?: CommissionRecord[];
  services?: Service[];
  alertReceipts?: AlertReceipt[];
  tripDocuments?: TripDocument[];
  leads?: Lead[];
  communications?: Communication[];
  sourcingEvidence?: {
    proposalId: string;
    rateLabel: string;
    status: string;
    sourceIds: string[];
    warnings: string[];
    terms?: import('../src/sourcing.ts').SourcingRow['terms'];
    selection?: import('../src/sourcing.ts').SourcingSelection;
  }[];
  proposals?: Proposal[];
  commercialLinks?: ReturnType<typeof applyCommercial>['commercialLinks'];
  rules?: Rule[];
  ruleHistory?: RuleRun[];
  acceptances?: import('../src/application/booking.ts').Acceptance[];
  /** Which demo scenario this workspace was loaded from (DEMO-01). Absent for older workspaces. */
  scenario?: import('../src/scenarios.ts').ScenarioMeta;
};
/** The starter agency: four customers and their trips. Fallback for unreadable `travel` and the fixture of tests. */
export function initialWorkspace(): AppWorkspace {
  return {...seedWorkspace(), travel: seedTravel()};
}
/**
 * What a browser opens with the first time: the full agency, dated from today, so every module has work in it.
 * A host may ask for the starter agency instead with `<meta name="atlas-first-run" content="starter">`
 * (the end-to-end server does, because its tests are written against the four starter files).
 * Only used when no workspace is stored; an existing workspace is never replaced.
 */
export function firstRunWorkspace(): AppWorkspace {
  const wanted =
    typeof document === 'undefined'
      ? null
      : document.querySelector<HTMLMetaElement>('meta[name="atlas-first-run"]')?.content;
  if (wanted === 'starter') return initialWorkspace();
  return generateScenario('full', {referenceDate: localDate(), seed: 1})
    .snapshot as unknown as AppWorkspace;
}
type WorkspaceDecode = {kind: 'empty'} | {kind: 'invalid'} | {kind: 'ready'; value: AppWorkspace};
export function decodeWorkspace(raw: unknown): WorkspaceDecode {
  if (raw === null || raw === undefined) return {kind: 'empty'};
  if (!isWorkspaceSnapshot(raw)) return {kind: 'invalid'};
  return {kind: 'ready', value: raw as AppWorkspace};
}
export function normalizeWorkspace(raw: unknown): AppWorkspace {
  const decoded = decodeWorkspace(raw);
  if (decoded.kind === 'invalid') throw new InvalidWorkspaceError();
  return decoded.kind === 'empty' ? initialWorkspace() : decoded.value;
}
export function travelOf(state: AppWorkspace) {
  return state.travel ?? seedTravel();
}

export type WorkspaceSaveResult =
  | {kind: 'saved'; value: AppWorkspace}
  | {kind: 'invalid'; message: string}
  | {kind: 'stale' | 'busy' | 'unavailable'};
export type WorkspaceChange = (
  transform: (state: AppWorkspace) => AppWorkspace,
  onFailure?: (message: string) => void,
) => Promise<boolean>;
type WorkspaceTransaction = (transform: (current: unknown) => AppWorkspace) => Promise<unknown>;

export function workspaceSaveNotice(result: WorkspaceSaveResult): string {
  switch (result.kind) {
    case 'saved':
      return 'Saved locally.';
    case 'busy':
      return 'Another save is in progress. Try again when it finishes.';
    case 'stale':
      return 'The saved workspace changed or is missing. No data was changed. Copy any unsaved fields. Reload before trying again.';
    case 'invalid':
      return result.message;
    case 'unavailable':
      return 'Local storage is unavailable or the transaction failed. Nothing was saved.';
  }
}
export async function saveWorkspace(
  lock: {current: boolean},
  transaction: WorkspaceTransaction | null,
  transform: (state: AppWorkspace) => AppWorkspace,
): Promise<WorkspaceSaveResult> {
  if (!transaction) return {kind: 'unavailable'};
  if (lock.current) return {kind: 'busy'};
  lock.current = true;
  let invalidMessage: string | undefined;
  let stale = false;
  try {
    const saved = await transaction((raw) => {
      try {
        const snapshot = decodeWorkspace(raw);
        if (snapshot.kind === 'empty') throw new StaleWorkspaceError();
        if (snapshot.kind === 'invalid') throw new InvalidWorkspaceError();
        const next = decodeWorkspace(transform(snapshot.value));
        if (next.kind !== 'ready') throw new InvalidWorkspaceError();
        return next.value;
      } catch (error) {
        stale = error instanceof StaleWorkspaceError;
        if (!stale)
          invalidMessage = error instanceof Error ? error.message : 'The change was rejected.';
        throw error;
      }
    });
    const snapshot = decodeWorkspace(saved);
    return snapshot.kind === 'ready'
      ? {kind: 'saved', value: snapshot.value}
      : {kind: 'unavailable'};
  } catch (error) {
    if (stale || error instanceof StaleWorkspaceError) return {kind: 'stale'};
    if (invalidMessage !== undefined) return {kind: 'invalid', message: invalidMessage};
    if (error instanceof UnreadableWorkspaceError) return {kind: 'invalid', message: error.message};
    return {kind: 'unavailable'};
  } finally {
    lock.current = false;
  }
}
