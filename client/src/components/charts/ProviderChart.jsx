import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatMoney } from '../../utils/format';

const COLORS = { AWS: '#f59e0b', AZURE: '#2563eb', GCP: '#16a34a' };

/** Donut chart of monthly spend per cloud provider. */
export default function ProviderChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={data} dataKey="total" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={2}>
          {data.map((d) => (
            <Cell key={d.name} fill={COLORS[d.name] || '#94a3b8'} />
          ))}
        </Pie>
        <Tooltip formatter={(value) => formatMoney(value)} />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}
