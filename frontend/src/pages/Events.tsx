import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';

interface Person { id: number; fullName: string; phone?: string; }
interface EventRow {
  id: number;
  type: string;
  title: string;
  date: string;
  venue?: string;
  notes?: string;
}

const TYPE_LABELS: Record<string, string> = {
  prayer: 'Prayer Event',
  bonding: 'Bonding Event',
  hike: 'Hike',
  fellowship: 'Fellowship',
};

export function Events() {
  const role = localStorage.getItem('userRole') || '';

  // Role determines what types this user can see/create
  const allowedTypes = (() => {
    if (role === 'prayer-sec') return ['prayer'];
    if (role === 'dad' || role === 'mum') return ['bonding', 'hike'];
    if (role === 'secretary') return ['fellowship'];
    if (role === 'chair' || role === 'patron') return ['prayer', 'bonding', 'hike', 'fellowship'];
    return [];
  })();

  const [tab, setTab] = useState<'view' | 'add'>('view');
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [allPeople, setAllPeople] = useState<Person[]>([]);
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);

  const loadEvents = () => {
    setLoading(true);
    authJson<{ events: EventRow[] }>('/api/events')
      .then(d => setEvents(d.events || []))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  };

  const loadPeople = () => {
    authJson<{ results: Person[] }>('/api/people/search?q=')
      .then(d => setAllPeople(d.results || []))
      .catch(() => setAllPeople([]));
  };

  useEffect(() => {
    loadEvents();
    loadPeople();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);

    const res = await authFetch('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        type: data.get('type'),
        title: data.get('title'),
        date: data.get('date'),
        venue: data.get('venue') || null,
        notes: data.get('notes') || null,
        attendeeIds: [],
      }),
    });

    if (res.ok) {
      form.reset();
      setTab('view');
      loadEvents();
    } else {
      const err = await res.json();
      alert('Failed: ' + (err.error || 'Unknown error'));
    }
  };

  const openEvent = async (event: EventRow) => {
    const data = await authJson<{ event: EventRow, attendance: any[] }>(`/api/events/${event.id}`);
    setSelectedEvent(data.event);
    setCheckedIds(new Set(data.attendance.map(a => a.personId)));
    setSearchQuery('');
  };

  const togglePerson = (id: number) => {
    const next = new Set(checkedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCheckedIds(next);
  };

  const saveAttendance = async () => {
    if (!selectedEvent) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/events/${selectedEvent.id}/attendance`, {
        method: 'PUT',
        body: JSON.stringify({ attendeeIds: Array.from(checkedIds) }),
      });
      if (res.ok) {
        setSelectedEvent(null);
        loadEvents();
      } else {
        const err = await res.json();
        alert('Failed: ' + (err.error || 'Unknown error'));
      }
    } finally {
      setSaving(false);
    }
  };

  const filteredPeople = allPeople.filter(p =>
    p.fullName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredEvents = events.filter(e => allowedTypes.includes(e.type));

  if (allowedTypes.length === 0) {
    return <div className="bg-white p-6 rounded shadow text-gray-500">You do not have access to event management.</div>;
  }

  return (
    <div className="max-w-4xl">
      <div className="flex gap-2 mb-6 border-b overflow-x-auto">
        <button onClick={() => setTab('view')}
          className={`px-4 py-2 font-medium whitespace-nowrap ${tab === 'view' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500'}`}>
          View Events ({filteredEvents.length})
        </button>
        <button onClick={() => setTab('add')}
          className={`px-4 py-2 font-medium whitespace-nowrap ${tab === 'add' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500'}`}>
          + Add Event
        </button>
      </div>

      {tab === 'view' && (
        loading ? <div className="text-center p-8 text-gray-500">Loading...</div> :
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-auto">
            <table className="w-full text-sm min-w-[600px]">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="p-3 text-left">Date</th>
                  <th className="p-3 text-left">Type</th>
                  <th className="p-3 text-left">Title</th>
                  <th className="p-3 text-left">Venue</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map(e => (
                  <tr key={e.id} className="border-b hover:bg-gray-50">
                    <td className="p-3 whitespace-nowrap">{new Date(e.date).toLocaleDateString()}</td>
                    <td className="p-3">
                      <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs">
                        {TYPE_LABELS[e.type] || e.type}
                      </span>
                    </td>
                    <td className="p-3 font-medium">{e.title}</td>
                    <td className="p-3 text-gray-600">{e.venue || '—'}</td>
                    <td className="p-3 text-right">
                      <button onClick={() => openEvent(e)} className="text-xs bg-blue-600 text-white px-2 py-1 rounded">
                        Attendance
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredEvents.length === 0 && (
                  <tr><td colSpan={5} className="p-6 text-center text-gray-500">No events yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'add' && (
        <form onSubmit={handleCreate} className="bg-white p-6 rounded-lg shadow space-y-4">
          <div>
            <label className="block text-sm font-semibold mb-1">Event Type</label>
            <select name="type" required className="w-full p-2 border rounded">
              {allowedTypes.map(t => (
                <option key={t} value={t}>{TYPE_LABELS[t] || t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Title</label>
            <input name="title" placeholder="e.g. Prayer & Fasting" required className="w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Date</label>
            <input name="date" type="date" required className="w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Venue (optional)</label>
            <input name="venue" placeholder="e.g. Church Hall" className="w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Notes (optional)</label>
            <textarea name="notes" rows={2} placeholder="Any notes about this event" className="w-full p-2 border rounded" />
          </div>
          <button type="submit" className="w-full bg-blue-600 text-white p-2 rounded font-bold">Create Event</button>
        </form>
      )}

      {selectedEvent && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b">
              <h2 className="text-lg font-bold">{selectedEvent.title}</h2>
              <p className="text-sm text-gray-500">
                {TYPE_LABELS[selectedEvent.type] || selectedEvent.type} • {new Date(selectedEvent.date).toLocaleDateString()}
                {selectedEvent.venue && ` • ${selectedEvent.venue}`}
              </p>
            </div>

            <div className="p-4 border-b">
              <input
                type="text"
                placeholder="Search members..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full p-2 border rounded text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">
                {checkedIds.size} members selected
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {filteredPeople.map(p => (
                <label key={p.id} className="flex items-center p-2 hover:bg-gray-50 cursor-pointer border-b">
                  <input
                    type="checkbox"
                    checked={checkedIds.has(p.id)}
                    onChange={() => togglePerson(p.id)}
                    className="mr-3 w-4 h-4"
                  />
                  <span className="flex-1 text-sm">{p.fullName}</span>
                  {p.phone && <span className="text-xs text-gray-400">{p.phone}</span>}
                </label>
              ))}
              {filteredPeople.length === 0 && (
                <p className="p-4 text-center text-gray-500 text-sm">
                  {searchQuery ? 'No matches.' : 'No members in registry yet.'}
                </p>
              )}
            </div>

            <div className="p-4 border-t flex gap-2">
              <button onClick={() => setSelectedEvent(null)} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
              <button onClick={saveAttendance} disabled={saving} className="flex-1 bg-blue-600 text-white p-2 rounded disabled:bg-gray-400">
                {saving ? 'Saving...' : `Save Attendance (${checkedIds.size})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
