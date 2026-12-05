import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authFetch } from '../lib/api';

interface GoalDraft {
  title: string;
  measures: string;
  startDate: string;
  endDate: string;
}

export function Onboarding() {
  const navigate = useNavigate();
  const [goals, setGoals] = useState<GoalDraft[]>([
    { title: '', measures: '', startDate: '', endDate: '' },
    { title: '', measures: '', startDate: '', endDate: '' },
    { title: '', measures: '', startDate: '', endDate: '' },
  ]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateGoal = (idx: number, field: keyof GoalDraft, value: string) => {
    const updated = [...goals];
    updated[idx] = { ...updated[idx], [field]: value };
    setGoals(updated);
  };

  const addGoal = () => {
    setGoals([...goals, { title: '', measures: '', startDate: '', endDate: '' }]);
  };

  const removeGoal = (idx: number) => {
    if (goals.length <= 3) return;
    setGoals(goals.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validGoals = goals.filter(g => g.title.trim().length > 0);
    if (validGoals.length < 3) {
      setError('You must set at least 3 goals with titles.');
      return;
    }

    setSubmitting(true);

    try {
      await authFetch('/api/goals', {
        method: 'POST',
        body: JSON.stringify({ goals: validGoals }),
      });
      navigate('/admin');
    } catch (err: any) {
      setError(err.message || 'Failed to submit goals');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 py-10 px-4">
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-2 text-center">Set Your Department Goals</h1>
        <p className="text-gray-600 mb-6 text-center text-sm">
          Define at least 3 goals for this term. Each goal needs a title, measures, and a timeline. The Chair will review and approve them.
        </p>

        {error && <div className="bg-red-50 text-red-700 p-3 rounded mb-4 text-sm">{error}</div>}

        <div className="space-y-4 mb-6">
          {goals.map((goal, idx) => (
            <div key={idx} className="border rounded-lg p-4 bg-gray-50">
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-bold text-sm text-gray-700">Goal {idx + 1}</h3>
                {goals.length > 3 && (
                  <button
                    type="button"
                    onClick={() => removeGoal(idx)}
                    className="text-red-500 text-xs hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Goal Title *</label>
                  <input
                    type="text"
                    value={goal.title}
                    onChange={(e) => updateGoal(idx, 'title', e.target.value)}
                    placeholder="e.g. Increase prayer meeting attendance"
                    className="w-full p-2 border rounded text-sm"
                    required={idx < 3}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Measures to Undertake</label>
                  <textarea
                    value={goal.measures}
                    onChange={(e) => updateGoal(idx, 'measures', e.target.value)}
                    placeholder="e.g. Weekly prayer reminders, personal invitations, follow-up visits"
                    rows={2}
                    className="w-full p-2 border rounded text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Start Date</label>
                    <input
                      type="date"
                      value={goal.startDate}
                      onChange={(e) => updateGoal(idx, 'startDate', e.target.value)}
                      className="w-full p-2 border rounded text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">End Date</label>
                    <input
                      type="date"
                      value={goal.endDate}
                      onChange={(e) => updateGoal(idx, 'endDate', e.target.value)}
                      className="w-full p-2 border rounded text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={addGoal}
          className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 p-2 rounded mb-4 text-sm font-medium"
        >
          + Add Another Goal
        </button>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-blue-600 text-white p-3 rounded font-bold hover:bg-blue-700 disabled:bg-gray-400"
        >
          {submitting ? 'Submitting...' : 'Submit Goals for Chair Approval'}
        </button>

        <p className="text-xs text-gray-500 text-center mt-3">
          You will have access to the system once your Chair reviews your goals.
        </p>
      </form>
    </div>
  );
}
