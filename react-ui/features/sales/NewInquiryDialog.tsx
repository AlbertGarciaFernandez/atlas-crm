import {useRef, useState} from 'react';
import {InquiryForm} from '../../inquiries.tsx';
import {FormDialog} from '../../ui/form-dialog.tsx';
import type {AppWorkspace, WorkspaceChange} from '../../workspace.ts';

export function NewInquiryDialog({state, change}: {state: AppWorkspace; change: WorkspaceChange}) {
  const [busy, setBusy] = useState(false);
  return (
    <FormDialog
      title="New inquiry"
      trigger="New inquiry"
      description="Capture what the customer wants to book."
      busy={busy}
    >
      {({cancel, saved, edited}) => (
        <InquiryDialogContent
          state={state}
          change={change}
          cancel={cancel}
          saved={saved}
          edited={edited}
          onBusyChange={setBusy}
        />
      )}
    </FormDialog>
  );
}

type ContentProps = {
  state: AppWorkspace;
  change: WorkspaceChange;
  cancel: () => void;
  saved: () => void;
  edited: () => void;
  onBusyChange: (busy: boolean) => void;
};

function InquiryDialogContent({state, change, cancel, saved, edited, onBusyChange}: ContentProps) {
  const [error, setError] = useState('');
  const errorMessage = useRef<HTMLParagraphElement>(null);

  function showError(message: string) {
    setError(message);
    requestAnimationFrame(() => errorMessage.current?.focus());
  }

  return (
    <>
      {error && (
        <p className="form-error" role="alert" tabIndex={-1} ref={errorMessage}>
          {error}
        </p>
      )}
      <InquiryForm
        state={state}
        change={change}
        onBusyChange={onBusyChange}
        onFailure={showError}
        onClose={cancel}
        onSaved={saved}
        onEdit={() => {
          setError('');
          edited();
        }}
      />
    </>
  );
}
