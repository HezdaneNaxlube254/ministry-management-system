import { useState, useEffect } from 'react';
import { authJson } from '../lib/api';

interface AuditEntry {
  id: number;
  actorAccountId: number | null;
  action: string;
  targetType: string | null;
  targetId: number | null;
  metadata: string | null;
  createdAt: string;
}

export function AuditLog() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    authJson<{ entries: AuditEntry[] }>('/api/admin/audit-log')
      .then(d => setEntries(d.entries || []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = entries.filter(e =>
    !filter ||
    e.action.toLowerCase().includes(filter.toLowerCase()) ||
    (e.metadata && e.metadata.toLowerCase().includes(filter.toLowerCase()))
  );

  return (
    <div className="bg-white p-4 md:p-6 rounded-lg shadow">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Audit Log ({filtered.length})</h2>
      </div>

      <input
        type="text"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter by action or metadata..."
        className="w-full p-2 border rounded mb-4 text-sm"
      />

      {loading ? (
        <p className="text-gray-500 text-center p-6">Loading...</p>
      ) : filtered.length === 0 ? (
        <p className="text-gray-500 text-center p-6">No audit entries yet.</p>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm border min-w-[700px]">
            <thead className="bg-gray-100 sticky top-0">
              <tr>
                <th className="p-2 text-left">Time</th>
                <th className="p-2 text-left">Actor</th>
                <th className="p-2 text-left">Action</th>
                <th className="p-2 text-left">Target</th>
                <th className="p-2 text-left">Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(e => (
                <tr key={e.id} className="border-t hover:bg-gray-50">
                  <td className="p-2 whitespace-nowrap text-xs">{new Date(e.createdAt).toLocaleString()}</td>
                  <td className="p-2 text-xs">{e.actorAccountId ? `#${e.actorAccountId}` : '—'}</td>
                  <td className="p-2">
                    <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs font-mono">{e.action}</span>
                  </td>
                  <td className="p-2 text-xs text-gray-600">
                    {e.targetType ? `${e.targetType} #${e.targetId}` : '—'}
                  </td>
                  <td className="p-2 text-xs text-gray-500 truncate max-w-xs">{e.metadata || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
