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
  topicTackled: string | null;
  eventNature: string | null;
  mentorshipTopics: string | null;
  questionsTackled: string | null;
  hardQuestions: string | null;
  ministerChallenges: string | null;
  recommendations: string | null;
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

const CATEGORIES = ['attendance', 'transport', 'discipline', 'resources', 'facilitator', 'venue', 'other'];
const NATURES = ['mentorship', 'preaching', 'discipleship'];

export function OSChallenges() {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [schools, setSchools] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Challenge | null>(null);
  const [selectedNatures, setSelectedNatures] = useState<string[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);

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
      topicTackled: data.get('topicTackled') || null,
      eventNature: selectedNatures.join(',') || null,
      mentorshipTopics: data.get('mentorshipTopics') || null,
      questionsTackled: data.get('questionsTackled') || null,
      hardQuestions: data.get('hardQuestions') || null,
      ministerChallenges: data.get('ministerChallenges') || null,
      recommendations: data.get('recommendations') || null,
    };

    const url = editing ? `/api/os-challenges/${editing.id}` : '/api/os-challenges';
    const method = editing ? 'PUT' : 'POST';

    const res = await authFetch(url, {
      method,
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      form.reset();
      setSelectedNatures([]);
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
    setSelectedNatures(c.eventNature ? c.eventNature.split(',').filter(Boolean) : []);
    setShowForm(true);
  };

  const handleMarkResolved = async (id: number) => {
    const res = await authFetch(`/api/os-challenges/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'resolved' }),
    });
    if (res.ok) load();
  };

  const toggleNature = (nature: string) => {
    setSelectedNatures(prev =>
      prev.includes(nature) ? prev.filter(n => n !== nature) : [...prev, nature]
    );
  };

  return (
    <div className="max-w-5xl">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold">Weekend Challenges</h2>
        <button
          onClick={() => { setEditing(null); setSelectedNatures([]); setShowForm(true); }}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium"
        >
          + New Challenge
        </button>
      </div>

      {loading ? (
        <p className="text-gray-500 text-center p-6">Loading...</p>
      ) : challenges.length === 0 ? (
        <div className="bg-white p-8 rounded-lg shadow text-center text-gray-500">
          No challenges recorded yet. Click "+ New Challenge" to add the first one.
        </div>
      ) : (
        <div className="space-y-3">
          {challenges.map(c => (
            <div key={c.id} className="bg-white rounded-lg shadow overflow-hidden">
              <div
                onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
                className="p-4 cursor-pointer hover:bg-gray-50 flex justify-between items-start gap-2"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <p className="font-bold text-sm">{c.topicTackled || c.description}</p>
                    <span className={`px-2 py-0.5 rounded text-xs ${SEVERITY_COLORS[c.severity] || ''}`}>
                      {c.severity}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-xs ${STATUS_COLORS[c.status] || ''}`}>
                      {c.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">
                    {new Date(c.date).toLocaleDateString()} · {c.schoolName || 'General'} · <span className="capitalize">{c.category}</span>
                  </p>
                </div>
                <span className="text-gray-400 text-sm">{expandedId === c.id ? '▲' : '▼'}</span>
              </div>

              {expandedId === c.id && (
                <div className="border-t px-4 py-3 space-y-3 text-sm bg-gray-50">
                  <div><strong>Description:</strong> {c.description}</div>

                  {c.eventNature && (
                    <div>
                      <strong>Nature of Event:</strong>{' '}
                      {c.eventNature.split(',').map(n => (
                        <span key={n} className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded mr-1 capitalize">{n}</span>
                      ))}
                    </div>
                  )}

                  {c.mentorshipTopics && (
                    <div>
                      <strong>Mentorship Topics:</strong>
                      <ul className="ml-4 mt-1 list-disc text-xs">
                        {c.mentorshipTopics.split('\n').filter(Boolean).map((t, i) => <li key={i}>{t}</li>)}
                      </ul>
                    </div>
                  )}

                  {c.questionsTackled && (
                    <div>
                      <strong>Questions Tackled:</strong>
                      <ul className="ml-4 mt-1 list-disc text-xs">
                        {c.questionsTackled.split('\n').filter(Boolean).map((q, i) => <li key={i}>{q}</li>)}
                      </ul>
                    </div>
                  )}

                  {c.hardQuestions && (
                    <div>
                      <strong className="text-red-700">Hard Questions:</strong>
                      <ul className="ml-4 mt-1 list-disc text-xs text-red-800">
                        {c.hardQuestions.split('\n').filter(Boolean).map((q, i) => <li key={i}>{q}</li>)}
                      </ul>
                    </div>
                  )}

                  {c.ministerChallenges && <div><strong>Minister Challenges:</strong> {c.ministerChallenges}</div>}
                  {c.recommendations && <div><strong>Recommendations:</strong> {c.recommendations}</div>}
                  {c.actionTaken && <div><strong>Action Taken:</strong> {c.actionTaken}</div>}

                  <div className="flex gap-2 pt-2 border-t">
                    <button onClick={() => handleEdit(c)} className="text-xs bg-blue-600 text-white px-3 py-1 rounded">Edit</button>
                    {c.status !== 'resolved' && (
                      <button onClick={() => handleMarkResolved(c.id)} className="text-xs bg-green-600 text-white px-3 py-1 rounded">Mark Resolved</button>
                    )}
                    {c.status === 'resolved' && c.resolvedAt && (
                      <span className="text-xs text-green-700">✓ Resolved {new Date(c.resolvedAt).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-2">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[95vh] overflow-y-auto p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">{editing ? 'Edit Weekend Challenge' : 'New Weekend Challenge'}</h3>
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
                    <option value="">Select school...</option>
                    {schools.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Topic Tackled</label>
                <input name="topicTackled" required defaultValue={editing?.topicTackled || ''} placeholder="e.g. Walking in Faith" className="w-full p-2 border rounded text-sm" />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Nature of Event (select all that apply)</label>
                <div className="flex gap-3 flex-wrap">
                  {NATURES.map(n => (
                    <label key={n} className="flex items-center gap-1 cursor-pointer text-sm capitalize">
                      <input type="checkbox" checked={selectedNatures.includes(n)} onChange={() => toggleNature(n)} className="w-4 h-4" />
                      {n}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description / Summary</label>
                <textarea name="description" required defaultValue={editing?.description || ''} rows={2} placeholder="Brief summary of the event" className="w-full p-2 border rounded text-sm" />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Category (primary area)</label>
                <select name="category" defaultValue={editing?.category || 'attendance'} className="w-full p-2 border rounded text-sm">
                  {CATEGORIES.map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                <label className="block text-xs font-semibold mb-1">Mentorship Topics (one per line)</label>
                <textarea name="mentorshipTopics" defaultValue={editing?.mentorshipTopics || ''} rows={3} placeholder="Identity in Christ&#10;Dealing with peer pressure&#10;Purpose and calling" className="w-full p-2 border rounded text-sm font-mono text-xs" />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Questions Tackled (one per line)</label>
                <textarea name="questionsTackled" defaultValue={editing?.questionsTackled || ''} rows={3} placeholder="How do I know God's will?&#10;What is true friendship?&#10;How to handle temptation?" className="w-full p-2 border rounded text-sm font-mono text-xs" />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-red-700">Hard Questions (one per line — unanswered or challenging)</label>
                <textarea name="hardQuestions" defaultValue={editing?.hardQuestions || ''} rows={2} placeholder="Why does God allow suffering?&#10;Is it wrong to date in high school?" className="w-full p-2 border rounded text-sm font-mono text-xs" />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Challenges Faced by Ministers</label>
                <textarea name="ministerChallenges" defaultValue={editing?.ministerChallenges || ''} rows={2} placeholder="What challenges did the ministers face during this event?" className="w-full p-2 border rounded text-sm" />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Recommendations</label>
                <textarea name="recommendations" defaultValue={editing?.recommendations || ''} rows={2} placeholder="What should be done better next time?" className="w-full p-2 border rounded text-sm" />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Action Taken (optional)</label>
                <textarea name="actionTaken" defaultValue={editing?.actionTaken || ''} rows={2} placeholder="Any follow-up action already taken" className="w-full p-2 border rounded text-sm" />
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => { setShowForm(false); setEditing(null); }} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
                <button type="submit" className="flex-1 bg-blue-600 text-white p-2 rounded font-bold">
                  {editing ? 'Update' : 'Create'} Challenge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
