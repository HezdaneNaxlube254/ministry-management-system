import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';

interface Challenge {
  id: number;
  schoolId: number | null;
  schoolName: string | null;
  date: string;
  description: string;
  category: string;
  severity: string;
  actionTaken: string | null;
  status: string;
  resolvedAt: string | null;
  createdAt: string;
}

const SEVERITY_COLORS: Record<string, string> = {
  low: 'bg-gray-100 text-gray-700',
  medium: 'bg-yellow-100 text-yellow-800',
  high: 'bg-orange-100 text-orange-800',
  critical: 'bg-red-100 text-red-800',
};

const STATUS_COLORS: Record<string, string> = {
  open: 'bg-red-100 text-red-700',
  in_progress: 'bg-blue-100 text-blue-700',
  resolved: 'bg-green-100 text-green-700',
};

export function OSChallenges() {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [schools, setSchools] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [attendanceChallenge, setAttendanceChallenge] = useState<Challenge | null>(null);
  const [attendanceList, setAttendanceList] = useState<any[]>([]);
  const [allPeople, setAllPeople] = useState<any[]>([]);
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [editing, setEditing] = useState<Challenge | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([
      authJson<{ challenges: Challenge[] }>('/api/os-challenges').catch(() => ({ challenges: [] })),
      authJson<{ schools: any[] }>('/api/reports/schools').catch(() => ({ schools: [] })),
    ]).then(([c, s]) => {
      setChallenges(c.challenges || []);
      setSchools(s.schools || []);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);

    const payload = {
      schoolId: data.get('schoolId') ? Number(data.get('schoolId')) : null,
      date: data.get('date'),
      description: data.get('description'),
      category: data.get('category'),
      severity: data.get('severity'),
      actionTaken: data.get('actionTaken') || null,
      status: data.get('status'),
    };

    const url = editing ? `/api/os-challenges/${editing.id}` : '/api/os-challenges';
    const method = editing ? 'PUT' : 'POST';

    const res = await authFetch(url, {
      method,
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      form.reset();
      setShowForm(false);
      setEditing(null);
      load();
    } else {
      const err = await res.json();
      alert('Failed: ' + (err.error || 'Unknown'));
    }
  };

  const handleEdit = (c: Challenge) => {
    setEditing(c);
    setShowForm(true);
  };

  const handleMarkResolved = async (id: number) => {
    const res = await authFetch(`/api/os-challenges/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'resolved' }),
    });
    if (res.ok) load();
  };

  const openAttendance = async (c: Challenge) => {
    setAttendanceChallenge(c);
    try {
      const [att, ppl] = await Promise.all([
        authJson<{ attendance: any[] }>(`/api/os-challenges/${c.id}/attendance`).catch(() => ({ attendance: [] })),
        authJson<{ results: any[] }>("/api/people/search?q=").catch(() => ({ results: [] })),
      ]);
      setAttendanceList(att.attendance || []);
      setAllPeople(ppl.results || []);
      setCheckedIds(new Set((att.attendance || []).map((a: any) => a.personId)));
      setSearchQuery("");
    } catch {}
  };

  const togglePerson = (id: number) => {
    const next = new Set(checkedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCheckedIds(next);
  };

  const saveAttendance = async () => {
    if (!attendanceChallenge) return;
    setSavingAttendance(true);
    try {
      await authFetch(`/api/os-challenges/${attendanceChallenge.id}/attendance`, {
        method: "PUT",
        body: JSON.stringify({ attendeeIds: Array.from(checkedIds) }),
      });
      setAttendanceChallenge(null);
      load();
    } finally {
      setSavingAttendance(false);
    }
  };

  return (
    <div className="max-w-5xl">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold">OS Challenges</h2>
        <button
          onClick={() => { setEditing(null); setShowForm(true); }}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium"
        >
          + New Challenge
        </button>
      </div>

      {loading ? (
        <p className="text-gray-500 text-center p-6">Loading...</p>
      ) : challenges.length === 0 ? (
        <div className="bg-white p-8 rounded-lg shadow text-center text-gray-500">
          No challenges recorded yet.
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-auto">
            <table className="w-full text-sm min-w-[800px]">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="p-3 text-left">Date</th>
                  <th className="p-3 text-left">School</th>
                  <th className="p-3 text-left">Description</th>
                  <th className="p-3 text-left">Category</th>
                  <th className="p-3 text-left">Severity</th>
                  <th className="p-3 text-left">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {challenges.map(c => (
                  <tr key={c.id} className="border-b hover:bg-gray-50">
                    <td className="p-3 whitespace-nowrap">{new Date(c.date).toLocaleDateString()}</td>
                    <td className="p-3">{c.schoolName || '—'}</td>
                    <td className="p-3 max-w-xs">{c.description}</td>
                    <td className="p-3 capitalize">{c.category}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-xs ${SEVERITY_COLORS[c.severity] || ''}`}>
                        {c.severity}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-xs ${STATUS_COLORS[c.status] || ''}`}>
                        {c.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-3 text-right space-x-2 whitespace-nowrap">
                      <button onClick={() => openAttendance(c)} className="text-xs bg-gray-700 text-white px-2 py-1 rounded">Attendance</button>
                      <button onClick={() => handleEdit(c)} className="text-xs bg-blue-600 text-white px-2 py-1 rounded">Edit</button>
                      {c.status !== 'resolved' && (
                        <button onClick={() => handleMarkResolved(c.id)} className="text-xs bg-green-600 text-white px-2 py-1 rounded">
                          Resolve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">{editing ? 'Edit Challenge' : 'New Challenge'}</h3>
              <button onClick={() => { setShowForm(false); setEditing(null); }} className="text-gray-500 text-2xl">×</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Date</label>
                  <input name="date" type="date" required defaultValue={editing?.date?.split('T')[0] || new Date().toISOString().split('T')[0]} className="w-full p-2 border rounded text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">School</label>
                  <select name="schoolId" defaultValue={editing?.schoolId || ''} className="w-full p-2 border rounded text-sm">
                    <option value="">All schools / general</option>
                    {schools.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea name="description" required defaultValue={editing?.description || ''} rows={3} placeholder="Describe the challenge..." className="w-full p-2 border rounded text-sm" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <select name="category" defaultValue={editing?.category || 'attendance'} className="w-full p-2 border rounded text-sm">
                    <option value="attendance">Attendance</option>
                    <option value="transport">Transport</option>
                    <option value="discipline">Discipline</option>
                    <option value="resources">Resources</option>
                    <option value="facilitator">Facilitator</option>
                    <option value="venue">Venue</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Severity</label>
                  <select name="severity" defaultValue={editing?.severity || 'medium'} className="w-full p-2 border rounded text-sm">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Status</label>
                  <select name="status" defaultValue={editing?.status || 'open'} className="w-full p-2 border rounded text-sm">
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Action Taken (optional)</label>
                <textarea name="actionTaken" defaultValue={editing?.actionTaken || ''} rows={2} placeholder="What action has been taken or will be taken..." className="w-full p-2 border rounded text-sm" />
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => { setShowForm(false); setEditing(null); }} className="flex-1 bg-gray-200 p-2 rounded">
                  Cancel
                </button>
                <button type="submit" className="flex-1 bg-blue-600 text-white p-2 rounded font-bold">
                  {editing ? 'Update' : 'Create'} Challenge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {attendanceChallenge && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b">
              <h3 className="font-bold">{attendanceChallenge.description}</h3>
              <p className="text-xs text-gray-500">{new Date(attendanceChallenge.date).toLocaleDateString()}</p>
            </div>
            <div className="p-3 border-b">
              <input type="text" placeholder="Search members..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full p-2 border rounded text-sm" />
              <p className="text-xs text-gray-500 mt-1">{checkedIds.size} members selected</p>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {allPeople.filter((p: any) => p.fullName.toLowerCase().includes(searchQuery.toLowerCase())).map((p: any) => (
                <label key={p.id} className="flex items-center p-2 hover:bg-gray-50 cursor-pointer border-b">
                  <input type="checkbox" checked={checkedIds.has(p.id)} onChange={() => togglePerson(p.id)} className="mr-3 w-4 h-4" />
                  <span className="flex-1 text-sm">{p.fullName}</span>
                  {p.phone && <span className="text-xs text-gray-400">{p.phone}</span>}
                </label>
              ))}
            </div>
            <div className="p-4 border-t flex gap-2">
              <button onClick={() => setAttendanceChallenge(null)} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
              <button onClick={saveAttendance} disabled={savingAttendance} className="flex-1 bg-blue-600 text-white p-2 rounded disabled:bg-gray-400">
                {savingAttendance ? "Saving..." : `Save Attendance (${checkedIds.size})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
