// MOD-07 · Guided rule creation: name, conditions, then a review showing what the rule would find today.
import {useState, type FormEvent} from 'react';
import {localDate} from '../src/dates.ts';
import {paymentReminders, type Travel} from '../src/travel.ts';

export type RuleDraft = {name: string; days: string; minimum: string};
const steps = ['Name', 'Conditions', 'Review'] as const;

function matches(travel: Travel, d: RuleDraft): number | null {
  try {
    const min = Math.round(Number(d.minimum.replace(',', '.')) * 100);
    return paymentReminders(travel, localDate(), Number(d.days)).filter((x) => x.outstanding >= min)
      .length;
  } catch {
    return null;
  }
}

export function RuleWizard({
  travel,
  initial,
  busy,
  onSave,
  onCancel,
}: {
  travel: Travel;
  initial: RuleDraft;
  busy: boolean;
  onSave: (draft: RuleDraft) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [step, setStep] = useState(0),
    [draft, setDraft] = useState(initial);
  const field = (key: keyof RuleDraft, label: string, type = 'text') => (
    <label>
      {label}
      <input
        type={type}
        required
        value={draft[key]}
        onChange={(e) => setDraft({...draft, [key]: e.target.value})}
      />
    </label>
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < steps.length - 1) return setStep(step + 1);
    if (await onSave(draft)) {
      setStep(0);
      setDraft(initial);
    }
  }
  const found = matches(travel, draft);
  return (
    <form onSubmit={submit}>
      <ol className="wizard-steps" aria-label="Rule steps">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>
      <div className="fields">
        {step === 0 && field('name', 'Rule name')}
        {step === 1 && (
          <>
            {field('days', 'Departure within days', 'number')}
            {field('minimum', 'Minimum outstanding EUR')}
          </>
        )}
        {step === 2 && (
          <p>
            “{draft.name}”: trips departing within {draft.days} days that still owe at least EUR{' '}
            {draft.minimum}.{' '}
            {found === null ? 'Check the conditions.' : `${found} trip(s) match today.`}
          </p>
        )}
      </div>
      <div className="actions">
        {step > 0 && (
          <button type="button" className="secondary" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        <button key={step === 2 ? 'save' : 'next'} disabled={busy}>
          {step === 2 ? 'Save rule' : 'Next'}
        </button>
        {onCancel && (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel edit
          </button>
        )}
      </div>
    </form>
  );
}
