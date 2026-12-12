export default function EmptyState({ title, message, action }) {
  return (
    <div className="empty">
      <div className="empty__title">{title}</div>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}
