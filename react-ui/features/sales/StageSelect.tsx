import type {Lead, Stage} from '../../../src/sales.ts';
import {nextStages} from '../../../src/sales.ts';
import {labels} from './presentation.ts';

/** The keyboard path for a stage change, shared by the board cards and the table rows. */
export function StageSelect({
  lead,
  busy,
  onMove,
}: {
  lead: Lead;
  busy: boolean;
  onMove: (leadId: string, stage: Stage) => Promise<boolean>;
}) {
  const stages = nextStages(lead.stage);
  if (!stages.length) return null;
  return (
    <label className="stage-select">
      Move stage
      <select
        aria-label={'Move ' + lead.destination}
        disabled={busy}
        value=""
        onChange={(event) => {
          const stage = stages.find((value) => value === event.target.value);
          if (stage) void onMove(lead.id, stage);
        }}
      >
        <option value="">Choose stage…</option>
        {stages.map((stage) => (
          <option key={stage} value={stage}>
            {labels[stage]}
          </option>
        ))}
      </select>
    </label>
  );
}
