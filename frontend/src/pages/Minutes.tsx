import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';
import { PersonPicker } from '../components/PersonPicker';

interface Person { id: number; fullName: string; }

interface MinutesRow {
  id: number;
  reference: string;
  meetingType: string;
  date: string;
  venue?: string;
  status: string;
  presidingName?: string;
  recordingName?: string;
}

const MEETING_TYPES = [
  { value: 'exec', label: 'Executive Committee' },
  { value: 'general', label: 'General Meeting' },
  { value: 'fellowship', label: 'Fellowship' },
  { value: 'prayer', label: 'Prayer Meeting' },
  { value: 'committee', label: 'Committee' },
  { value: 'special', label: 'Special Meeting' },
];

export function Minutes() {
  const role = localStorage.getItem('userRole') || '';
  const canCreate = role === 'secretary' || role === 'chair' || role === 'patron';

  const [minutesList, setMinutesList] = useState<MinutesRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);
  const [viewing, setViewing] = useState<any>(null);

  const loadMinutes = () => {
    setLoading(true);
    authJson<{ minutes: MinutesRow[] }>('/api/minutes')
      .then(d => setMinutesList(d.minutes || []))
      .catch(() => setMinutesList([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadMinutes(); }, []);

  const startNew = () => {
    setEditing({
      meetingType: 'exec',
      date: new Date().toISOString().split('T')[0],
      venue: '',
      startTime: '',
      endTime: '',
      presidingRole: 'chair',
      presidingName: '',
      recordingRole: 'secretary',
      recordingName: '',
      openingPrayer: '',
      callToOrder: '',
      previousMinutesAdopted: '',
      mattersArising: '',
      aob: '',
      nextMeetingDate: '',
      closingPrayer: '',
      status: 'draft',
      attendees: [],
      agenda: [{ heading: '', presenter: '', discussion: '', resolution: '', outcome: 'noted' }],
      actions: [],
    });
  };

  const viewMinutes = async (id: number) => {
    const data = await authJson<any>(`/api/minutes/${id}`);
    setViewing(data);
  };

  const approveMinutes = async (id: number) => {
    if (!confirm('Approve these minutes? They will be locked from further editing.')) return;
    const res = await authFetch(`/api/minutes/${id}/approve`, { method: 'POST' });
    if (res.ok) {
      setViewing(null);
      loadMinutes();
    } else {
      const err = await res.json();
      alert('Failed: ' + (err.error || 'Unknown error'));
    }
  };

  return (
    <div className="max-w-4xl">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold">Meeting Minutes</h2>
        {canCreate && (
          <button onClick={startNew} className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium">
            + New Minutes
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-center p-8 text-gray-500">Loading...</div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="p-3 text-left">Reference</th>
                  <th className="p-3 text-left">Date</th>
                  <th className="p-3 text-left">Type</th>
                  <th className="p-3 text-left">Venue</th>
                  <th className="p-3 text-left">Status</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {minutesList.map(m => (
                  <tr key={m.id} className="border-b hover:bg-gray-50">
                    <td className="p-3 font-mono text-xs">{m.reference}</td>
                    <td className="p-3 whitespace-nowrap">{new Date(m.date).toLocaleDateString()}</td>
                    <td className="p-3">{MEETING_TYPES.find(t => t.value === m.meetingType)?.label || m.meetingType}</td>
                    <td className="p-3">{m.venue || '—'}</td>
                    <td className="p-3">
                      <span className={`px-2 py-1 rounded text-xs ${
                        m.status === 'approved' ? 'bg-green-100 text-green-700' :
                        m.status === 'submitted' ? 'bg-blue-100 text-blue-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {m.status}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button onClick={() => viewMinutes(m.id)} className="text-xs bg-blue-600 text-white px-2 py-1 rounded">
                        View
                      </button>
                    </td>
                  </tr>
                ))}
                {minutesList.length === 0 && (
                  <tr><td colSpan={6} className="p-6 text-center text-gray-500">No minutes recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b flex justify-between items-center">
              <h2 className="text-lg font-bold">
                {editing.id ? 'Edit Minutes' : 'New Minutes'}
                {editing.reference && <span className="ml-3 font-mono text-sm text-gray-500">{editing.reference}</span>}
              </h2>
              <button onClick={() => setEditing(null)} className="text-gray-500 hover:text-red-600 text-2xl">×</button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Meeting Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold mb-1">Meeting Type</label>
                  <select
                    value={editing.meetingType}
                    onChange={(e) => setEditing({ ...editing, meetingType: e.target.value })}
                    className="w-full p-2 border rounded"
                  >
                    {MEETING_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">Date</label>
                  <input
                    type="date"
                    value={editing.date}
                    onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                    className="w-full p-2 border rounded"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">Venue</label>
                  <input
                    value={editing.venue || ''}
                    onChange={(e) => setEditing({ ...editing, venue: e.target.value })}
                    placeholder="e.g. Church Hall"
                    className="w-full p-2 border rounded"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-sm font-semibold mb-1">Start</label>
                    <input
                      type="time"
                      value={editing.startTime || ''}
                      onChange={(e) => setEditing({ ...editing, startTime: e.target.value })}
                      className="w-full p-2 border rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold mb-1">End</label>
                    <input
                      type="time"
                      value={editing.endTime || ''}
                      onChange={(e) => setEditing({ ...editing, endTime: e.target.value })}
                      className="w-full p-2 border rounded"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold mb-1">Presiding Officer</label>
                  <input
                    value={editing.presidingName || ''}
                    onChange={(e) => setEditing({ ...editing, presidingName: e.target.value })}
                    placeholder="Name"
                    className="w-full p-2 border rounded"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">Recording Secretary</label>
                  <input
                    value={editing.recordingName || ''}
                    onChange={(e) => setEditing({ ...editing, recordingName: e.target.value })}
                    placeholder="Name"
                    className="w-full p-2 border rounded"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">Opening Prayer By</label>
                <input
                  value={editing.openingPrayer || ''}
                  onChange={(e) => setEditing({ ...editing, openingPrayer: e.target.value })}
                  placeholder="Who opened with prayer?"
                  className="w-full p-2 border rounded"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">Call to Order</label>
                <input
                  value={editing.callToOrder || ''}
                  onChange={(e) => setEditing({ ...editing, callToOrder: e.target.value })}
                  placeholder="Who called the meeting to order?"
                  className="w-full p-2 border rounded"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">Previous Minutes Adopted</label>
                <textarea
                  value={editing.previousMinutesAdopted || ''}
                  onChange={(e) => setEditing({ ...editing, previousMinutesAdopted: e.target.value })}
                  rows={2}
                  placeholder="Adopted as read / with amendments — proposed by X, seconded by Y"
                  className="w-full p-2 border rounded"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">Matters Arising from Previous Minutes</label>
                <textarea
                  value={editing.mattersArising || ''}
                  onChange={(e) => setEditing({ ...editing, mattersArising: e.target.value })}
                  rows={3}
                  placeholder="Update on previous action items and any arising issues"
                  className="w-full p-2 border rounded"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">Agenda & Discussions</label>
                <textarea
                  value={editing.aob || ''}
                  onChange={(e) => setEditing({ ...editing, aob: e.target.value })}
                  rows={6}
                  placeholder="Record each agenda item, discussion summary, and resolution/outcome"
                  className="w-full p-2 border rounded"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">Any Other Business</label>
                <textarea
                  value={editing.mattersArising ? editing.mattersArising + (editing.mattersArising ? ' ' : '') : ''}
                  placeholder="Any other matters raised"
                  className="w-full p-2 border rounded"
                  rows={2}
                  readOnly
                />
                <p className="text-xs text-gray-400 mt-1">(Stored in Matters Arising section above)</p>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">Next Meeting Date</label>
                <input
                  type="date"
                  value={editing.nextMeetingDate || ''}
                  onChange={(e) => setEditing({ ...editing, nextMeetingDate: e.target.value })}
                  className="w-full p-2 border rounded"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">Closing Prayer By</label>
                <input
                  value={editing.closingPrayer || ''}
                  onChange={(e) => setEditing({ ...editing, closingPrayer: e.target.value })}
                  placeholder="Who closed with prayer?"
                  className="w-full p-2 border rounded"
                />
              </div>

              <div className="border-t pt-4">
                <h3 className="font-bold text-sm mb-2">Attendees</h3>
                <div className="space-y-2">
                  <PersonPicker label="" onSelect={(p) => {
                    const attendees = editing.attendees || [];
                    if (!attendees.find((a: any) => a.personId === p.id)) {
                      setEditing({
                        ...editing,
                        attendees: [...attendees, { personId: p.id, name: p.fullName, category: 'present' }]
                      });
                    }
                  }} />
                  <ul className="divide-y border rounded">
                    {(editing.attendees || []).map((a: any, i: number) => (
                      <li key={i} className="p-2 flex justify-between items-center text-sm">
                        <span>{a.name}</span>
                        <button
                          onClick={() => {
                            const att = [...(editing.attendees || [])];
                            att.splice(i, 1);
                            setEditing({ ...editing, attendees: att });
                          }}
                          className="text-red-500 text-xs"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                    {(!editing.attendees || editing.attendees.length === 0) && (
                      <li className="p-2 text-center text-gray-500 text-sm">No attendees added yet</li>
                    )}
                  </ul>
                </div>
              </div>

              <div className="border-t pt-4">
                <h3 className="font-bold text-sm mb-2">Action Items</h3>
                <div className="space-y-2">
                  {(editing.actions || []).map((a: any, i: number) => (
                    <div key={i} className="grid grid-cols-1 md:grid-cols-3 gap-2 p-2 bg-gray-50 rounded">
                      <input
                        value={a.description || ''}
                        onChange={(e) => {
                          const acts = [...(editing.actions || [])];
                          acts[i] = { ...acts[i], description: e.target.value };
                          setEditing({ ...editing, actions: acts });
                        }}
                        placeholder="Action description"
                        className="p-2 border rounded text-sm"
                      />
                      <input
                        value={a.ownerRole || ''}
                        onChange={(e) => {
                          const acts = [...(editing.actions || [])];
                          acts[i] = { ...acts[i], ownerRole: e.target.value };
                          setEditing({ ...editing, actions: acts });
                        }}
                        placeholder="Owner role"
                        className="p-2 border rounded text-sm"
                      />
                      <div className="flex gap-2">
                        <input
                          type="date"
                          value={a.dueDate || ''}
                          onChange={(e) => {
                            const acts = [...(editing.actions || [])];
                            acts[i] = { ...acts[i], dueDate: e.target.value };
                            setEditing({ ...editing, actions: acts });
                          }}
                          className="flex-1 p-2 border rounded text-sm"
                        />
                        <button
                          onClick={() => {
                            const acts = [...(editing.actions || [])];
                            acts.splice(i, 1);
                            setEditing({ ...editing, actions: acts });
                          }}
                          className="text-red-500 px-2"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => setEditing({
                      ...editing,
                      actions: [...(editing.actions || []), { description: '', ownerRole: '', dueDate: '' }]
                    })}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    + Add Action Item
                  </button>
                </div>
              </div>

            </div>

            <div className="p-4 border-t flex gap-2">
              <button onClick={() => setEditing(null)} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
              <button
                onClick={async () => {
                  const res = await authFetch('/api/minutes', {
                    method: 'POST',
                    body: JSON.stringify({
                      meetingType: editing.meetingType,
                      date: editing.date,
                      venue: editing.venue,
                      startTime: editing.startTime,
                      endTime: editing.endTime,
                      presidingRole: editing.presidingRole,
                      presidingName: editing.presidingName,
                      recordingRole: editing.recordingRole,
                      recordingName: editing.recordingName,
                      openingPrayer: editing.openingPrayer,
                      callToOrder: editing.callToOrder,
                      previousMinutesAdopted: editing.previousMinutesAdopted,
                      mattersArising: editing.mattersArising,
                      aob: editing.aob,
                      nextMeetingDate: editing.nextMeetingDate || null,
                      closingPrayer: editing.closingPrayer,
                      status: 'draft',
                    }),
                  });
                  if (!res.ok) {
                    const err = await res.json();
                    alert('Failed: ' + (err.error || 'Unknown'));
                    return;
                  }
                  const data = await res.json();
                  const id = data.minutes.id;

                  if (editing.attendees && editing.attendees.length > 0) {
                    await authFetch(`/api/minutes/${id}/attendees`, {
                      method: 'POST',
                      body: JSON.stringify({ attendees: editing.attendees }),
                    });
                  }
                  if (editing.actions && editing.actions.length > 0) {
                    await authFetch(`/api/minutes/${id}/actions`, {
                      method: 'POST',
                      body: JSON.stringify({ actions: editing.actions }),
                    });
                  }

                  setEditing(null);
                  loadMinutes();
                }}
                className="flex-1 bg-blue-600 text-white p-2 rounded"
              >
                Save Draft
              </button>
            </div>
          </div>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-xl font-bold">{viewing.minutes.reference}</h2>
                <p className="text-sm text-gray-500">
                  {MEETING_TYPES.find(t => t.value === viewing.minutes.meetingType)?.label} • {new Date(viewing.minutes.date).toLocaleDateString()}
                </p>
              </div>
              <button onClick={() => setViewing(null)} className="text-gray-500 hover:text-red-600 text-2xl">×</button>
            </div>

            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded">
                <div><strong>Venue:</strong> {viewing.minutes.venue || '—'}</div>
                <div><strong>Time:</strong> {viewing.minutes.startTime || '—'} - {viewing.minutes.endTime || '—'}</div>
                <div><strong>Presiding:</strong> {viewing.minutes.presidingName || '—'}</div>
                <div><strong>Recording:</strong> {viewing.minutes.recordingName || '—'}</div>
              </div>

              {viewing.minutes.openingPrayer && (
                <div><strong>Opening Prayer:</strong> {viewing.minutes.openingPrayer}</div>
              )}
              {viewing.minutes.callToOrder && (
                <div><strong>Call to Order:</strong> {viewing.minutes.callToOrder}</div>
              )}
              {viewing.minutes.previousMinutesAdopted && (
                <div><strong>Previous Minutes:</strong> {viewing.minutes.previousMinutesAdopted}</div>
              )}
              {viewing.minutes.mattersArising && (
                <div><strong>Matters Arising:</strong><br/>{viewing.minutes.mattersArising}</div>
              )}
              {viewing.minutes.aob && (
                <div><strong>Agenda & Discussions:</strong><br/>{viewing.minutes.aob}</div>
              )}
              {viewing.minutes.closingPrayer && (
                <div><strong>Closing Prayer:</strong> {viewing.minutes.closingPrayer}</div>
              )}

              {viewing.attendees && viewing.attendees.length > 0 && (
                <div>
                  <strong>Attendees ({viewing.attendees.length}):</strong>
                  <ul className="list-disc list-inside ml-2">
                    {viewing.attendees.map((a: any) => <li key={a.id}>{a.name}</li>)}
                  </ul>
                </div>
              )}

              {viewing.actions && viewing.actions.length > 0 && (
                <div>
                  <strong>Action Items:</strong>
                  <ul className="list-disc list-inside ml-2">
                    {viewing.actions.map((a: any) => (
                      <li key={a.id}>
                        {a.description} {a.ownerRole && <span className="text-gray-500">({a.ownerRole})</span>}
                        {a.dueDate && <span className="text-gray-500"> — due {new Date(a.dueDate).toLocaleDateString()}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex gap-2 mt-6 pt-4 border-t">
              <button onClick={() => setViewing(null)} className="flex-1 bg-gray-200 p-2 rounded">Close</button>
              <button onClick={() => window.print()} className="flex-1 bg-gray-800 text-white p-2 rounded">🖨️ Print</button>
              {(role === 'chair' || role === 'patron') && viewing.minutes.status !== 'approved' && (
                <button onClick={() => approveMinutes(viewing.minutes.id)} className="flex-1 bg-green-600 text-white p-2 rounded">
                  Approve
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
