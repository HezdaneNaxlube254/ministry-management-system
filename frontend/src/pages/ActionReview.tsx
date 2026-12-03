import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';

interface Action {
  id: number;
  description: string;
  assignedRole: string;
  dueDate: string | null;
  status: string;
  reviewStatus: string;
  createdAt: string;
  reviewedAt: string | null;
  minutesId: number | null;
}

const ROLE_LABELS: Record<string, string> = {
  chair: 'Chair',
  mum: 'VC / Mom',
  dad: 'Dad',
  os: 'OS',
  secretary: 'Secretary',
  treasurer: 'Treasurer',
  'prayer-sec': 'Prayer Secretary',
};

export function ActionReview() {
  const [actions, setActions] = useState<Action[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'pending_review' | 'all'>('pending_review');

  const load = () => {
    setLoading(true);
    authJson<{ actions: Action[] }>('/api/actions/all')
      .then(d => setActions(d.actions || []))
      .catch(() => setActions([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const [reviewDialog, setReviewDialog] = useState<{ id: number; decision: 'approve' | 'send_back' } | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleReview = (id: number, decision: 'approve' | 'send_back') => {
    if (decision === 'approve') {
      // Approve needs no reason — just submit
      submitReview(id, 'approve', null);
    } else {
      // Send back needs reason — open dialog
      setReviewDialog({ id, decision });
      setReviewComment('');
    }
  };

  const submitReview = async (id: number, decision: 'approve' | 'send_back', comment: string | null) => {
    setSubmitting(true);
    const res = await authFetch(`/api/actions/${id}/review`, {
      method: 'PUT',
      body: JSON.stringify({ decision, comment }),
    });
    setSubmitting(false);
    if (res.ok) {
      setReviewDialog(null);
      setReviewComment('');
      load();
    } else {
      const err = await res.json();
      alert('Failed: ' + (err.error || 'Unknown'));
    }
  };

  const filtered = filter === 'pending_review'
    ? actions.filter(a => a.reviewStatus === 'pending_review')
    : actions;

  return (
    <div className="bg-white p-4 md:p-6 rounded-lg shadow">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Action Items Review</h2>
        <div className="flex gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as any)}
            className="border rounded p-1 text-sm"
          >
            <option value="pending_review">Pending Review</option>
            <option value="all">All Actions</option>
          </select>
          <button onClick={load} className="text-sm text-blue-600 hover:underline">Refresh</button>
        </div>
      </div>

      {loading ? (
        <p className="text-gray-500 text-center p-6">Loading...</p>
      ) : filtered.length === 0 ? (
        <p className="text-gray-500 text-center p-6">
          {filter === 'pending_review' ? 'No actions awaiting review.' : 'No actions yet.'}
        </p>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm border min-w-[700px]">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-2 text-left">Action</th>
                <th className="p-2 text-left">Assigned To</th>
                <th className="p-2 text-left">Due</th>
                <th className="p-2 text-left">Status</th>
                <th className="p-2 text-right">Review</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(a => (
                <tr key={a.id} className="border-t">
                  <td className="p-2">{a.description}</td>
                  <td className="p-2">{ROLE_LABELS[a.assignedRole] || a.assignedRole || '—'}</td>
                  <td className="p-2 text-xs">{a.dueDate ? new Date(a.dueDate).toLocaleDateString() : '—'}</td>
                  <td className="p-2">
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      a.reviewStatus === 'pending_review' ? 'bg-blue-100 text-blue-700' :
                      a.reviewStatus === 'done' ? 'bg-green-100 text-green-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {a.reviewStatus.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="p-2 text-right space-x-2 whitespace-nowrap">
                    {a.reviewStatus === 'pending_review' && (
                      <>
                        <button
                          onClick={() => handleReview(a.id, 'approve')}
                          className="bg-green-600 text-white text-xs px-2 py-1 rounded"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleReview(a.id, 'send_back')}
                          className="bg-red-600 text-white text-xs px-2 py-1 rounded"
                        >
                          Send Back
                        </button>
                      </>
                    )}
                    {a.reviewStatus === 'done' && (
                      <span className="text-xs text-green-600">✓</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {reviewDialog && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-2">Send Back — Reason Required</h3>
            <p className="text-sm text-gray-600 mb-4">
              Explain why this action is being sent back. The assignee will see this reason.
            </p>
            <textarea
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Type reason (min 5 characters)..."
              rows={4}
              className="w-full p-2 border rounded text-sm mb-4"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setReviewDialog(null); setReviewComment(''); }}
                className="flex-1 bg-gray-200 p-2 rounded"
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (reviewComment.trim().length < 5) {
                    alert('Reason must be at least 5 characters');
                    return;
                  }
                  submitReview(reviewDialog.id, 'send_back', reviewComment.trim());
                }}
                className="flex-1 bg-red-600 text-white p-2 rounded disabled:bg-gray-400"
                disabled={submitting || reviewComment.trim().length < 5}
              >
                {submitting ? 'Sending...' : 'Send Back'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
