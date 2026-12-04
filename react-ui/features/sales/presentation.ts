import {seedLeads, type Stage} from '../../../src/sales.ts';
import {travelOf, type AppWorkspace} from '../../workspace.ts';

export const labels: Record<Stage, string> = {
  new: 'New inquiry',
  qualified: 'Qualified',
  proposal: 'Proposal',
  won: 'Won (demo)',
  lost: 'Lost',
};
export const money = (n: number | string) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(Number(n) / 100);
export const rowsOf = (s: AppWorkspace) => s.leads ?? seedLeads(travelOf(s));
export const context = (s: AppWorkspace) => ({travel: travelOf(s), proposals: s.proposals ?? []});
