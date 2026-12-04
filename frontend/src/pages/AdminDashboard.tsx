import { useEffect, useState } from 'react';
import { authJson } from '../lib/api';
import { MyActions } from './MyActions';
import { RoleDashboard } from './RoleDashboard';

export function AdminDashboard() {
  const [reports, setReports] = useState<any[]>([]);
  const [totalIncome, setTotalIncome] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      authJson<{ reports: any[] }>('/api/reports').catch(() => ({ reports: [] })),
      authJson<{ transactions: any[] }>('/api/treasury').catch(() => ({ transactions: [] })),
    ]).then(([reportsData, treasuryData]) => {
      setReports(reportsData.reports || []);
      const income = (treasuryData.transactions || [])
        .filter((t: any) => t.type === 'income' && !t.isBalanceMarker)
        .reduce((a: number, b: any) => a + b.amount, 0);
      setTotalIncome(income);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="text-center p-8 text-gray-500">Loading dashboard...</div>;

  return (
    <div className="space-y-6">
      <RoleDashboard />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded shadow border-l-4 border-green-500">
          <p className="text-gray-500 text-sm">Total Income</p>
          <p className="text-2xl font-bold">KES {totalIncome.toLocaleString()}</p>
        </div>
        <div className="bg-white p-4 rounded shadow border-l-4 border-blue-500">
          <p className="text-gray-500 text-sm">Ministration Reports</p>
          <p className="text-2xl font-bold">{reports.length}</p>
        </div>
      </div>
      <MyActions />
    </div>
  );
}
