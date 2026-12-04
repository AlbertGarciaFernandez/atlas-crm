import {addBooking, recordPayment} from '../src/travel.ts';
import {GlobalPayments} from './reservations.tsx';
import {FileTabs} from './file-tabs.tsx';
import {Field as SharedField, Heading as SharedHeading, Panel} from './ui/layout.tsx';
import {SubmitForm} from './ui/SubmitForm.tsx';
import {Table} from './ui/table.tsx';
import {travelOf, type AppWorkspace, type WorkspaceChange} from './workspace.ts';

const currency = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
const Heading = (p: {title: string; description: string}) => (
  <SharedHeading eyebrow="ATLAS · TRAVEL OPERATIONS" {...p} />
);
const Field = (p: {name: string; label: string; type?: string; value?: string}) => (
  <SharedField maxLength={180} {...p} />
);
function Choice({
  name,
  label,
  options,
}: {
  name: string;
  label: string;
  options: {id: string; label: string}[];
}) {
  return (
    <label>
      {label}
      <select aria-label={label} name={name} required defaultValue="">
        <option value="">Select…</option>
        {options.map((x) => (
          <option key={x.id} value={x.id}>
            {x.label}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Bookings({
  state,
  change,
  openTrip,
}: {
  state: AppWorkspace;
  change: WorkspaceChange;
  openTrip: (id: string) => void;
}) {
  const t = travelOf(state);
  const tripOptions = t.trips.map((x) => ({id: x.id, label: x.destination + ' · ' + x.start}));
  const alter = (fn: (x: ReturnType<typeof travelOf>) => ReturnType<typeof travelOf>) =>
    change((s) => ({...s, travel: fn(travelOf(s))}));
  return (
    <>
      <Heading
        title="Bookings & payments"
        description="Bookings and customer payments. Record each payment when it is received; Atlas does not take card or bank payments."
      />
      <FileTabs
        label="Bookings"
        initial="deadlines"
        tabs={[
          {
            id: 'deadlines',
            label: 'Payment deadlines',
            content: <GlobalPayments state={state} openTrip={openTrip} />,
          },
          {
            id: 'bookings',
            label: 'Bookings',
            content: (
              <>
                <Panel title="Record booking">
                  <SubmitForm
                    action="Add booking"
                    onSave={(g) =>
                      alter((s) =>
                        addBooking(
                          s,
                          crypto.randomUUID(),
                          g('trip'),
                          g('title'),
                          g('total'),
                          g('paid'),
                        ),
                      )
                    }
                  >
                    <Choice name="trip" label="Trip" options={tripOptions} />
                    <Field name="title" label="Description" />
                    <Field name="total" label="Total EUR" />
                    <Field name="paid" label="Paid EUR" value="0" />
                  </SubmitForm>
                </Panel>
                <Panel title="Booking register">
                  <Table
                    heads={['Booking', 'Total', 'Paid', 'Outstanding']}
                    rows={t.bookings.map((b) => [
                      b.title,
                      currency(b.total),
                      currency(b.paid),
                      currency(b.total - b.paid),
                    ])}
                  />
                </Panel>
              </>
            ),
          },
          {
            id: 'receive',
            label: 'Receive a payment',
            content: (
              <Panel title="Record payment received">
                <SubmitForm
                  action="Record payment"
                  onSave={(g) =>
                    alter((s) =>
                      recordPayment(
                        s,
                        g('booking'),
                        g('amount'),
                        new Date().toISOString(),
                        g('receipt'),
                      ),
                    )
                  }
                >
                  <Choice
                    name="booking"
                    label="Booking"
                    options={t.bookings
                      .filter((b) => b.paid < b.total)
                      .map((b) => ({id: b.id, label: b.title}))}
                  />
                  <Field name="amount" label="Amount EUR" />
                  <Field name="receipt" label="Receipt reference" />
                </SubmitForm>
              </Panel>
            ),
          },
        ]}
      />
    </>
  );
}
