import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { authJson } from '../lib/api';

interface Goal {
  id: number;
  title: string;
  measures: string | null;
  startDate: string | null;
  endDate: string | null;
  status: string;
  rejectionReason: string | null;
  approvedAt: string | null;
  createdAt: string;
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  approved: 'bg-green-100 text-green-800 border-green-300',
  rejected: 'bg-red-100 text-red-800 border-red-300',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending Chair Approval',
  approved: 'Approved',
  rejected: 'Rejected',
};

export function MyGoals() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authJson<{ goals: Goal[] }>('/api/goals/my')
      .then(d => setGoals(d.goals || []))
      .catch(() => setGoals([]))
      .finally(() => setLoading(false));
  }, []);

  const grouped = {
    approved: goals.filter(g => g.status === 'approved'),
    pending: goals.filter(g => g.status === 'pending'),
    rejected: goals.filter(g => g.status === 'rejected'),
  };

  if (loading) {
    return <div className="text-center p-8 text-gray-500">Loading goals...</div>;
  }

  if (goals.length === 0) {
    return (
      <div className="bg-white p-8 rounded-lg shadow text-center">
        <p className="text-gray-600 mb-4">You haven't set any goals for this term yet.</p>
        <Link to="/onboarding" className="bg-blue-600 text-white px-4 py-2 rounded inline-block">
          Set Your Goals
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">My Goals</h2>
        <p className="text-sm text-gray-500">{goals.length} total</p>
      </div>

      {grouped.approved.length > 0 && (
        <section>
          <h3 className="font-bold text-sm mb-2 text-green-700">✅ Approved ({grouped.approved.length})</h3>
          <div className="space-y-2">
            {grouped.approved.map(g => (
              <GoalCard key={g.id} goal={g} />
            ))}
          </div>
        </section>
      )}

      {grouped.pending.length > 0 && (
        <section>
          <h3 className="font-bold text-sm mb-2 text-yellow-700">⏳ Pending Approval ({grouped.pending.length})</h3>
          <div className="space-y-2">
            {grouped.pending.map(g => (
              <GoalCard key={g.id} goal={g} />
            ))}
          </div>
        </section>
      )}

      {grouped.rejected.length > 0 && (
        <section>
          <h3 className="font-bold text-sm mb-2 text-red-700">❌ Rejected ({grouped.rejected.length})</h3>
          <div className="space-y-2">
            {grouped.rejected.map(g => (
              <GoalCard key={g.id} goal={g} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function GoalCard({ goal }: { goal: Goal }) {
  return (
    <div className={`border-l-4 rounded p-4 bg-white shadow-sm ${STATUS_COLORS[goal.status] || 'border-gray-300'}`}>
      <div className="flex justify-between items-start mb-2">
        <h4 className="font-bold text-base">{goal.title}</h4>
        <span className={`text-xs px-2 py-0.5 rounded ${STATUS_COLORS[goal.status] || 'bg-gray-100'}`}>
          {STATUS_LABELS[goal.status] || goal.status}
        </span>
      </div>

      {goal.measures && (
        <div className="mb-2">
          <p className="text-xs font-semibold text-gray-500 mb-0.5">Measures:</p>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">{goal.measures}</p>
        </div>
      )}

      {(goal.startDate || goal.endDate) && (
        <p className="text-xs text-gray-500">
          Timeline: {goal.startDate ? new Date(goal.startDate).toLocaleDateString() : '—'}
          {' → '}
          {goal.endDate ? new Date(goal.endDate).toLocaleDateString() : '—'}
        </p>
      )}

      {goal.status === 'approved' && goal.approvedAt && (
        <p className="text-xs text-green-600 mt-2">Approved on {new Date(goal.approvedAt).toLocaleDateString()}</p>
      )}

      {goal.status === 'rejected' && goal.rejectionReason && (
        <div className="mt-2 p-2 bg-red-50 rounded">
          <p className="text-xs font-semibold text-red-700 mb-1">Reason for rejection:</p>
          <p className="text-sm text-red-800">{goal.rejectionReason}</p>
        </div>
      )}
    </div>
  );
}
