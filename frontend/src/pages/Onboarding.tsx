import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authFetch, authJson } from '../lib/api';

const ROLE_METRICS: Record<string, { metricName: string; label: string; description: string; defaultTarget: number }[]> = {
  secretary: [
    { metricName: 'reports_submitted_pct', label: 'Ministration reports submitted (%)', description: 'Percentage of expected reports actually submitted each month', defaultTarget: 90 },
    { metricName: 'action_items_on_time_pct', label: 'Action items completed on time (%)', description: 'Percentage of action items finished by their due date', defaultTarget: 80 },
    { metricName: 'meetings_held', label: 'Meetings held per month', description: 'Number of exec/general meetings held', defaultTarget: 4 },
  ],
  treasurer: [
    { metricName: 'monthly_budget', label: 'Monthly expense budget (KES)', description: 'Total planned expenses you will track against', defaultTarget: 50000 },
    { metricName: 'statements_on_time_pct', label: 'Monthly statements prepared on time (%)', description: 'Percentage of months with statements issued by the 5th', defaultTarget: 100 },
    { metricName: 'reconciliation_done', label: 'Reconciliations per month', description: 'Number of bank/M-Pesa reconciliations completed', defaultTarget: 1 },
  ],
  dad: [
    { metricName: 'bondings_per_month', label: 'Family bondings per month', description: 'Number of bonding events (meals, outings) organized', defaultTarget: 2 },
    { metricName: 'family_attendance_pct', label: 'Family attendance rate (%)', description: 'Percentage of active families present at each bonding', defaultTarget: 75 },
    { metricName: 'active_families', label: 'Active families tracked', description: 'Number of families currently being engaged', defaultTarget: 8 },
  ],
  mum: [
    { metricName: 'bondings_per_month', label: 'Family bondings per month', description: 'Number of bonding events (meals, outings) organized', defaultTarget: 2 },
    { metricName: 'family_attendance_pct', label: 'Family attendance rate (%)', description: 'Percentage of active families present at each bonding', defaultTarget: 75 },
    { metricName: 'active_families', label: 'Active families tracked', description: 'Number of families currently being engaged', defaultTarget: 8 },
  ],
  'prayer-sec': [
    { metricName: 'prayer_events_per_month', label: 'Prayer events per month', description: 'Number of prayer meetings/dockets held', defaultTarget: 4 },
    { metricName: 'avg_prayer_attendance', label: 'Average attendance per prayer event', description: 'Average number of members at each prayer event', defaultTarget: 25 },
    { metricName: 'unique_members_reached', label: 'Unique members reached per month', description: 'Distinct members who attended at least one prayer event', defaultTarget: 40 },
  ],
  os: [
    { metricName: 'challenges_logged', label: 'Challenges logged per month', description: 'Number of school challenges you record', defaultTarget: 10 },
    { metricName: 'avg_resolution_days', label: 'Average days to resolve (target: lower is better)', description: 'Target upper limit for resolving a challenge', defaultTarget: 5 },
    { metricName: 'pct_resolved', label: 'Percentage of challenges resolved (%)', description: 'Percentage of logged challenges marked resolved', defaultTarget: 85 },
  ],
  chair: [
    { metricName: 'overall_attendance_pct', label: 'Ministry-wide attendance rate (%)', description: 'Average attendance across all events', defaultTarget: 70 },
    { metricName: 'total_unique_members', label: 'Total unique members reached per month', description: 'Distinct members who attended any event', defaultTarget: 60 },
    { metricName: 'retention_rate', label: 'Member retention rate (%)', description: 'Percentage of members retained month-over-month', defaultTarget: 80 },
  ],
  vc: [
    { metricName: 'bondings_per_month', label: 'Ministry-wide bondings per month', description: 'Number of family/ministry bonding events', defaultTarget: 3 },
    { metricName: 'family_attendance_pct', label: 'Ministry-wide family attendance (%)', description: 'Average attendance across all families', defaultTarget: 75 },
    { metricName: 'meetings_chaired', label: 'Meetings chaired per month', description: 'Number of meetings you chaired', defaultTarget: 2 },
  ],
  patron: [
    { metricName: 'meetings_attended', label: 'Meetings attended per month', description: 'Number of exec meetings you attended', defaultTarget: 2 },
    { metricName: 'members_mentored', label: 'Members mentored per month', description: 'Number of members you mentored/discipled', defaultTarget: 3 },
    { metricName: 'issues_resolved', label: 'Issues resolved per quarter', description: 'Number of escalated issues you helped resolve', defaultTarget: 5 },
  ],
};

export function Onboarding() {
  const navigate = useNavigate();
  const role = localStorage.getItem('userRole') || '';
  const metrics = ROLE_METRICS[role] || ROLE_METRICS.secretary;

  const [targets, setTargets] = useState(
    metrics.map(m => ({ metricName: m.metricName, value: m.defaultTarget }))
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateTarget = (idx: number, value: number) => {
    const updated = [...targets];
    updated[idx] = { ...updated[idx], value };
    setTargets(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await authFetch('/api/targets', {
        method: 'POST',
        body: JSON.stringify({
          targets: targets.map(t => ({
            metricName: t.metricName,
            targetValue: t.value,
          })),
        }),
      });
      navigate('/admin');
    } catch (err: any) {
      setError(err.message || 'Failed to submit targets');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center py-10">
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-lg mx-4">
        <h1 className="text-2xl font-bold mb-2 text-center">Set Your Department Targets</h1>
        <p className="text-gray-600 mb-6 text-center text-sm">
          You must set these targets for the current term. The Chair will review and approve them.
        </p>

        {error && <p className="text-red-500 mb-4 text-sm bg-red-50 p-3 rounded">{error}</p>}

        <div className="space-y-5 mb-6">
          {metrics.map((m, i) => (
            <div key={m.metricName}>
              <label className="block text-sm font-semibold text-gray-800 mb-1">{m.label}</label>
              <p className="text-xs text-gray-500 mb-2">{m.description}</p>
              <input
                type="number"
                value={targets[i].value}
                onChange={(e) => updateTarget(i, Number(e.target.value))}
                className="w-full p-2 border rounded-md"
                required
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-blue-600 text-white p-3 rounded-md hover:bg-blue-700 disabled:bg-gray-400"
        >
          {submitting ? 'Submitting...' : 'Submit Targets'}
        </button>
      </form>
    </div>
  );
}
