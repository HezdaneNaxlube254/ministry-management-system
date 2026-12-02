import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';

interface ResetRequest {
  id: number;
  accountId: number;
  username: string;
  role: string;
  requestedAt: string;
}

export function ChairPasswordRequests() {
  const [requests, setRequests] = useState<ResetRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    authJson<{ requests: ResetRequest[] }>('/api/password/pending')
      .then(d => setRequests(d.requests || []))
      .catch(() => setRequests([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleApprove = async (id: number) => {
    const res = await authFetch(`/api/password/${id}/approve`, { method: 'POST' });
    if (res.ok) {
      load();
    } else {
      const err = await res.json();
      alert('Approve failed: ' + (err.error || 'Unknown'));
    }
  };

  const handleReject = async (id: number) => {
    if (!confirm('Reject this request? The user will NOT be able to reset their password.')) return;
    const res = await authFetch(`/api/password/${id}/reject`, { method: 'POST' });
    if (res.ok) {
      load();
    } else {
      const err = await res.json();
      alert('Reject failed: ' + (err.error || 'Unknown'));
    }
  };

  return (
    <div className="bg-white p-4 md:p-6 rounded-lg shadow">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Password Reset Requests</h2>
        <button onClick={load} className="text-sm text-blue-600 hover:underline">Refresh</button>
      </div>

      {loading ? (
        <p className="text-gray-500 text-center p-6">Loading...</p>
      ) : requests.length === 0 ? (
        <p className="text-gray-500 text-center p-6">No pending password reset requests.</p>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm border min-w-[600px]">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-2 text-left">Username</th>
                <th className="p-2 text-left">Role</th>
                <th className="p-2 text-left">Requested</th>
                <th className="p-2"></th>
              </tr>
            </thead>
            <tbody>
              {requests.map(r => (
                <tr key={r.id} className="border-t">
                  <td className="p-2 font-mono">{r.username}</td>
                  <td className="p-2 capitalize">{r.role}</td>
                  <td className="p-2 text-gray-500">{new Date(r.requestedAt).toLocaleString()}</td>
                  <td className="p-2 text-right space-x-2 whitespace-nowrap">
                    <button onClick={() => handleApprove(r.id)} className="bg-green-600 text-white text-xs px-2 py-1 rounded">
                      Approve (reset to ministry2026)
                    </button>
                    <button onClick={() => handleReject(r.id)} className="bg-red-600 text-white text-xs px-2 py-1 rounded">
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
