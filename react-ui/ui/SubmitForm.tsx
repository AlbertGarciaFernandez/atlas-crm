import {useState, type FormEvent, type ReactNode} from 'react';

export function SubmitForm({
  children,
  action,
  onSave,
}: {
  children: ReactNode;
  action: string;
  onSave: (read: (key: string) => string) => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setSaving(true);
    try {
      if (await onSave((key) => String(values.get(key) ?? ''))) form.reset();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="fields" onSubmit={handleSubmit}>
      {children}
      <button disabled={saving}>{saving ? 'Saving…' : action}</button>
    </form>
  );
}
