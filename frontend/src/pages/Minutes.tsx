import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';

const MEETING_TYPES = [
  { value: 'exec', label: 'Executive Committee' },
  { value: 'general', label: 'General Meeting' },
  { value: 'fellowship', label: 'Fellowship' },
  { value: 'prayer', label: 'Prayer Meeting' },
  { value: 'committee', label: 'Committee' },
  { value: 'special', label: 'Special Meeting' },
];

const EXEC_ROLES = [
  { value: 'chair', label: 'Chair' },
  { value: 'vc', label: 'Vice Chair' },
  { value: 'mum', label: 'Mum' },
  { value: 'dad', label: 'Dad' },
  { value: 'os', label: 'OS' },
  { value: 'secretary', label: 'Secretary' },
  { value: 'treasurer', label: 'Treasurer' },
  { value: 'prayer-sec', label: 'Prayer Secretary' },
];

export function Minutes() {
  const role = localStorage.getItem('userRole') || '';
  const canCreate = role === 'secretary' || role === 'chair' || role === 'patron';

  const [minutesList, setMinutesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);
  const [viewing, setViewing] = useState<any>(null);

  const loadMinutes = () => {
    setLoading(true);
    authJson<{ minutes: any[] }>('/api/minutes')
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
      presidingName: '',
      recordingName: '',
      openingPrayer: '',
      callToOrder: '',
      previousMinutesAdopted: '',
      nextMeetingDate: '',
      closingPrayer: '',
      status: 'draft',
      mattersArising: [{ title: '', body: '' }],
      agendas: [{ title: '', body: '' }],
      execAttendance: EXEC_ROLES.map(r => ({ role: r.value, name: '', status: 'absent' })),
      othersPresent: [],
      othersName: '',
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

  const saveMinutes = async () => {
    if (!editing) return;

    // Compose matters arising text (numbered)
    const mattersText = (editing.mattersArising || [])
      .filter((m: any) => m.title || m.body)
      .map((m: any, i: number) => `${i + 1}. ${m.title}\n${m.body}`)
      .join('\n\n');

    // Compose agendas text (numbered)
    const agendasText = (editing.agendas || [])
      .filter((a: any) => a.title || a.body)
      .map((a: any, i: number) => `${i + 1}. ${a.title}\n${a.body}`)
      .join('\n\n');

    // Compose attendees list
    const attendees: any[] = [];
    for (const e of editing.execAttendance || []) {
      if (e.name || e.status !== 'absent') {
        attendees.push({
          name: e.name || EXEC_ROLES.find(r => r.value === e.role)?.label || e.role,
          role: e.role,
          category: e.status === 'apology' ? 'apology' : e.status === 'present' ? 'present' : 'absent',
          reason: e.reason || null,
        });
      }
    }
    for (const o of editing.othersPresent || []) {
      attendees.push({ name: o, role: 'guest', category: 'present' });
    }

    const payload = {
      meetingType: editing.meetingType,
      date: editing.date,
      venue: editing.venue,
      startTime: editing.startTime,
      endTime: editing.endTime,
      presidingName: editing.presidingName,
      recordingName: editing.recordingName,
      openingPrayer: editing.openingPrayer,
      callToOrder: editing.callToOrder,
      previousMinutesAdopted: editing.previousMinutesAdopted,
      mattersArising: mattersText,
      aob: agendasText,
      nextMeetingDate: editing.nextMeetingDate || null,
      closingPrayer: editing.closingPrayer,
      status: 'draft',
    };

    const res = await authFetch('/api/minutes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json();
      alert('Save failed: ' + (err.error || 'Unknown'));
      return;
    }

    const data = await res.json();
    const id = data.minutes.id;

    // Save attendees
    if (attendees.length > 0) {
      await authFetch(`/api/minutes/${id}/attendees`, {
        method: 'POST',
        body: JSON.stringify({ attendees }),
      });
    }

    // Save actions
    if (editing.actions && editing.actions.length > 0) {
      await authFetch(`/api/minutes/${id}/actions`, {
        method: 'POST',
        body: JSON.stringify({ actions: editing.actions }),
      });
    }

    setEditing(null);
    loadMinutes();
  };

  const updateField = (field: string, value: any) => {
    setEditing({ ...editing, [field]: value });
  };

  const updateExecRow = (idx: number, key: string, value: any) => {
    const updated = [...editing.execAttendance];
    updated[idx] = { ...updated[idx], [key]: value };
    setEditing({ ...editing, execAttendance: updated });
  };

  const addMatter = () => setEditing({ ...editing, mattersArising: [...editing.mattersArising, { title: '', body: '' }] });
  const updateMatter = (idx: number, key: string, value: string) => {
    const updated = [...editing.mattersArising];
    updated[idx] = { ...updated[idx], [key]: value };
    setEditing({ ...editing, mattersArising: updated });
  };
  const removeMatter = (idx: number) => setEditing({ ...editing, mattersArising: editing.mattersArising.filter((_: any, i: number) => i !== idx) });

  const addAgenda = () => setEditing({ ...editing, agendas: [...editing.agendas, { title: '', body: '' }] });
  const updateAgenda = (idx: number, key: string, value: string) => {
    const updated = [...editing.agendas];
    updated[idx] = { ...updated[idx], [key]: value };
    setEditing({ ...editing, agendas: updated });
  };
  const removeAgenda = (idx: number) => setEditing({ ...editing, agendas: editing.agendas.filter((_: any, i: number) => i !== idx) });

  const addOther = () => {
    if (!editing.othersName.trim()) return;
    setEditing({ ...editing, othersPresent: [...(editing.othersPresent || []), editing.othersName.trim()], othersName: '' });
  };
  const removeOther = (idx: number) => setEditing({ ...editing, othersPresent: editing.othersPresent.filter((_: any, i: number) => i !== idx) });

  const addAction = () => setEditing({ ...editing, actions: [...(editing.actions || []), { description: '', ownerRole: '', dueDate: '' }] });
  const updateAction = (idx: number, key: string, value: string) => {
    const updated = [...editing.actions];
    updated[idx] = { ...updated[idx], [key]: value };
    setEditing({ ...editing, actions: updated });
  };
  const removeAction = (idx: number) => setEditing({ ...editing, actions: editing.actions.filter((_: any, i: number) => i !== idx) });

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
      ) : minutesList.length === 0 ? (
        <div className="bg-white p-8 rounded-lg shadow text-center text-gray-500">
          No minutes recorded yet. {canCreate && 'Click "+ New Minutes" to add the first one.'}
        </div>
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
                {minutesList.map((m: any) => (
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
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-2">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[95vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b flex justify-between items-center bg-gray-50">
              <h2 className="text-lg font-bold">New Minutes</h2>
              <button onClick={() => setEditing(null)} className="text-gray-500 hover:text-red-600 text-2xl">×</button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {/* Meeting Details */}
              <section>
                <h3 className="font-bold text-sm mb-2 text-blue-700">Meeting Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Type</label>
                    <select value={editing.meetingType} onChange={e => updateField('meetingType', e.target.value)} className="w-full p-2 border rounded text-sm">
                      {MEETING_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Date</label>
                    <input type="date" value={editing.date} onChange={e => updateField('date', e.target.value)} className="w-full p-2 border rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Venue</label>
                    <input value={editing.venue} onChange={e => updateField('venue', e.target.value)} placeholder="Church Hall" className="w-full p-2 border rounded text-sm" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Start</label>
                      <input type="time" value={editing.startTime} onChange={e => updateField('startTime', e.target.value)} className="w-full p-2 border rounded text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">End</label>
                      <input type="time" value={editing.endTime} onChange={e => updateField('endTime', e.target.value)} className="w-full p-2 border rounded text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Presiding Officer</label>
                    <input value={editing.presidingName} onChange={e => updateField('presidingName', e.target.value)} placeholder="Name" className="w-full p-2 border rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Recording Secretary</label>
                    <input value={editing.recordingName} onChange={e => updateField('recordingName', e.target.value)} placeholder="Name" className="w-full p-2 border rounded text-sm" />
                  </div>
                </div>
              </section>

              {/* Attendance */}
              <section>
                <h3 className="font-bold text-sm mb-2 text-blue-700">Attendance</h3>
                <div className="space-y-2">
                  {EXEC_ROLES.map((r, i) => (
                    <div key={r.value} className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-3 text-xs font-semibold">{r.label}</div>
                      <div className="col-span-4">
                        <input value={editing.execAttendance[i]?.name || ''} onChange={e => updateExecRow(i, 'name', e.target.value)} placeholder="Name" className="w-full p-1 border rounded text-xs" />
                      </div>
                      <div className="col-span-3">
                        <select value={editing.execAttendance[i]?.status || 'absent'} onChange={e => updateExecRow(i, 'status', e.target.value)} className="w-full p-1 border rounded text-xs">
                          <option value="present">Present</option>
                          <option value="absent">Absent</option>
                          <option value="apology">Absent with Apology</option>
                        </select>
                      </div>
                      {editing.execAttendance[i]?.status === 'apology' && (
                        <div className="col-span-2">
                          <input value={editing.execAttendance[i]?.reason || ''} onChange={e => updateExecRow(i, 'reason', e.target.value)} placeholder="Reason" className="w-full p-1 border rounded text-xs" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-3">
                  <label className="block text-xs font-semibold mb-1">Others Present (guests, parents, ministry members)</label>
                  <div className="flex gap-2">
                    <input value={editing.othersName || ''} onChange={e => updateField('othersName', e.target.value)} placeholder="Name" className="flex-1 p-2 border rounded text-sm" onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addOther())} />
                    <button type="button" onClick={addOther} className="bg-blue-600 text-white px-3 rounded text-sm">Add</button>
                  </div>
                  {(editing.othersPresent || []).length > 0 && (
                    <ul className="mt-2 divide-y border rounded">
                      {editing.othersPresent.map((o: string, i: number) => (
                        <li key={i} className="p-2 flex justify-between items-center text-sm">
                          <span>{o}</span>
                          <button type="button" onClick={() => removeOther(i)} className="text-red-500 text-xs">Remove</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>

              {/* Opening */}
              <section>
                <h3 className="font-bold text-sm mb-2 text-blue-700">Opening</h3>
                <div className="space-y-2">
                  <input value={editing.openingPrayer} onChange={e => updateField('openingPrayer', e.target.value)} placeholder="Opening prayer by..." className="w-full p-2 border rounded text-sm" />
                  <input value={editing.callToOrder} onChange={e => updateField('callToOrder', e.target.value)} placeholder="Call to order by..." className="w-full p-2 border rounded text-sm" />
                  <textarea value={editing.previousMinutesAdopted} onChange={e => updateField('previousMinutesAdopted', e.target.value)} placeholder="Previous minutes adopted (as read / with amendments, proposed, seconded)" rows={2} className="w-full p-2 border rounded text-sm" />
                </div>
              </section>

              {/* Matters Arising */}
              <section>
                <div className="flex justify-between items-center mb-2">
                  <h3 className="font-bold text-sm text-blue-700">Matters Arising</h3>
                  <button type="button" onClick={addMatter} className="text-xs bg-blue-600 text-white px-2 py-1 rounded">+ Add Another</button>
                </div>
                <div className="space-y-2">
                  {(editing.mattersArising || []).map((m: any, i: number) => (
                    <div key={i} className="border rounded p-2 bg-gray-50 space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-semibold">Item {i + 1}</span>
                        {(editing.mattersArising || []).length > 1 && (
                          <button type="button" onClick={() => removeMatter(i)} className="text-red-500 text-xs">Remove</button>
                        )}
                      </div>
                      <input value={m.title} onChange={e => updateMatter(i, 'title', e.target.value)} placeholder="Title" className="w-full p-1 border rounded text-sm" />
                      <textarea value={m.body} onChange={e => updateMatter(i, 'body', e.target.value)} placeholder="Details / update" rows={2} className="w-full p-1 border rounded text-sm" />
                    </div>
                  ))}
                </div>
              </section>

              {/* Agenda */}
              <section>
                <div className="flex justify-between items-center mb-2">
                  <h3 className="font-bold text-sm text-blue-700">Agenda & Discussions</h3>
                  <button type="button" onClick={addAgenda} className="text-xs bg-blue-600 text-white px-2 py-1 rounded">+ Add Agenda</button>
                </div>
                <div className="space-y-2">
                  {(editing.agendas || []).map((a: any, i: number) => (
                    <div key={i} className="border rounded p-2 bg-gray-50 space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-semibold">Agenda {i + 1}</span>
                        {(editing.agendas || []).length > 1 && (
                          <button type="button" onClick={() => removeAgenda(i)} className="text-red-500 text-xs">Remove</button>
                        )}
                      </div>
                      <input value={a.title} onChange={e => updateAgenda(i, 'title', e.target.value)} placeholder="Agenda title" className="w-full p-1 border rounded text-sm" />
                      <textarea value={a.body} onChange={e => updateAgenda(i, 'body', e.target.value)} placeholder="Discussion & resolution" rows={2} className="w-full p-1 border rounded text-sm" />
                    </div>
                  ))}
                </div>
              </section>

              {/* Actions */}
              <section>
                <div className="flex justify-between items-center mb-2">
                  <h3 className="font-bold text-sm text-blue-700">Action Items</h3>
                  <button type="button" onClick={addAction} className="text-xs bg-blue-600 text-white px-2 py-1 rounded">+ Add Action</button>
                </div>
                <div className="space-y-2">
                  {(editing.actions || []).map((a: any, i: number) => (
                    <div key={i} className="border rounded p-2 bg-gray-50 grid grid-cols-1 md:grid-cols-4 gap-2">
                      <input value={a.description} onChange={e => updateAction(i, 'description', e.target.value)} placeholder="Action" className="p-1 border rounded text-sm md:col-span-2" />
                      <input value={a.ownerRole} onChange={e => updateAction(i, 'ownerRole', e.target.value)} placeholder="Owner role" className="p-1 border rounded text-sm" />
                      <div className="flex gap-1">
                        <input type="date" value={a.dueDate} onChange={e => updateAction(i, 'dueDate', e.target.value)} className="flex-1 p-1 border rounded text-sm" />
                        <button type="button" onClick={() => removeAction(i)} className="text-red-500 px-2">×</button>
                      </div>
                    </div>
                  ))}
                  {(editing.actions || []).length === 0 && (
                    <p className="text-xs text-gray-500 text-center p-2">No action items yet.</p>
                  )}
                </div>
              </section>

              {/* Closing */}
              <section>
                <h3 className="font-bold text-sm mb-2 text-blue-700">Closing</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Next Meeting Date</label>
                    <input type="date" value={editing.nextMeetingDate} onChange={e => updateField('nextMeetingDate', e.target.value)} className="w-full p-2 border rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Closing Prayer By</label>
                    <input value={editing.closingPrayer} onChange={e => updateField('closingPrayer', e.target.value)} placeholder="Name" className="w-full p-2 border rounded text-sm" />
                  </div>
                </div>
              </section>
            </div>

            <div className="p-4 border-t flex gap-2 bg-gray-50">
              <button onClick={() => setEditing(null)} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
              <button onClick={saveMinutes} className="flex-1 bg-blue-600 text-white p-2 rounded font-bold">Save Draft</button>
            </div>
          </div>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-2 print:p-0 print:bg-white print:static">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[95vh] overflow-y-auto p-6 print:shadow-none print:max-h-none print:rounded-none">
            <div className="flex justify-between items-start mb-4 print:hidden">
              <div>
                <h2 className="text-xl font-bold">{viewing.minutes.reference}</h2>
                <p className="text-sm text-gray-500">
                  {MEETING_TYPES.find(t => t.value === viewing.minutes.meetingType)?.label} • {new Date(viewing.minutes.date).toLocaleDateString()}
                </p>
              </div>
              <button onClick={() => setViewing(null)} className="text-gray-500 hover:text-red-600 text-2xl">×</button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded print:bg-white print:border">
                <div><strong>Venue:</strong> {viewing.minutes.venue || '—'}</div>
                <div><strong>Time:</strong> {viewing.minutes.startTime || '—'} – {viewing.minutes.endTime || '—'}</div>
                <div><strong>Presiding:</strong> {viewing.minutes.presidingName || '—'}</div>
                <div><strong>Recording:</strong> {viewing.minutes.recordingName || '—'}</div>
              </div>

              {viewing.minutes.openingPrayer && <div><strong>Opening Prayer:</strong> {viewing.minutes.openingPrayer}</div>}
              {viewing.minutes.callToOrder && <div><strong>Call to Order:</strong> {viewing.minutes.callToOrder}</div>}
              {viewing.minutes.previousMinutesAdopted && <div><strong>Previous Minutes:</strong> {viewing.minutes.previousMinutesAdopted}</div>}
              {viewing.minutes.mattersArising && <div className="whitespace-pre-wrap"><strong>Matters Arising:</strong>{'\n'}{viewing.minutes.mattersArising}</div>}
              {viewing.minutes.aob && <div className="whitespace-pre-wrap"><strong>Agenda & Discussions:</strong>{'\n'}{viewing.minutes.aob}</div>}
              {viewing.minutes.closingPrayer && <div><strong>Closing Prayer:</strong> {viewing.minutes.closingPrayer}</div>}

              {viewing.attendees && viewing.attendees.length > 0 && (
                <div>
                  <strong>Attendance ({viewing.attendees.length}):</strong>
                  <ul className="list-disc list-inside ml-2 mt-1">
                    {viewing.attendees.map((a: any) => (
                      <li key={a.id}>
                        {a.name} <span className="text-gray-500 text-xs">({a.role} – {a.category})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {viewing.actions && viewing.actions.length > 0 && (
                <div>
                  <strong>Action Items:</strong>
                  <ul className="list-disc list-inside ml-2 mt-1">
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

            <div className="flex gap-2 mt-6 pt-4 border-t print:hidden">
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
