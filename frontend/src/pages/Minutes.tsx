import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';
import { Logo } from '../components/Logo';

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
  { value: 'mum', label: 'VC / Mom' },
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
      id: null,
      meetingType: 'exec',
      meetingTitle: '',
      date: new Date().toISOString().split('T')[0],
      venue: '',
      startTime: '',
      endTime: '',
      presidingName: '',
      recordingName: '',
      purposeRecap: '',
      previousMinutesAdopted: '',
      previousMinutesDate: '',
      agendaApproved: 'Approved as circulated',
      openingPrayer: '',
      callToOrder: '',
      nextMeetingDate: '',
      closingPrayer: '',
      status: 'draft',
      mattersArising: [{ title: '', body: '' }],
      agendas: [{ title: '', discussion: '', decision: '', openQuestion: '', actions: [] }],
      execAttendance: EXEC_ROLES.map(r => ({ role: r.value, name: '', status: 'absent', reason: '' })),
      othersPresent: [],
      othersName: '',
      actions: [],
    });
  };

  const editExisting = async (id: number) => {
    const data = await authJson<any>(`/api/minutes/${id}`);
    if (data.minutes.status === 'approved') {
      alert('Approved minutes cannot be edited. Only Chair can override.');
      return;
    }

    // Parse the stored text back into structured arrays
    const matters = (data.minutes.mattersArising || '').split(/\n\n/).filter(Boolean).map((block: string) => {
      const [first, ...rest] = block.split('\n');
      const title = (first || '').replace(/^\d+\.\s*/, '');
      return { title, body: rest.join('\n') };
    });
    const agendas = (data.minutes.aob || '').split(/\n\n/).filter(Boolean).map((block: string) => {
      const [first, ...rest] = block.split('\n');
      const title = (first || '').replace(/^\d+\.\s*/, '');
      return { title, discussion: rest.join('\n'), decision: '', openQuestion: '', actions: [] };
    });

    setEditing({
      id: data.minutes.id,
      meetingType: data.minutes.meetingType,
      meetingTitle: '',
      date: data.minutes.date?.split('T')[0] || '',
      venue: data.minutes.venue || '',
      startTime: data.minutes.startTime || '',
      endTime: data.minutes.endTime || '',
      presidingName: data.minutes.presidingName || '',
      recordingName: data.minutes.recordingName || '',
      purposeRecap: '',
      previousMinutesAdopted: data.minutes.previousMinutesAdopted || '',
      previousMinutesDate: '',
      agendaApproved: 'Approved as circulated',
      openingPrayer: data.minutes.openingPrayer || '',
      callToOrder: data.minutes.callToOrder || '',
      nextMeetingDate: data.minutes.nextMeetingDate?.split('T')[0] || '',
      closingPrayer: data.minutes.closingPrayer || '',
      status: 'draft',
      mattersArising: matters.length > 0 ? matters : [{ title: '', body: '' }],
      agendas: agendas.length > 0 ? agendas : [{ title: '', discussion: '', decision: '', openQuestion: '', actions: [] }],
      execAttendance: EXEC_ROLES.map(r => {
        const match = (data.attendees || []).find((a: any) => a.role === r.value);
        return {
          role: r.value,
          name: match?.name || '',
          status: match?.category === 'apology' ? 'apology' : match?.category === 'present' ? 'present' : 'absent',
          reason: match?.reason || '',
        };
      }),
      othersPresent: (data.attendees || []).filter((a: any) => a.role === 'guest').map((a: any) => a.name),
      othersName: '',
      actions: (data.actions || []).map((a: any) => ({
        description: a.description,
        assignedRole: a.assignedRole || a.ownerRole || '',
        dueDate: a.dueDate?.split('T')[0] || '',
      })),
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

    const mattersText = (editing.mattersArising || [])
      .filter((m: any) => m.title || m.body)
      .map((m: any, i: number) => `${i + 1}. ${m.title}\n${m.body}`)
      .join('\n\n');

    const agendasText = (editing.agendas || [])
      .filter((a: any) => a.title || a.discussion)
      .map((a: any, i: number) => {
        let block = `${i + 1}. ${a.title}\n${a.discussion}`;
        if (a.decision) block += `\nDecision: ${a.decision}`;
        if (a.openQuestion) block += `\nOpen question / Risk: ${a.openQuestion}`;
        return block;
      })
      .join('\n\n');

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

    const url = editing.id ? `/api/minutes/${editing.id}` : '/api/minutes';
    const method = editing.id ? 'PUT' : 'POST';
    const res = await authFetch(url, {
      method,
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

    // Save agenda items first (to get their IDs), then link actions
    const agendaPayload = (editing.agendas || [])
      .filter((a: any) => a.title || a.discussion)
      .map((a: any) => ({
        heading: a.title,
        discussion: a.discussion,
        resolution: a.decision ? `Decision: ${a.decision}${a.openQuestion ? `\nOpen: ${a.openQuestion}` : ''}` : null,
        outcome: 'noted',
      }));

    let agendaIds: number[] = [];
    if (agendaPayload.length > 0) {
      const agendaRes = await authFetch(`/api/minutes/${id}/agenda`, {
        method: 'POST',
        body: JSON.stringify({ items: agendaPayload }),
      });
      const agendaData = await agendaRes.json();
      agendaIds = agendaData.ids || [];
    }

    // Now save all actions — those with agendaIdx link to the created agenda ID
    const allActions: any[] = [];
    (editing.agendas || []).forEach((agenda: any, idx: number) => {
      (agenda.actions || []).forEach((a: any) => {
        if (a.description) {
          allActions.push({
            description: a.description,
            assignedRole: a.assignedRole || null,
            dueDate: a.dueDate || null,
            agendaItemId: agendaIds[idx] || null,
          });
        }
      });
    });

    // General actions (top-level, not tied to any agenda)
    (editing.actions || []).forEach((a: any) => {
      if (a.description) {
        allActions.push({
          description: a.description,
          assignedRole: a.assignedRole || null,
          dueDate: a.dueDate || null,
          agendaItemId: null,
        });
      }
    });

    if (allActions.length > 0) {
      await authFetch(`/api/minutes/${id}/actions`, {
        method: 'POST',
        body: JSON.stringify({ actions: allActions }),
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

  const addAgenda = () => setEditing({ ...editing, agendas: [...editing.agendas, { title: '', discussion: '', decision: '', openQuestion: '', actions: [] }] });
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

  const addAction = () => setEditing({ ...editing, actions: [...(editing.actions || []), { description: '', assignedRole: '', dueDate: '' }] });
  const updateAction = (idx: number, key: string, value: string) => {
    const updated = [...editing.actions];
    updated[idx] = { ...updated[idx], [key]: value };
    setEditing({ ...editing, actions: updated });
  };
  const removeAction = (idx: number) => setEditing({ ...editing, actions: editing.actions.filter((_: any, i: number) => i !== idx) });

  const meetingTitle = (m: any) => {
    const typeLabel = MEETING_TYPES.find(t => t.value === m.meetingType)?.label || m.meetingType;
    return `${typeLabel} – ${new Date(m.date).toLocaleDateString()}`;
  };

  return (
    <div className="max-w-5xl">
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
                  <th className="p-3 text-right">Actions</th>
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
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {m.status}
                      </span>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-2">
                      {m.status !== 'approved' && canCreate && (
                        <button onClick={() => editExisting(m.id)} className="text-xs bg-yellow-600 text-white px-2 py-1 rounded">
                          Edit
                        </button>
                      )}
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
              <h2 className="text-lg font-bold">{editing.id ? 'Edit Minutes' : 'New Minutes'}</h2>
              <button onClick={() => setEditing(null)} className="text-gray-500 hover:text-red-600 text-2xl">×</button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {/* Header */}
              <section>
                <h3 className="font-bold text-sm mb-2 text-blue-700">Meeting Info</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1">Meeting Title</label>
                    <input value={editing.meetingTitle} onChange={e => updateField('meetingTitle', e.target.value)} placeholder="e.g. Executive Committee Planning Meeting" className="w-full p-2 border rounded text-sm" />
                  </div>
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
                    <input value={editing.venue} onChange={e => updateField('venue', e.target.value)} placeholder="Church Hall / Online" className="w-full p-2 border rounded text-sm" />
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
                    <label className="block text-xs font-semibold mb-1">Chair / Facilitator</label>
                    <input value={editing.presidingName} onChange={e => updateField('presidingName', e.target.value)} placeholder="Name" className="w-full p-2 border rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Minute Taker</label>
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
                          <option value="apology">Absent w/ Apology</option>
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
                  <label className="block text-xs font-semibold mb-1">Others Present (guests, members)</label>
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

              {/* Section 1 — Purpose */}
              <section>
                <h3 className="font-bold text-sm mb-2 text-blue-700">1. Purpose & Recap</h3>
                <textarea value={editing.purposeRecap} onChange={e => updateField('purposeRecap', e.target.value)} placeholder="Why did this meeting take place and what were the main outcomes?" rows={3} className="w-full p-2 border rounded text-sm" />
              </section>

              {/* Section 2 — Previous Minutes */}
              <section>
                <h3 className="font-bold text-sm mb-2 text-blue-700">2. Previous Minutes & Agenda Approval</h3>
                <div className="space-y-2">
                  <input value={editing.previousMinutesDate} onChange={e => updateField('previousMinutesDate', e.target.value)} placeholder="Previous minutes date" className="w-full p-2 border rounded text-sm" />
                  <input value={editing.previousMinutesAdopted} onChange={e => updateField('previousMinutesAdopted', e.target.value)} placeholder="Approved / Amended / N/A" className="w-full p-2 border rounded text-sm" />
                  <input value={editing.agendaApproved} onChange={e => updateField('agendaApproved', e.target.value)} placeholder="Agenda approved as circulated / Amended" className="w-full p-2 border rounded text-sm" />
                </div>
              </section>

              {/* Section 3 — Discussion & Decisions (agenda items with nested actions) */}
              {viewing.agenda && viewing.agenda.length > 0 && (
                <div>
                  <h3 className="font-bold text-base border-b pb-1 mb-2">3. Discussion & Decisions</h3>
                  <div className="ml-3 space-y-4">
                    {viewing.agenda.map((ag: any, idx: number) => {
                      const agendaActions = (viewing.actions || []).filter((a: any) => a.agendaItemId === ag.id);
                      return (
                        <div key={ag.id}>
                          <h4 className="font-semibold text-sm mb-1">{idx + 1}. {ag.heading}</h4>
                          {ag.discussion && (
                            <p className="ml-3 whitespace-pre-wrap text-sm">{ag.discussion}</p>
                          )}
                          {ag.resolution && (
                            <p className="ml-3 whitespace-pre-wrap text-sm mt-1">
                              <strong>Resolution:</strong> {ag.resolution}
                            </p>
                          )}
                          {agendaActions.length > 0 && (
                            <div className="ml-3 mt-2 pl-3 border-l-2 border-blue-400">
                              <p className="text-xs font-semibold mb-1 text-blue-700">Actions from this item:</p>
                              <table className="w-full text-xs border-collapse">
                                <thead>
                                  <tr className="border-y border-gray-300">
                                    <th className="p-1 text-left">Action</th>
                                    <th className="p-1 text-left">Owner</th>
                                    <th className="p-1 text-left">Due</th>
                                    <th className="p-1 text-left">Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {agendaActions.map((a: any) => (
                                    <tr key={a.id} className="border-b border-gray-200">
                                      <td className="p-1">{a.description}</td>
                                      <td className="p-1 capitalize">{a.assignedRole || a.ownerRole || "—"}</td>
                                      <td className="p-1">{a.dueDate ? new Date(a.dueDate).toLocaleDateString() : "—"}</td>
                                      <td className="p-1 capitalize">{a.reviewStatus || a.status}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Section 4 — General Action Items (not tied to any agenda) */}
              {(() => {
                const generalActions = (viewing.actions || []).filter((a: any) => !a.agendaItemId);
                if (generalActions.length === 0) return null;
                return (
                  <div>
                    <h3 className="font-bold text-base border-b pb-1 mb-2">4. General Action Items</h3>
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-y-2 border-black">
                          <th className="p-1 text-left">Action</th>
                          <th className="p-1 text-left">Owner</th>
                          <th className="p-1 text-left">Due</th>
                          <th className="p-1 text-left">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {generalActions.map((a: any) => (
                          <tr key={a.id} className="border-b border-gray-300">
                            <td className="p-1">{a.description}</td>
                            <td className="p-1 capitalize">{a.assignedRole || a.ownerRole || "—"}</td>
                            <td className="p-1">{a.dueDate ? new Date(a.dueDate).toLocaleDateString() : "—"}</td>
                            <td className="p-1 capitalize">{a.reviewStatus || a.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              {/* Status footer */}
              <div className="text-xs text-gray-500 text-center pt-4 border-t print:border-t-2 print:border-black">
                {viewing.minutes.status === 'approved' ? 'APPROVED' : 'DRAFT'}
                {viewing.minutes.approvedAt && ` — Approved ${new Date(viewing.minutes.approvedAt).toLocaleDateString()}`}
              </div>
            </div>

            {/* Action buttons — hidden on print */}
            <div className="flex gap-2 mt-6 pt-4 border-t print:hidden">
              <button onClick={() => setViewing(null)} className="flex-1 bg-gray-200 p-2 rounded">Close</button>
              <button onClick={() => window.print()} className="flex-1 bg-gray-800 text-white p-2 rounded">🖨️ Print / PDF</button>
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
