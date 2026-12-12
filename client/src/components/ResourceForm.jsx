import { useState } from 'react';
import FormField from './FormField';
import { getFieldErrors, getErrorMessage } from '../utils/errors';
import { PROVIDERS, RESOURCE_TYPES, STATUSES, toDateInput } from '../utils/format';

/** Create or edit a resource. `projects` fills the project drop-down. */
export default function ResourceForm({ initial, projects, defaultProjectId, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    project: initial?.project?._id || initial?.project || defaultProjectId || projects[0]?._id || '',
    provider: initial?.provider || 'AWS',
    type: initial?.type || 'VM',
    region: initial?.region || '',
    monthlyCost: initial?.monthlyCost ?? '',
    status: initial?.status || 'RUNNING',
    tags: initial?.tags?.join(', ') || '',
    lastActiveAt: toDateInput(initial?.lastActiveAt || new Date()),
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = {};
    if (!form.name.trim()) clientErrors.name = 'Name is required';
    if (!form.project) clientErrors.project = 'Choose a project';
    if (form.monthlyCost === '' || Number(form.monthlyCost) < 0) clientErrors.monthlyCost = 'Enter a cost of 0 or more';
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSaving(true);
    setFormError('');
    try {
      await onSubmit({
        ...form,
        monthlyCost: Number(form.monthlyCost),
        region: form.region.trim() || undefined,
        lastActiveAt: form.lastActiveAt || undefined,
      });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err, 'Could not save the resource'));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-row">
        <FormField label="Name" error={errors.name}>
          <input name="name" value={form.name} onChange={onChange} placeholder="e.g. web-server-1" autoFocus />
        </FormField>
        <FormField label="Project" error={errors.project}>
          <select name="project" value={form.project} onChange={onChange}>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Provider" error={errors.provider}>
          <select name="provider" value={form.provider} onChange={onChange}>
            {PROVIDERS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Type" error={errors.type}>
          <select name="type" value={form.type} onChange={onChange}>
            {RESOURCE_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Monthly cost" error={errors.monthlyCost}>
          <input name="monthlyCost" type="number" min="0" step="0.01" value={form.monthlyCost} onChange={onChange} />
        </FormField>
        <FormField label="Status" error={errors.status}>
          <select name="status" value={form.status} onChange={onChange}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Region" error={errors.region}>
          <input name="region" value={form.region} onChange={onChange} placeholder="e.g. ap-south-1" />
        </FormField>
        <FormField label="Last active" error={errors.lastActiveAt} hint="Used to detect idle resources">
          <input name="lastActiveAt" type="date" value={form.lastActiveAt} onChange={onChange} />
        </FormField>
      </div>
      <FormField label="Tags" error={errors.tags} hint="Comma separated, e.g. prod, backend">
        <input name="tags" value={form.tags} onChange={onChange} />
      </FormField>
      {formError && <p className="field__error">{formError}</p>}
      <div className="form-actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn--primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save resource'}
        </button>
      </div>
    </form>
  );
}
