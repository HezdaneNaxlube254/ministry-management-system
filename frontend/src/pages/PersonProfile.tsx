import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { authJson } from '../lib/api';
import { Logo } from '../components/Logo';

interface Person {
  id: number;
  fullName: string;
  phone: string | null;
  status: string;
  joinedAt: string;
}

interface ProfileData {
  person: Person;
  stats: {
    ministrationsCount: number;
    eventsAttendedCount: number;
    minutesAttendedCount: number;
    actionsAssignedCount: number;
    actionsCompletedCount: number;
    lastSeen: string | null;
    daysSinceLastSeen: number;
    engagement: string;
  };
  ministrations: any[];
  eventsAttended: any[];
  minutesAttended: any[];
  actions: any[];
}

const ENGAGEMENT_COLORS: Record<string, string> = {
  highly_active: 'bg-green-100 text-green-800 border-green-300',
  steady: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  drifting: 'bg-orange-100 text-orange-800 border-orange-300',
  inactive: 'bg-red-100 text-red-800 border-red-300',
};

const ENGAGEMENT_LABELS: Record<string, string> = {
  highly_active: '● Highly Active',
  steady: '● Steady',
  drifting: '● Drifting',
  inactive: '● Inactive',
};

export function PersonProfile() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    authJson<ProfileData>(`/api/people/${id}/activity`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="text-center p-8 text-gray-500">Loading profile...</div>;
  }

  if (!data) {
    return (
      <div className="bg-white p-8 rounded-lg shadow text-center">
        <p className="text-gray-500 mb-4">Person not found.</p>
        <Link to="/admin/people" className="text-blue-600 hover:underline">← Back to People</Link>
      </div>
    );
  }

  const { person, stats, ministrations, eventsAttended, minutesAttended, actions } = data;

  const whatsappLink = person.phone
    ? `https://wa.me/${person.phone.replace(/[^0-9]/g, '')}`
    : null;

  return (
    <div className="max-w-4xl">
      <Link to="/admin/people" className="text-sm text-blue-600 hover:underline mb-3 inline-block">← Back to People</Link>

      {/* Header */}
      <div className="bg-white p-6 rounded-lg shadow mb-6">
        <div className="flex justify-between items-start gap-4 flex-wrap">
          <div>
          <div className="hidden print:block mb-2"><Logo size="md" /></div>
            <h1 className="text-2xl font-bold">{person.fullName}</h1>
            <p className="text-sm text-gray-500 mt-1">
              {person.phone || 'No phone'} · Joined {new Date(person.joinedAt).toLocaleDateString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-3 py-1 rounded text-sm font-medium border ${ENGAGEMENT_COLORS[stats.engagement] || 'bg-gray-100'}`}>
              {ENGAGEMENT_LABELS[stats.engagement] || stats.engagement}
            </span>
            {whatsappLink && (
              <a
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded text-sm font-medium inline-flex items-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                  <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.102-.069-.285-.09-.649-.207-1.109-.402-1.954-.844-3.223-2.801-3.319-2.93-.096-.13-.789-1.048-.789-2.003 0-.955.5-1.424.677-1.622.177-.198.387-.246.517-.246.13 0 .26.002.371.007.117.005.273-.044.427.328.159.385.544 1.332.592 1.429.048.097.08.21.015.339-.066.13-.099.21-.198.328-.099.118-.208.265-.297.354-.099.099-.203.207-.087.405.117.198.517.86 1.111 1.393.763.682 1.408.893 1.605.992.198.099.315.083.43-.05.117-.132.5-.578.633-.775.133-.197.267-.165.45-.099.183.066 1.16.548 1.36.648.198.099.33.148.377.23.048.082.048.478-.096.883z"/>
                </svg>
                WhatsApp
              </a>
            )}
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
          <StatCard label="Ministrations" value={stats.ministrationsCount} />
          <StatCard label="Events Attended" value={stats.eventsAttendedCount} />
          <StatCard label="Meetings Attended" value={stats.minutesAttendedCount} />
          <StatCard label="Actions Done" value={`${stats.actionsCompletedCount}/${stats.actionsAssignedCount}`} />
        </div>

        <p className="text-xs text-gray-500 mt-4">
          Last seen: {stats.lastSeen ? `${new Date(stats.lastSeen).toLocaleDateString()} (${stats.daysSinceLastSeen} days ago)` : 'Never'}
        </p>
      </div>

      {/* Monthly Activity Chart */}
      <div className="bg-white rounded-lg shadow mb-4 p-4">
        <h3 className="font-bold text-sm mb-3">Activity Last 6 Months</h3>
        {(() => {
          const allActivity = [
            ...ministrations.map((m: any) => ({ date: m.date, type: 'ministration' })),
            ...eventsAttended.map((e: any) => ({ date: e.date, type: 'event' })),
            ...minutesAttended.map((m: any) => ({ date: m.date, type: 'meeting' })),
          ];
          const months = [];
          for (let i = 5; i >= 0; i--) {
            const d = new Date();
            d.setMonth(d.getMonth() - i);
            const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const monthLabel = d.toLocaleDateString('en', { month: 'short' });
            const count = allActivity.filter(a => a.date && a.date.startsWith(monthKey)).length;
            months.push({ label: monthLabel, count, monthKey });
          }
          const maxCount = Math.max(...months.map(m => m.count), 1);
          return (
            <div className="flex items-end gap-2 h-32">
              {months.map((m: any) => (
                <div key={m.monthKey} className="flex-1 flex flex-col items-center justify-end">
                  <span className="text-xs text-gray-600 mb-1">{m.count}</span>
                  <div className="w-full bg-blue-500 rounded-t" style={{ height: `${(m.count / maxCount) * 80}px`, minHeight: m.count > 0 ? '8px' : '2px', opacity: m.count > 0 ? 1 : 0.2 }} />
                  <span className="text-xs text-gray-500 mt-1">{m.label}</span>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Activity sections */}
      <ActivitySection title="Ministration Reports" count={ministrations.length}>
        {ministrations.map((m: any) => (
          <li key={m.id} className="py-2 border-b last:border-0">
            <div className="flex justify-between items-start gap-2">
              <div>
                <p className="font-medium text-sm">{m.topic || 'Untitled'}</p>
                <p className="text-xs text-gray-500">
                  {new Date(m.date).toLocaleDateString()} · {m.studentsPresent} students · Role: {m.role}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ActivitySection>

      <ActivitySection title="Events Attended" count={eventsAttended.length}>
        {eventsAttended.map((e: any) => (
          <li key={e.id} className="py-2 border-b last:border-0">
            <div>
              <p className="font-medium text-sm">{e.title}</p>
              <p className="text-xs text-gray-500">
                {new Date(e.date).toLocaleDateString()} · <span className="capitalize">{e.type}</span> · {e.venue || 'No venue'}
              </p>
            </div>
          </li>
        ))}
      </ActivitySection>

      <ActivitySection title="Meetings Attended" count={minutesAttended.length}>
        {minutesAttended.map((m: any) => (
          <li key={m.id} className="py-2 border-b last:border-0">
            <p className="font-medium text-sm font-mono">{m.reference}</p>
            <p className="text-xs text-gray-500">
              {new Date(m.date).toLocaleDateString()} · <span className="capitalize">{m.meetingType}</span>
            </p>
          </li>
        ))}
      </ActivitySection>

      <ActivitySection title="Actions Assigned" count={actions.length}>
        {actions.map((a: any) => (
          <li key={a.id} className="py-2 border-b last:border-0">
            <p className="font-medium text-sm">{a.description}</p>
            <p className="text-xs text-gray-500">
              Status: <span className={`px-1.5 py-0.5 rounded text-xs ${
                a.status === 'done' ? 'bg-green-100 text-green-700' :
                a.status === 'pending_review' ? 'bg-blue-100 text-blue-700' :
                'bg-yellow-100 text-yellow-700'
              }`}>{a.status}</span>
              {a.dueDate && ` · Due ${new Date(a.dueDate).toLocaleDateString()}`}
            </p>
          </li>
        ))}
      </ActivitySection>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-gray-50 p-3 rounded text-center">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );
}

function ActivitySection({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-lg shadow mb-4">
      <div className="p-3 border-b bg-gray-50 rounded-t-lg flex justify-between">
        <h3 className="font-bold text-sm">{title}</h3>
        <span className="text-xs text-gray-500">{count}</span>
      </div>
      {count === 0 ? (
        <p className="p-4 text-sm text-gray-500 text-center">No records.</p>
      ) : (
        <ul className="px-4">{children}</ul>
      )}
    </div>
  );
}
