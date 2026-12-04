import type {Workspace} from './demo-model.ts';
import {auditWorkflow, filterSuppliers} from './demo-model.ts';
import {paymentReminders, travelerView, type Travel} from './travel.ts';
import {runWorkflow, type Trace} from './workflow.ts';

export type CopilotRequest =
  | {tool: 'supplier-search'; query: string}
  | {tool: 'supplier-audit'}
  | {tool: 'payment-reminders'; date: string; days: number}
  | {tool: 'trip-summary'; tripId: string};
export type CopilotAnswer = {summary: string; columns: string[]; rows: string[][]; source: string};
export type CopilotResult = {
  status: 'completed' | 'failed';
  answer: CopilotAnswer | null;
  trace: Trace[];
  modelCalls: 0;
};
type Context = {answer: CopilotAnswer | null};
const eur = (c: number) => 'EUR ' + (c / 100).toFixed(2);
export async function runCopilot(
  workspace: Workspace,
  travel: Travel,
  request: CopilotRequest,
): Promise<CopilotResult> {
  const result = await runWorkflow<Context>({answer: null}, [
    {
      id: 'validate-request',
      kind: 'deterministic',
      run: (s) => {
        if (
          !['supplier-search', 'supplier-audit', 'payment-reminders', 'trip-summary'].includes(
            request.tool,
          )
        )
          throw Error('Unknown tool.');
        if (
          request.tool === 'supplier-search' &&
          (typeof request.query !== 'string' || !request.query.trim() || request.query.length > 200)
        )
          throw Error('Provide a supplier query.');
        return {...s};
      },
    },
    {
      id: request.tool,
      kind: 'deterministic',
      run: async (s) => {
        let answer: CopilotAnswer;
        switch (request.tool) {
          case 'supplier-search': {
            const rows = filterSuppliers(workspace.suppliers, request.query, 'all', 'all');
            answer = {
              summary: rows.length + ' matching local research records; showing up to 25.',
              columns: ['Supplier', 'Category', 'Registration', 'Spain eligibility'],
              rows: rows
                .slice(0, 25)
                .map((r) => [
                  r.name,
                  r.category,
                  r.registration,
                  r.eligibility === null ? 'Unknown' : r.eligibility ? 'Yes' : 'No',
                ]),
              source: 'Local supplier catalog',
            };
            break;
          }
          case 'supplier-audit': {
            const audit = await auditWorkflow(workspace);
            if (audit.status !== 'completed') throw Error('Audit failed.');
            answer = {
              summary: 'Supplier data quality review. Unknown values are not verified agreements.',
              columns: ['Finding', 'Records'],
              rows: audit.state.findings.map((r) => [r.title, String(r.count)]),
              source: 'Local supplier catalog',
            };
            break;
          }
          case 'payment-reminders': {
            const rows = paymentReminders(travel, request.date, request.days);
            answer = {
              summary: rows.length + ' reminder candidates. No messages sent.',
              columns: ['Trip', 'Departure', 'Outstanding'],
              rows: rows.map((r) => [r.destination, r.start, eur(r.outstanding)]),
              source: 'Local simulated trip and booking records',
            };
            break;
          }
          case 'trip-summary': {
            const trip = travelerView(travel, request.tripId);
            answer = {
              summary:
                trip.destination +
                ' · ' +
                trip.start +
                ' to ' +
                trip.end +
                ' · Outstanding ' +
                eur(trip.outstanding),
              columns: ['Date', 'Planned activity'],
              rows: trip.items.map((r) => [r.date, r.title]),
              source: 'Selected local example trip',
            };
            break;
          }
          default:
            throw Error('Unknown tool.');
        }
        return {...s, answer};
      },
    },
  ]);
  return {
    status: result.status,
    answer: result.status === 'completed' ? result.state.answer : null,
    trace: result.trace,
    modelCalls: 0,
  };
}

/** Restricted natural-language command grammar. No free-form model interpretation. */
export function parseCopilotQuestion(question: string, travel: Travel): CopilotRequest {
  if (typeof question !== 'string' || !question.trim() || question.length > 300)
    throw Error('Enter a supported question (maximum 300 characters).');
  const q = question
    .trim()
    .replace(/[?¿!¡]+$/g, '')
    .trim()
    .replace(/^¿/, '');
  const normalized = q
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (
    /^(audit suppliers|audit supplier data|auditar proveedores|revisar calidad de proveedores)$/.test(
      normalized,
    )
  )
    return {tool: 'supplier-audit'};
  const search = q.match(
    /^(?:search suppliers(?: for)?|find suppliers(?: for)?|buscar proveedores(?: de)?|buscar proveedor(?: de)?)\s*:\s*(.+)$/i,
  );
  if (search && search[1].trim().length <= 200)
    return {tool: 'supplier-search', query: search[1].trim()};
  const summary = q.match(
    /^(?:summarize trip|trip summary|resumir viaje|resumen del viaje)\s*:\s*(.+)$/i,
  );
  if (summary) {
    const name = summary[1].trim().toLowerCase();
    const found = travel.trips.filter(
      (t) => t.destination.toLowerCase() === name || t.id.toLowerCase() === name,
    );
    if (found.length !== 1)
      throw Error('Choose an exact, unique trip destination or use the structured trip selector.');
    return {tool: 'trip-summary', tripId: found[0].id};
  }
  const reminders = normalized.match(
    /^(?:payment reminders|pagos pendientes)\s*:\s*(\d{4}-\d{2}-\d{2})\s*,\s*(\d{1,3})\s*(?:days|dias)$/,
  );
  if (reminders) {
    const days = Number(reminders[2]);
    if (days > 365) throw Error('Reminder window must be 0–365 days.');
    return {tool: 'payment-reminders', date: reminders[1], days};
  }
  throw Error(
    'Unsupported or ambiguous request. Use a suggested question or choose a structured tool.',
  );
}
