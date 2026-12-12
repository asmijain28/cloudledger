import { useState } from 'react';
import toast from 'react-hot-toast';
import FormField from './FormField';
import { resourceApi } from '../api/services';
import { getErrorMessage } from '../utils/errors';

/** Upload a billing CSV and show which rows were imported and which failed. */
export default function CsvImport({ projects, onDone, onCancel }) {
  const [file, setFile] = useState(null);
  const [projectId, setProjectId] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return setError('Choose a CSV file first');
    setUploading(true);
    setError('');
    try {
      const result = await resourceApi.importCsv(file, projectId || undefined);
      setReport(result);
      if (result.imported > 0) {
        toast.success(`Imported ${result.imported} resource(s)`);
        onDone();
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Import failed'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <p className="muted small">
        Columns: <code>name, provider, type, region, monthlyCost, status, tags, project</code>. The <code>project</code>{' '}
        column is a project name; rows without it go to the default project below. FOCUS column names (ResourceName,
        ProviderName, ServiceCategory, RegionName, BilledCost) also work.
      </p>
      <FormField label="CSV file">
        <input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files[0] || null)} />
      </FormField>
      <FormField label="Default project (optional)">
        <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">— use the project column —</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
      </FormField>
      {error && <p className="field__error">{error}</p>}

      {report && (
        <div className="import-report card">
          <strong>
            {report.imported} of {report.totalRows} rows imported
          </strong>
          {report.failed.length > 0 && (
            <ul>
              {report.failed.map((f) => (
                <li key={f.line}>
                  Line {f.line}: {f.errors.join('; ')}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Close
        </button>
        <button className="btn btn--primary" disabled={uploading}>
          {uploading ? 'Importing…' : 'Import'}
        </button>
      </div>
    </form>
  );
}
