import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';

interface Action {
  id: number;
  description: string;
  assignedRole: string;
  dueDate: string | null;
  status: string;
  reviewStatus: string;
  reviewedAt: string | null;
  createdAt: string;
  minutesId: number | null;
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  pending_review: 'bg-blue-100 text-blue-800',
  done: 'bg-green-100 text-green-800',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  pending_review: 'Pending Review',
  done: 'Done',
};

export function MyActions() {
  const [actions, setActions] = useState<Action[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    authJson<{ actions: Action[] }>('/api/actions/my')
      .then(d => setActions(d.actions || []))
      .catch(() => setActions([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleMarkDone = async (id: number) => {
    if (!confirm('Mark this action as done? The Chair will review it.')) return;
    const res = await authFetch(`/api/actions/${id}/mark-done`, { method: 'PUT' });
    if (res.ok) {
      load();
    } else {
      const err = await res.json();
      alert('Failed: ' + (err.error || 'Unknown'));
    }
  };

  if (loading) {
    return <div className="text-sm text-gray-500 p-4">Loading actions...</div>;
  }

  if (actions.length === 0) {
    return null;  // Don't show widget if user has no actions
  }

  const pending = actions.filter(a => a.reviewStatus === 'pending').length;

  return (
    <div className="bg-white rounded-lg shadow p-4 md:p-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-base">My Actions</h3>
        {pending > 0 && (
          <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{pending} pending</span>
        )}
      </div>

      <div className="space-y-2">
        {actions.map(a => (
          <div key={a.id} className="border rounded p-3 text-sm">
            <div className="flex justify-between items-start gap-3">
              <div className="flex-1">
                <p className="font-medium">{a.description}</p>
                <div className="text-xs text-gray-500 mt-1 space-x-3">
                  {a.dueDate && <span>Due {new Date(a.dueDate).toLocaleDateString()}</span>}
                  <span className={`inline-block px-2 py-0.5 rounded ${STATUS_COLORS[a.reviewStatus] || 'bg-gray-100'}`}>
                    {STATUS_LABELS[a.reviewStatus] || a.reviewStatus}
                  </span>
                </div>
              </div>
              {a.reviewStatus === 'pending' && (
                <button
                  onClick={() => handleMarkDone(a.id)}
                  className="bg-green-600 text-white text-xs px-3 py-1 rounded whitespace-nowrap"
                >
                  Mark Done
                </button>
              )}
              {a.reviewStatus === 'pending_review' && (
                <span className="text-xs text-blue-600 whitespace-nowrap">Awaiting Chair</span>
              )}
              {a.reviewStatus === 'done' && (
                <span className="text-xs text-green-600 whitespace-nowrap">✓ Approved</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
