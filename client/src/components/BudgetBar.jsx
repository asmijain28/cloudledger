/** Horizontal bar showing how much of a budget is used. Colour follows the status (OK / WARNING / OVER_BUDGET). */
export default function BudgetBar({ usagePercent, status }) {
  const width = Math.min(usagePercent ?? 100, 100);
  return (
    <div className="budget-bar" title={usagePercent == null ? 'No budget set' : `${usagePercent}% used`}>
      <div className={`budget-bar__fill budget-bar__fill--${status}`} style={{ width: `${width}%` }} />
    </div>
  );
}
