import {quoteLeadCandidates, type LeadChoice} from '../src/application/quotes.ts';
import {seedLeads} from '../src/sales.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';

const money = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);

/**
 * Shown only when a trip has several open inquiries, so a new quote is never linked by guesswork.
 * Uncontrolled forms read it with leadChoiceFrom; controlled screens pass value/onChange.
 */
export function QuoteLeadPicker({
  state,
  tripId,
  previousId,
  value,
  onChange,
}: {
  state: AppWorkspace;
  tripId: string;
  previousId?: string;
  value?: string;
  onChange?: (v: string) => void;
}) {
  const candidates = tripId
    ? quoteLeadCandidates(state.leads ?? seedLeads(travelOf(state)), tripId, previousId)
    : [];
  if (candidates.length < 2) return null;
  const controlled = value !== undefined;
  return (
    <label>
      Inquiry this quote answers
      <select
        name="quoteLead"
        aria-label="Inquiry this quote answers"
        required
        {...(controlled
          ? {value, onChange: (e) => onChange?.(e.target.value)}
          : {defaultValue: ''})}
      >
        <option value="">Choose inquiry…</option>
        {candidates.map((l) => (
          <option key={l.id} value={l.id}>
            {l.destination} · {money(l.budgetCents)}
            {l.receivedAt ? ' · ' + l.receivedAt.slice(0, 10) : ''}
          </option>
        ))}
        <option value="none">Not linked to an inquiry</option>
      </select>
    </label>
  );
}

/** Map the picker value to the command's choice: absent → automatic, "none" → explicitly unlinked. */
export function leadChoice(value: string | null | undefined): LeadChoice {
  if (value === null || value === undefined || value === '') return undefined;
  return value === 'none' ? null : value;
}
export const leadChoiceFrom = (f: FormData): LeadChoice =>
  leadChoice(f.get('quoteLead') as string | null);
