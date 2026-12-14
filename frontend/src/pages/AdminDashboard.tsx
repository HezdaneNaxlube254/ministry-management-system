import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { authJson, authFetch } from '../lib/api';
import { MyActions } from './MyActions';
import { Logo } from '../components/Logo';

interface Summary {
  people: { total: number; recent: number };
  reports: { total: number; recent: number };
  minutes: { draft: number; approved: number };
  events: { total: number };
  treasury: { income: number; expense: number; balance: number };
  osChallenges: { open: number };
  actions: { myPending: number };
  goals: { pending: number; approved: number };
  messages: { unread: number };
}

export function AdminDashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const role = localStorage.getItem('userRole') || '';
  const navigate = useNavigate();


  const [showPassModal, setShowPassModal] = useState(false);
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passError, setPassError] = useState('');

  const handleChangeMyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError('');
    const res = await authFetch('/api/auth/change-my-password', {
      method: 'PUT',
      body: JSON.stringify({ oldPassword: oldPass, newPassword: newPass })
    });
    if (res.ok) {
      alert('Password updated successfully!');
      setShowPassModal(false);
      setOldPass(''); setNewPass('');
    } else {
      const err = await res.json();
      setPassError(err.error || 'Failed to change password');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    navigate('/login');
  };

  useEffect(() => {
    authJson<Summary>('/api/dashboard/summary')
      .then(setSummary)
      .catch(() => setSummary(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-center p-8 text-gray-500">Loading dashboard...</div>;
  }

  const s = summary || {
    people: { total: 0, recent: 0 },
    reports: { total: 0, recent: 0 },
    minutes: { draft: 0, approved: 0 },
    events: { total: 0 },
    treasury: { income: 0, expense: 0, balance: 0 },
    osChallenges: { open: 0 },
    actions: { myPending: 0 },
    goals: { pending: 0, approved: 0 },
    messages: { unread: 0 },
  };

  return (
    <div className="space-y-6 relative">
      <Logo asWatermark />
      {role !== 'chair' && role !== 'facilitator' && s.goals.pending === 0 && s.goals.approved === 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded">
          <p className="text-yellow-800 font-medium mb-2">⚠️ You haven't set your goals yet</p>
          <p className="text-sm text-yellow-700 mb-3">The Chair needs your department goals to review and approve. Click below to set them now.</p>
          <Link to="/onboarding" className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded text-sm font-medium inline-block">Set Goals Now</Link>
        </div>
      )}
      <div className="flex justify-between items-start gap-3">
        <div>
          <h1 className="text-2xl font-bold mb-1">Welcome back</h1>
          <p className="text-sm text-gray-500">Your ministry at a glance</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowPassModal(true)} className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-3 py-2 rounded-lg text-sm font-medium flex-shrink-0">
            Change Password
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-lg text-sm font-medium flex-shrink-0"
          >
            <LogOut size={16} />
            Log Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {/* Messages — highest priority with unread badge */}
        <Tile to="/admin/messages" color="blue" label="Messages" value={s.messages.unread > 0 ? `${s.messages.unread} unread` : 'No new'} badge={s.messages.unread > 0} />

        {/* Actions */}
        {(role !== 'facilitator') && (
          <Tile to="/admin/action-review" color="purple" label="Actions" value={role === 'chair' ? 'Review queue' : `${s.actions.myPending} pending`} badge={s.actions.myPending > 0} />
        )}

        {/* Goals */}
        {(role !== 'facilitator') && (
          <Tile to="/admin/my-goals" color="green" label="My Goals" value={`${s.goals.approved} approved · ${s.goals.pending} pending`} />
        )}

        {/* People */}
        {(role !== 'facilitator') && (
          <Tile to="/admin/people" color="pink" label="People" value={`${s.people.total} members · ${s.people.recent} new`} />
        )}

        {/* Reports */}
        {(role !== 'treasurer' && role !== 'facilitator') && (
          <Tile to="/admin/reports" color="cyan" label="Ministration Reports" value={`${s.reports.total} total · ${s.reports.recent} this week`} />
        )}

        {/* Minutes */}
        {(role !== 'facilitator') && (
          <Tile to="/admin/minutes" color="amber" label="Minutes" value={`${s.minutes.approved} approved · ${s.minutes.draft} draft`} />
        )}

        {/* Events */}
        {(role === 'chair' || role === 'dad' || role === 'mum' || role === 'prayer-sec' || role === 'secretary') && (
          <Tile to="/admin/events" color="emerald" label="Events" value={`${s.events.total} total`} />
        )}

        {/* Treasury */}
        {['chair', 'mum', 'vc', 'dad', 'secretary', 'treasurer', 'os', 'prayer-sec'].includes(role) && (
          <Tile to="/admin/treasury" color="yellow" label="Treasury" value={`KES ${s.treasury.balance.toLocaleString()}`} subvalue={`In: ${s.treasury.income.toLocaleString()} · Out: ${s.treasury.expense.toLocaleString()}`} />
        )}

        {/* OS Challenges */}
        {(role === 'os' || role === 'chair') && (
          <Tile to="/admin/os-challenges" color="orange" label="OS Challenges" value={`${s.osChallenges.open} open`} badge={s.osChallenges.open > 0} />
        )}

        {/* Admin Panel */}
        {(role === 'chair') && (
          <Tile to="/admin/admin-panel" color="gray" label="Admin Panel" value="Accounts, schools, goals" />
        )}
      </div>

      <MyActions />

      {showPassModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold mb-4">Change My Password</h3>
            {passError && <p className="text-red-500 text-sm mb-2">{passError}</p>}
            <form onSubmit={handleChangeMyPassword} className="space-y-3">
              <input type="password" placeholder="Current Password" required value={oldPass} onChange={e => setOldPass(e.target.value)} className="w-full p-2 border rounded text-sm" />
              <input type="password" placeholder="New Password (min 6 chars)" required value={newPass} onChange={e => setNewPass(e.target.value)} className="w-full p-2 border rounded text-sm" />
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowPassModal(false)} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
                <button type="submit" className="flex-1 bg-blue-600 text-white p-2 rounded">Update</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Tile({ to, color, label, value, subvalue, badge }: {
  to: string;
  color: string;
  label: string;
  value: string;
  subvalue?: string;
  badge?: boolean;
}) {
  const colorClasses: Record<string, string> = {
    blue: 'border-blue-500 hover:border-blue-600',
    purple: 'border-purple-500 hover:border-purple-600',
    green: 'border-green-500 hover:border-green-600',
    pink: 'border-pink-500 hover:border-pink-600',
    cyan: 'border-cyan-500 hover:border-cyan-600',
    amber: 'border-amber-500 hover:border-amber-600',
    emerald: 'border-emerald-500 hover:border-emerald-600',
    yellow: 'border-yellow-500 hover:border-yellow-600',
    orange: 'border-orange-500 hover:border-orange-600',
    gray: 'border-gray-500 hover:border-gray-600',
  };

  return (
    <Link
      to={to}
      className={`bg-white rounded-lg shadow hover:shadow-md transition p-4 border-l-4 ${colorClasses[color] || 'border-gray-500'} relative`}
    >
      {badge && (
        <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full" />
      )}
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-base font-bold text-gray-800 leading-tight">{value}</p>
      {subvalue && <p className="text-xs text-gray-400 mt-1">{subvalue}</p>}
    </Link>
  );
}
