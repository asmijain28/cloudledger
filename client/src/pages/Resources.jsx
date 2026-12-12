import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { projectApi, resourceApi } from '../api/services';
import { getErrorMessage } from '../utils/errors';
import { formatDate, formatMoney, PROVIDERS, RESOURCE_TYPES, STATUSES } from '../utils/format';
import useDebounce from '../hooks/useDebounce';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import ResourceForm from '../components/ResourceForm';
import CsvImport from '../components/CsvImport';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';

const PAGE_SIZE = 10;

export default function Resources() {
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [result, setResult] = useState({ data: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    project: searchParams.get('project') || '',
    provider: '',
    type: '',
    status: '',
    sort: 'createdAt:desc',
  });
  const [editing, setEditing] = useState(null); // null = closed, {} = new, resource = edit
  const [importing, setImporting] = useState(false);

  const debouncedSearch = useDebounce(search);

  // Projects are needed for the filter and the form's project drop-down.
  useEffect(() => {
    projectApi
      .list()
      .then(setProjects)
      .catch((err) => toast.error(getErrorMessage(err)));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [sortBy, order] = filters.sort.split(':');
    // Only send filters that have a value.
    const params = Object.fromEntries(
      Object.entries({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch.trim(),
        project: filters.project,
        provider: filters.provider,
        type: filters.type,
        status: filters.status,
        sortBy,
        order,
      }).filter(([, v]) => v !== '')
    );
    try {
      setResult(await resourceApi.list(params));
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load resources'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, filters]);

  useEffect(() => {
    load();
  }, [load]);

  // Any filter change goes back to page 1.
  const onFilter = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
    setPage(1);
  };
  const onSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const save = async (data) => {
    if (editing._id) {
      await resourceApi.update(editing._id, data);
      toast.success('Resource updated');
    } else {
      await resourceApi.create(data);
      toast.success('Resource added');
    }
    setEditing(null);
    load();
  };

  const remove = async (resource) => {
    if (!window.confirm(`Delete "${resource.name}"?`)) return;
    try {
      await resourceApi.remove(resource._id);
      toast.success('Resource deleted');
      // If this was the last item on the page, step back a page.
      if (result.data.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete the resource'));
    }
  };

  const hasFilters = search || filters.project || filters.provider || filters.type || filters.status;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Resources</h1>
          <p className="muted">Cloud resources and what they cost each month.</p>
        </div>
        <div className="page-header__actions">
          <button className="btn btn--ghost" onClick={() => setImporting(true)} disabled={projects.length === 0}>
            ⇪ Import CSV
          </button>
          <button className="btn btn--primary" onClick={() => setEditing({})} disabled={projects.length === 0}>
            + Add resource
          </button>
        </div>
      </div>

      {projects.length === 0 && !loading && (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <EmptyState
            title="Create a project first"
            message="Resources belong to a project."
            action={
              <Link className="btn btn--primary" to="/projects">
                Go to projects
              </Link>
            }
          />
        </div>
      )}

      <div className="card">
        <div className="filters">
          <input placeholder="Search name, region or tag…" value={search} onChange={onSearch} aria-label="Search" />
          <select name="project" value={filters.project} onChange={onFilter} aria-label="Project">
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
          <select name="provider" value={filters.provider} onChange={onFilter} aria-label="Provider">
            <option value="">All providers</option>
            {PROVIDERS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select name="type" value={filters.type} onChange={onFilter} aria-label="Type">
            <option value="">All types</option>
            {RESOURCE_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select name="status" value={filters.status} onChange={onFilter} aria-label="Status">
            <option value="">Any status</option>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select name="sort" value={filters.sort} onChange={onFilter} aria-label="Sort">
            <option value="createdAt:desc">Newest first</option>
            <option value="monthlyCost:desc">Cost: high to low</option>
            <option value="monthlyCost:asc">Cost: low to high</option>
            <option value="name:asc">Name A–Z</option>
            <option value="lastActiveAt:asc">Least recently active</option>
          </select>
        </div>

        {loading ? (
          <Spinner label="Loading resources…" />
        ) : error ? (
          <EmptyState
            title="Something went wrong"
            message={error}
            action={
              <button className="btn btn--primary" onClick={load}>
                Try again
              </button>
            }
          />
        ) : result.data.length === 0 ? (
          <EmptyState
            title={hasFilters ? 'No matching resources' : 'No resources yet'}
            message={hasFilters ? 'Try different filters.' : 'Add a resource or import a billing CSV.'}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Project</th>
                    <th>Provider</th>
                    <th>Type</th>
                    <th>Region</th>
                    <th>Status</th>
                    <th className="num">Monthly cost</th>
                    <th>Last active</th>
                    <th>Tags</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((r) => (
                    <tr key={r._id}>
                      <td>
                        <strong>{r.name}</strong>
                      </td>
                      <td>{r.project?.name}</td>
                      <td>{r.provider}</td>
                      <td>{r.type}</td>
                      <td>{r.region}</td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="num">{formatMoney(r.monthlyCost)}</td>
                      <td>{formatDate(r.lastActiveAt)}</td>
                      <td>
                        {r.tags.map((t) => (
                          <span key={t} className="tag">
                            {t}
                          </span>
                        ))}
                      </td>
                      <td>
                        <button className="btn btn--ghost btn--small" onClick={() => setEditing(r)}>
                          Edit
                        </button>{' '}
                        <button className="btn btn--danger btn--small" onClick={() => remove(r)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={result.pagination} onPageChange={setPage} />
          </>
        )}
      </div>

      {editing && (
        <Modal title={editing._id ? 'Edit resource' : 'Add resource'} onClose={() => setEditing(null)}>
          <ResourceForm
            initial={editing._id ? editing : undefined}
            projects={projects}
            defaultProjectId={filters.project}
            onSubmit={save}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}

      {importing && (
        <Modal title="Import resources from CSV" onClose={() => setImporting(false)}>
          <CsvImport projects={projects} onDone={load} onCancel={() => setImporting(false)} />
        </Modal>
      )}
    </>
  );
}
