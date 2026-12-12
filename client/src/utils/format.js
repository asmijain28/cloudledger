const currency = import.meta.env.VITE_CURRENCY || 'USD';

const money = new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 });

export const formatMoney = (value) => money.format(value || 0);

export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

/** Value for an <input type="date">: YYYY-MM-DD */
export const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

export const PROVIDERS = ['AWS', 'AZURE', 'GCP'];
export const RESOURCE_TYPES = ['VM', 'STORAGE', 'DATABASE', 'NETWORK', 'OTHER'];
export const STATUSES = ['RUNNING', 'STOPPED'];
