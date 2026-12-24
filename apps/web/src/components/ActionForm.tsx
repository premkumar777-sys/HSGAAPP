import { useId, useState } from 'react';
import type { FormEvent } from 'react';

import { ErrorAlert } from '@/components/DataTable';
import { Button } from '@/components/ui';

/**
 * A button that first asks for a reason or note, then acts. While saving it
 * cannot be pressed again; an error stays next to it.
 */
export function ActionForm({
  label,
  noteLabel,
  required = false,
  variant = 'outline',
  onConfirm,
}: {
  label: string;
  /** What to write, e.g. "Reason". */
  noteLabel: string;
  required?: boolean;
  variant?: 'primary' | 'outline';
  onConfirm: (note: string) => Promise<void>;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (required && note.trim().length < 3) return setError('Give a reason.');
    setError('');
    setBusy(true);
    try {
      await onConfirm(note.trim());
      setOpen(false);
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save it.');
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <Button variant={variant} onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }
  return (
    <form className="action-form" onSubmit={(e) => void submit(e)} noValidate>
      <ErrorAlert message={error} />
      <div className="field">
        <label htmlFor={id}>
          {noteLabel}
          {required ? '' : ' (optional)'}
        </label>
        <input id={id} className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
      </div>
      <Button type="submit" loading={busy}>
        {label}
      </Button>
      <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
        Back
      </Button>
    </form>
  );
}
