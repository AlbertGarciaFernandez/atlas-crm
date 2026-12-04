import type {ReactNode} from 'react';
/** Shared screen primitives (UX-02). Each has at least two consumers: main.tsx and commercial.tsx. */
export function Panel({
  title,
  children,
  label,
}: {
  title: string;
  children: ReactNode;
  label?: string;
}) {
  return (
    <section className="panel" aria-label={label}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Heading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="heading">
      <p>{eyebrow}</p>
      <h1 tabIndex={-1}>{title}</h1>
      <div>{description}</div>
    </div>
  );
}
/** A labelled text input. The label wraps the input so the accessible name is always the visible text. */
export function Field({
  name,
  label,
  value = '',
  type = 'text',
  required = true,
  maxLength,
}: {
  name: string;
  label: string;
  value?: string;
  type?: string;
  required?: boolean;
  maxLength?: number;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        defaultValue={value}
        type={type}
        required={required}
        maxLength={maxLength}
      />
    </label>
  );
}
