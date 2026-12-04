// MOD-07 · One automation center: follow-up suggestions, payment reminder rules and supplier data checks.
// The former Automation builder, Workflow engine and Payment reminders addresses open the matching tab.
import {AgencyAutomation, Campaigns, CommunicationCenter} from './agency-automation.tsx';
import {Audit, Rules} from './commercial.tsx';
import {FileTabs} from './file-tabs.tsx';
import {Heading} from './ui/layout.tsx';
import type {AppWorkspace, WorkspaceChange} from './workspace.ts';

export type AutomationTab = 'follow-ups' | 'rules' | 'messages' | 'campaigns' | 'checks';

export function AutomationCenter({
  state,
  change,
  notice,
  initial,
}: {
  state: AppWorkspace;
  change: WorkspaceChange;
  notice: (message: string) => void;
  initial: AutomationTab;
}) {
  return (
    <>
      <Heading
        eyebrow="ATLAS · AUTOMATION"
        title="Automation center"
        description="Suggestions and rules that prepare work for you: follow-up tasks, payment reminders, customer communications, campaign drafts and checks on supplier data. Each one runs when you ask and is reviewed before anything is recorded; nothing is sent to customers or suppliers."
      />
      <FileTabs<AutomationTab>
        label="Automation"
        initial={initial}
        tabs={[
          {
            id: 'follow-ups',
            label: 'Follow-up suggestions',
            content: <AgencyAutomation state={state} change={change} embedded />,
          },
          {
            id: 'rules',
            label: 'Payment reminder rules',
            content: <Rules state={state} change={change} notice={notice} embedded />,
          },
          {
            id: 'messages',
            label: 'Communications',
            content: <CommunicationCenter state={state} change={change} embedded />,
          },
          {
            id: 'campaigns',
            label: 'Campaigns',
            content: <Campaigns state={state} change={change} embedded />,
          },
          {
            id: 'checks',
            label: 'Supplier data checks',
            content: <Audit state={state} change={change} notice={notice} embedded />,
          },
        ]}
      />
    </>
  );
}
