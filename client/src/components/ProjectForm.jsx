import { useState } from 'react';
import FormField from './FormField';
import { getFieldErrors, getErrorMessage } from '../utils/errors';

/** Create or edit a project. `initial` is the project being edited, or undefined for a new one. */
export default function ProjectForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    description: initial?.description || '',
    monthlyBudget: initial?.monthlyBudget ?? '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = {};
    if (form.name.trim().length < 2) clientErrors.name = 'Name must be at least 2 characters';
    if (form.monthlyBudget === '' || Number(form.monthlyBudget) < 0) clientErrors.monthlyBudget = 'Enter a budget of 0 or more';
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSaving(true);
    setFormError('');
    try {
      await onSubmit({ ...form, monthlyBudget: Number(form.monthlyBudget) });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err, 'Could not save the project'));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FormField label="Project name" error={errors.name}>
        <input name="name" value={form.name} onChange={onChange} placeholder="e.g. Payments API" autoFocus />
      </FormField>
      <FormField label="Monthly budget" error={errors.monthlyBudget}>
        <input name="monthlyBudget" type="number" min="0" step="0.01" value={form.monthlyBudget} onChange={onChange} />
      </FormField>
      <FormField label="Description (optional)" error={errors.description}>
        <textarea name="description" rows="2" value={form.description} onChange={onChange} />
      </FormField>
      {formError && <p className="field__error">{formError}</p>}
      <div className="form-actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn--primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save project'}
        </button>
      </div>
    </form>
  );
}
