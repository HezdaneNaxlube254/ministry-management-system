import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';

interface CalendarItem {
  id: number;
  date: string;
  title: string | null;
  subtitle: string | null;
  kind: string;
  color: string;
  type?: string;
  schoolName?: string | null;
}

const COLOR_CLASSES: Record<string, string> = {
  purple: 'bg-purple-500 text-white',
  indigo: 'bg-indigo-500 text-white',
  pink: 'bg-pink-500 text-white',
  emerald: 'bg-emerald-500 text-white',
  orange: 'bg-orange-500 text-white',
  blue: 'bg-blue-500 text-white',
};

export function MinistryCalendar() {
  const role = localStorage.getItem('userRole') || '';
  const isExec = ['chair', 'mum', 'vc', 'dad', 'secretary', 'treasurer', 'os', 'prayer-sec'].includes(role);

  const [monthOffset, setMonthOffset] = useState(0);
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Add menu state
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [addFormType, setAddFormType] = useState<'monday' | 'prayer' | 'bonding' | 'fellowship' | null>(null);
  
  const [editingItem, setEditingItem] = useState<CalendarItem | null>(null);

  const baseDate = new Date();
  baseDate.setMonth(baseDate.getMonth() + monthOffset);
  baseDate.setDate(1);
  const monthStart = new Date(baseDate);
  const monthEnd = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0, 23, 59, 59);

  const load = () => {
    setLoading(true);
    const url = `/api/calendar-unified?start=${monthStart.toISOString()}&end=${monthEnd.toISOString()}`;
    authJson<{ items: CalendarItem[] }>(url)
      .then(d => setItems(d.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [monthOffset]);

  const itemsByDay: Record<number, CalendarItem[]> = {};
  items.forEach(item => {
    const localDateStr = new Date(item.date).toLocaleDateString('en-CA');
    const [year, month, day] = localDateStr.split('-').map(Number);
    
    if (month - 1 === monthStart.getMonth() && year === monthStart.getFullYear()) {
      if (!itemsByDay[day]) itemsByDay[day] = [];
      itemsByDay[day].push(item);
    }
  });

  const handleAddMonday = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);
    const res = await authFetch('/api/calendar', {
      method: 'POST',
      body: JSON.stringify({
        date: data.get('date'),
        topic: data.get('topic'),
        speaker: data.get('speaker'),
        standbySpeaker: data.get('standbySpeaker') || null,
      }),
    });
    if (res.ok) {
      form.reset();
      setAddFormType(null);
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      alert('Failed: ' + (err.error || 'Unknown'));
    }
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);
    const res = await authFetch('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        type: addFormType,
        date: data.get('date'),
        title: data.get('title'),
        venue: data.get('venue') || null,
        notes: data.get('notes') || null,
      }),
    });
    if (res.ok) {
      form.reset();
      setAddFormType(null);
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      alert('Failed: ' + (err.error || 'Unknown'));
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);
    
    if (editingItem.kind === 'Monday Session') {
      const res = await authFetch(`/api/calendar/${editingItem.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          date: data.get('date'),
          topic: data.get('title'),
          speaker: data.get('subtitle'),
        }),
      });
      if (res.ok) {
        setEditingItem(null);
        load();
      } else {
        alert('Failed to update');
      }
    } else {
      alert('Editing for ' + editingItem.kind + ' is not yet supported via this modal.');
    }
  };

  const handleDelete = async () => {
    if (!editingItem) return;
    if (!confirm('Are you sure you want to delete this?')) return;
    
    const res = await authFetch(`/api/calendar/${editingItem.id}`, { method: 'DELETE' });
    if (res.ok) {
      setEditingItem(null);
      load();
    } else {
      alert('Failed to delete');
    }
  };

  const daysInMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
  const firstDayOfWeek = monthStart.getDay();
  const monthName = monthStart.toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <div className="max-w-6xl">
      <div className="flex justify-between items-center mb-6 flex-wrap gap-2">
        <h2 className="text-xl font-bold">Ministry Calendar</h2>
        <div className="flex items-center gap-2">
          <button onClick={() => setMonthOffset(monthOffset - 1)} className="bg-gray-200 px-3 py-1 rounded text-sm">← Prev</button>
          <span className="font-semibold px-3">{monthName}</span>
          <button onClick={() => setMonthOffset(monthOffset + 1)} className="bg-gray-200 px-3 py-1 rounded text-sm">Next →</button>
          
          {isExec && (
            <div className="relative ml-2">
              <button onClick={() => setShowAddMenu(!showAddMenu)} className="bg-blue-600 text-white px-3 py-1 rounded text-sm font-medium">
                + Add ▾
              </button>
              {showAddMenu && (
                <div className="absolute right-0 mt-1 bg-white border rounded shadow-lg z-20 min-w-[160px]">
                  <button onClick={() => { setAddFormType('monday'); setShowAddMenu(false); }} className="block w-full text-left px-3 py-2 hover:bg-gray-100 text-sm">Monday Session</button>
                  <button onClick={() => { setAddFormType('prayer'); setShowAddMenu(false); }} className="block w-full text-left px-3 py-2 hover:bg-gray-100 text-sm">Prayer Event</button>
                  <button onClick={() => { setAddFormType('bonding'); setShowAddMenu(false); }} className="block w-full text-left px-3 py-2 hover:bg-gray-100 text-sm">Bonding Event</button>
                  <button onClick={() => { setAddFormType('fellowship'); setShowAddMenu(false); }} className="block w-full text-left px-3 py-2 hover:bg-gray-100 text-sm">Fellowship</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <p className="text-gray-500 text-center p-6">Loading...</p>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="grid grid-cols-7 bg-gray-100 border-b">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="p-2 text-xs font-semibold text-center text-gray-600">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="border-r border-b min-h-[100px] bg-gray-50" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayItems = itemsByDay[day] || [];
              const date = new Date(monthStart.getFullYear(), monthStart.getMonth(), day);
              const isToday = date.toDateString() === new Date().toDateString();

              return (
                <div key={day} className={`border-r border-b min-h-[100px] p-1 ${isToday ? 'bg-yellow-50' : ''}`}>
                  <div className={`text-xs font-bold mb-1 ${isToday ? 'text-blue-600' : 'text-gray-700'}`}>{day}</div>
                  <div className="space-y-0.5">
                    {dayItems.map((item, idx) => (
                      <div
                        key={`${item.id}-${idx}`}
                        onClick={() => setEditingItem(item)}
                        className={`text-[9px] px-1 py-0.5 rounded ${COLOR_CLASSES[item.color] || 'bg-gray-500 text-white'} truncate cursor-pointer hover:opacity-80`}
                        title={`${item.kind}: ${item.title || ''}${item.subtitle ? ' — ' + item.subtitle : ''}`}
                      >
                        {item.kind === 'Ministration'
                          ? `📍 ${item.schoolName?.split(' ')[0] || item.title || 'Ministration'}`
                          : (item.title || item.kind)}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-4 flex gap-3 flex-wrap text-xs">
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-purple-500"></span> Monday Session</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-indigo-500"></span> Prayer</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-pink-500"></span> Bonding</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-500"></span> Fellowship</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-orange-500"></span> Weekend Challenge</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-500"></span> Ministration</span>
      </div>

      {/* Add / Edit Monday Session Modal */}
      {addFormType === 'monday' && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-4">Add Monday Session</h3>
            <form onSubmit={handleAddMonday} className="space-y-3">
              <input name="date" type="date" required className="w-full p-2 border rounded text-sm" />
              <input name="topic" required placeholder="Topic" className="w-full p-2 border rounded text-sm" />
              <input name="speaker" required placeholder="Speaker" className="w-full p-2 border rounded text-sm" />
              <input name="standbySpeaker" placeholder="Standby speaker (optional)" className="w-full p-2 border rounded text-sm" />
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setAddFormType(null)} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
                <button type="submit" className="flex-1 bg-blue-600 text-white p-2 rounded">Add Session</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Event Modal (Prayer/Bonding/Fellowship) */}
      {addFormType && addFormType !== 'monday' && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-4 capitalize">Add {addFormType} Event</h3>
            <form onSubmit={handleAddEvent} className="space-y-3">
              <input name="date" type="date" required className="w-full p-2 border rounded text-sm" />
              <input name="title" required placeholder="Event Title" className="w-full p-2 border rounded text-sm" />
              <input name="venue" placeholder="Venue (optional)" className="w-full p-2 border rounded text-sm" />
              <textarea name="notes" placeholder="Notes (optional)" rows={2} className="w-full p-2 border rounded text-sm" />
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setAddFormType(null)} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
                <button type="submit" className="flex-1 bg-blue-600 text-white p-2 rounded">Add Event</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Delete Modal */}
      {editingItem && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-4">Edit {editingItem.kind}</h3>
            <form onSubmit={handleEditSubmit} className="space-y-3">
              {editingItem.kind === 'Monday Session' ? (
                <>
                  <input name="date" type="date" defaultValue={editingItem.date.split('T')[0]} required className="w-full p-2 border rounded" />
                  <input name="title" defaultValue={editingItem.title || ''} required placeholder="Topic" className="w-full p-2 border rounded" />
                  <input name="subtitle" defaultValue={editingItem.subtitle || ''} required placeholder="Speaker" className="w-full p-2 border rounded" />
                </>
              ) : (
                <p className="text-sm text-gray-600">This is a <strong>{editingItem.kind}</strong>: {editingItem.title}. <br/><br/>Editing is not supported for this item type yet.</p>
              )}
              
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setEditingItem(null)} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
                {editingItem.kind === 'Monday Session' && (
                  <button type="submit" className="flex-1 bg-blue-600 text-white p-2 rounded">Save Changes</button>
                )}
              </div>
              
              {role === 'chair' && (
                <button type="button" onClick={handleDelete} className="w-full bg-red-100 text-red-600 p-2 rounded mt-2 font-medium hover:bg-red-200">
                  Delete Item
                </button>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
