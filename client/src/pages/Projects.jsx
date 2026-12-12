import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { projectApi } from '../api/services';
import { getErrorMessage } from '../utils/errors';
import { formatMoney } from '../utils/format';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import ProjectForm from '../components/ProjectForm';
import BudgetBar from '../components/BudgetBar';
import StatusBadge from '../components/StatusBadge';

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // null = closed, {} = new project, a project = editing it
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      setProjects(await projectApi.list());
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load projects'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (data) => {
    if (editing._id) {
      await projectApi.update(editing._id, data);
      toast.success('Project updated');
    } else {
      await projectApi.create(data);
      toast.success('Project created');
    }
    setEditing(null);
    load();
  };

  const remove = async (project) => {
    const warning = project.resourceCount
      ? `Delete "${project.name}" and its ${project.resourceCount} resource(s)? This cannot be undone.`
      : `Delete "${project.name}"?`;
    if (!window.confirm(warning)) return;
    try {
      await projectApi.remove(project._id);
      toast.success('Project deleted');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete the project'));
    }
  };

  if (loading) return <Spinner label="Loading projects…" />;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Projects</h1>
          <p className="muted">Each project has a monthly budget. Resources are grouped under projects.</p>
        </div>
        <button className="btn btn--primary" onClick={() => setEditing({})}>
          + New project
        </button>
      </div>

      {error && (
        <EmptyState
          title="Something went wrong"
          message={error}
          action={
            <button className="btn btn--primary" onClick={load}>
              Try again
            </button>
          }
        />
      )}

      {!error && projects.length === 0 && (
        <div className="card">
          <EmptyState
            title="No projects yet"
            message="Create a project such as “Payments API” or “Staging” and give it a monthly budget."
          />
        </div>
      )}

      <div className="grid grid--2">
        {projects.map((p) => (
          <div key={p._id} className="card project-card">
            <div className="project-card__head">
              <div>
                <h2 style={{ marginBottom: 0 }}>{p.name}</h2>
                {p.description && <p className="muted small">{p.description}</p>}
              </div>
              <StatusBadge status={p.status} />
            </div>
            <BudgetBar usagePercent={p.usagePercent} status={p.status} />
            <div className="muted small">
              {formatMoney(p.spent)} of {formatMoney(p.monthlyBudget)}
              {p.usagePercent != null && ` · ${p.usagePercent}% used`} · {p.resourceCount} resource(s)
            </div>
            <div className="project-card__actions">
              <Link className="btn btn--ghost btn--small" to={`/resources?project=${p._id}`}>
                View resources
              </Link>
              <button className="btn btn--ghost btn--small" onClick={() => setEditing(p)}>
                Edit
              </button>
              <button className="btn btn--danger btn--small" onClick={() => remove(p)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <Modal title={editing._id ? 'Edit project' : 'New project'} onClose={() => setEditing(null)}>
          <ProjectForm initial={editing._id ? editing : undefined} onSubmit={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </>
  );
}
