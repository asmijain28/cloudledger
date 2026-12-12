export default function StatCard({ label, value, sub }) {
  return (
    <div className="card">
      <div className="stat__label">{label}</div>
      <div className="stat__value">{value}</div>
      {sub && <div className="stat__sub">{sub}</div>}
    </div>
  );
}
