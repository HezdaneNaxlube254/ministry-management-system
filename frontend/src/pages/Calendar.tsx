import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';

interface CalendarEntry {
  id: number;
  date: string;
  topic: string;
  speaker: string;
  standbySpeaker: string | null;
  notes: string | null;
}

export function Calendar() {
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CalendarEntry | null>(null);

  const load = () => {
    setLoading(true);
    authJson<{ entries: CalendarEntry[] }>('/api/calendar')
      .then(d => setEntries(d.entries || []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);

    const payload = {
      date: data.get('date'),
      topic: data.get('topic'),
      speaker: data.get('speaker'),
      standbySpeaker: data.get('standbySpeaker') || null,
      notes: data.get('notes') || null,
    };

    const url = editing ? `/api/calendar/${editing.id}` : '/api/calendar';
    const method = editing ? 'PUT' : 'POST';

    const res = await authFetch(url, { method, body: JSON.stringify(payload) });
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

  const handleEdit = (e: CalendarEntry) => {
    setEditing(e);
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this calendar entry?')) return;
    await authFetch(`/api/calendar/${id}`, { method: 'DELETE' });
    load();
  };

  // Group entries by month
  const grouped: Record<string, CalendarEntry[]> = {};
  entries.forEach(e => {
    const key = new Date(e.date).toLocaleString('default', { month: 'long', year: 'numeric' });
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(e);
  });

  return (
    <div className="max-w-4xl">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold">Ministry Calendar</h2>
        <button onClick={() => { setEditing(null); setShowForm(true); }}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium">
          + Add Monday
        </button>
      </div>

      {loading ? (
        <p className="text-gray-500 text-center p-6">Loading...</p>
      ) : entries.length === 0 ? (
        <div className="bg-white p-8 rounded-lg shadow text-center text-gray-500">
          No calendar entries yet. Click "+ Add Monday" to allocate the first one.
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([month, items]) => (
            <div key={month}>
              <h3 className="font-bold text-sm mb-2 text-gray-700">{month}</h3>
              <div className="bg-white rounded-lg shadow overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="p-2 text-left">Date</th>
                      <th className="p-2 text-left">Topic</th>
                      <th className="p-2 text-left">Speaker</th>
                      <th className="p-2 text-left">Standby</th>
                      <th className="p-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map(e => (
                      <tr key={e.id} className="border-t hover:bg-gray-50">
                        <td className="p-2 whitespace-nowrap">{new Date(e.date).toLocaleDateString()}</td>
                        <td className="p-2">{e.topic}</td>
                        <td className="p-2">{e.speaker}</td>
                        <td className="p-2 text-gray-500">{e.standbySpeaker || '—'}</td>
                        <td className="p-2 text-right space-x-1">
                          <button onClick={() => handleEdit(e)} className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded">Edit</button>
                          <button onClick={() => handleDelete(e.id)} className="text-xs bg-red-500 text-white px-2 py-0.5 rounded">×</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-4">{editing ? 'Edit Monday' : 'Add Monday'}</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Date (Monday)</label>
                <input name="date" type="date" required defaultValue={editing?.date?.split('T')[0] || ''} className="w-full p-2 border rounded text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Topic</label>
                <input name="topic" required defaultValue={editing?.topic || ''} placeholder="Topic for the Monday session" className="w-full p-2 border rounded text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Speaker</label>
                <input name="speaker" required defaultValue={editing?.speaker || ''} placeholder="Main speaker" className="w-full p-2 border rounded text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Standby Speaker</label>
                <input name="standbySpeaker" defaultValue={editing?.standbySpeaker || ''} placeholder="Backup speaker" className="w-full p-2 border rounded text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Notes</label>
                <textarea name="notes" defaultValue={editing?.notes || ''} rows={2} placeholder="Any additional notes" className="w-full p-2 border rounded text-sm" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => { setShowForm(false); setEditing(null); }} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
                <button type="submit" className="flex-1 bg-blue-600 text-white p-2 rounded font-bold">{editing ? 'Update' : 'Add'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
