export default function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.total === 0) return null;
  const { page, totalPages, total, limit } = pagination;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="pagination">
      <span className="muted small">
        Showing {from}–{to} of {total}
      </span>
      <div className="page-header__actions">
        <button className="btn btn--ghost btn--small" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          ← Previous
        </button>
        <span className="small">
          Page {page} of {totalPages}
        </span>
        <button className="btn btn--ghost btn--small" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next →
        </button>
      </div>
    </div>
  );
}
