const LABELS = { OK: 'On track', WARNING: 'Warning', OVER_BUDGET: 'Over budget', RUNNING: 'Running', STOPPED: 'Stopped' };

export default function StatusBadge({ status }) {
  return <span className={`badge badge--${status}`}>{LABELS[status] || status}</span>;
}
