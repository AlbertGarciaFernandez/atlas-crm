import {useEffect, useId, useRef, useState, type ReactNode} from 'react';

type DialogActions = {cancel: () => void; saved: () => void; edited: () => void};
type Props = {
  title: string;
  description: string;
  trigger: string;
  busy: boolean;
  children: (actions: DialogActions) => ReactNode;
};

export function FormDialog({title, description, trigger, busy, children}: Props) {
  const titleId = useId(),
    descriptionId = useId();
  const dialog = useRef<HTMLDialogElement>(null),
    button = useRef<HTMLButtonElement>(null);
  const priorFocus = useRef<HTMLElement | null>(null),
    keep = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false),
    [dirty, setDirty] = useState(false),
    [review, setReview] = useState(false);

  useEffect(() => {
    if (!open) return;
    const el = dialog.current;
    el?.showModal();
    el?.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    return () => {
      if (el?.open) el.close();
    };
  }, [open]);
  useEffect(() => {
    if (review) keep.current?.focus();
  }, [review]);
  useEffect(() => {
    if (!dirty && !busy) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, busy]);

  function close() {
    dialog.current?.close();
    setOpen(false);
    setDirty(false);
    setReview(false);
    button.current?.focus();
  }
  function keepEditing() {
    setReview(false);
    // The form is inert until the review view has left the DOM.
    const target = priorFocus.current;
    requestAnimationFrame(() => {
      if (target?.isConnected) target.focus();
    });
  }
  function cancel() {
    if (busy) return;
    if (review) {
      keepEditing();
      return;
    }
    if (!dirty) {
      close();
      return;
    }
    priorFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setReview(true);
  }
  return (
    <>
      <button ref={button} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {trigger}
      </button>
      {open && (
        <dialog
          ref={dialog}
          className="form-dialog"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          onCancel={(e) => {
            e.preventDefault();
            cancel();
          }}
        >
          <header className="form-dialog-header">
            <h2 id={titleId}>{title}</h2>
            <p id={descriptionId}>{description}</p>
          </header>
          {review && (
            <section className="draft-review" aria-label="Unsaved changes">
              <h3>Discard this unsaved draft?</h3>
              <p>Your changes have not been saved.</p>
              <div className="actions">
                <button className="secondary" ref={keep} type="button" onClick={keepEditing}>
                  Keep editing
                </button>
                <button type="button" onClick={close}>
                  Discard draft
                </button>
              </div>
            </section>
          )}
          <div hidden={review}>
            {children({cancel, saved: close, edited: () => setDirty(true)})}
          </div>
        </dialog>
      )}
    </>
  );
}
