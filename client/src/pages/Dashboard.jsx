import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { analyticsApi } from '../api/services';
import { getErrorMessage } from '../utils/errors';
import { formatMoney } from '../utils/format';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import StatCard from '../components/StatCard';
import BudgetBar from '../components/BudgetBar';
import StatusBadge from '../components/StatusBadge';
import ProviderChart from '../components/charts/ProviderChart';
import ProjectBudgetChart from '../components/charts/ProjectBudgetChart';

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSummary(await analyticsApi.summary());
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load the dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Spinner label="Loading dashboard…" />;
  if (error) {
    return (
      <EmptyState
        title="Something went wrong"
        message={error}
        action={
          <button className="btn btn--primary" onClick={load}>
            Try again
          </button>
        }
      />
    );
  }

  if (summary.projectCount === 0) {
    return (
      <div className="card">
        <EmptyState
          title="Welcome to CloudLedger"
          message="Create your first project with a monthly budget, then add or import its cloud resources."
          action={
            <Link className="btn btn--primary" to="/projects">
              Create a project
            </Link>
          }
        />
      </div>
    );
  }

  const budgetUsed = summary.totalBudget > 0 ? Math.round((summary.totalMonthlyCost / summary.totalBudget) * 100) : null;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Monthly cloud spend across all your projects.</p>
        </div>
        <button className="btn btn--ghost" onClick={load}>
          ↻ Refresh
        </button>
      </div>

      <div className="grid grid--stats">
        <StatCard label="Monthly spend" value={formatMoney(summary.totalMonthlyCost)} sub={`across ${summary.projectCount} project(s)`} />
        <StatCard
          label="Total budget"
          value={formatMoney(summary.totalBudget)}
          sub={budgetUsed == null ? 'No budgets set' : `${budgetUsed}% used`}
        />
        <StatCard label="Resources" value={summary.resourceCount} sub={`${summary.runningCount} running`} />
        <StatCard
          label="Potential savings"
          value={formatMoney(summary.potentialSavings)}
          sub={`${summary.idleResources.length} idle resource(s)`}
        />
      </div>

      {summary.resourceCount === 0 ? (
        <div className="card">
          <EmptyState
            title="No resources yet"
            message="Add resources by hand or import a billing CSV to see your spend."
            action={
              <Link className="btn btn--primary" to="/resources">
                Add resources
              </Link>
            }
          />
        </div>
      ) : (
        <div className="grid grid--2">
          <div className="card">
            <h2>Spend by provider</h2>
            <ProviderChart data={summary.byProvider} />
          </div>
          <div className="card">
            <h2>Spend vs budget by project</h2>
            <ProjectBudgetChart data={summary.byProject} />
          </div>
        </div>
      )}

      <div className="grid grid--2">
        <div className="card">
          <h2>Budget alerts</h2>
          {summary.alerts.length === 0 ? (
            <p className="muted">All projects are within budget. 🎉</p>
          ) : (
            summary.alerts.map((a) => (
              <div key={a.projectId} className={`alert alert--${a.status}`}>
                {a.status === 'OVER_BUDGET' ? '🔴' : '🟠'} {a.message}
              </div>
            ))
          )}
          <h2 style={{ marginTop: '1.25rem' }}>Projects</h2>
          <ul className="list">
            {summary.byProject.map((p) => (
              <li key={p.id} style={{ display: 'block' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{p.name}</strong>
                  <StatusBadge status={p.status} />
                </div>
                <BudgetBar usagePercent={p.usagePercent} status={p.status} />
                <span className="muted small">
                  {formatMoney(p.spent)} of {formatMoney(p.budget)}
                  {p.usagePercent != null && ` (${p.usagePercent}%)`}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h2>Idle resources</h2>
          {summary.idleResources.length === 0 ? (
            <p className="muted">No idle resources found.</p>
          ) : (
            <ul className="list">
              {summary.idleResources.map((r) => (
                <li key={r._id}>
                  <div>
                    <strong>{r.name}</strong>{' '}
                    <span className="muted small">
                      {r.provider} · {r.project?.name}
                    </span>
                    <div className="muted small">{r.idleReason}</div>
                  </div>
                  <strong>{formatMoney(r.monthlyCost)}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
