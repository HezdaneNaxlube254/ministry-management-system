import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { authJson } from '../lib/api';

export function People() {
  const [people, setPeople] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const role = localStorage.getItem('userRole') || '';
  const isExec = ['chair', 'patron', 'mum', 'dad', 'os', 'secretary', 'treasurer', 'prayer-sec'].includes(role);
  const [showRegister, setShowRegister] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [registerError, setRegisterError] = useState('');
  const [registering, setRegistering] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [memberType, setMemberType] = useState('new');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [filterMemberType, setFilterMemberType] = useState('all');
  const [filterYear, setFilterYear] = useState('all');

  useEffect(() => {
    authJson<{ results: any[] }>('/api/people/search?q=')
      .then(d => setPeople(d.results || []))
      .catch(() => setPeople([]))
      .finally(() => setLoading(false));
  }, []);

  const handleRegister = async (force: boolean) => {
    if (!newName.trim()) { setRegisterError('Name is required'); return; }
    setRegistering(true);
    setRegisterError('');
    setDuplicateWarning(null);

    try {
      const res = await fetch('/api/people/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + localStorage.getItem('token'),
        },
        body: JSON.stringify({ fullName: newName.trim(), phone: newPhone.trim() || null, memberType, yearOfStudy, force }),
      });

      if (res.status === 409) {
        const data = await res.json();
        setDuplicateWarning(data.warning || 'Similar name found');
      } else if (res.ok) {
        setShowRegister(false);
        setNewName('');
        setNewPhone('');
        setDuplicateWarning(null);
        window.location.reload();
      } else {
        const err = await res.json();
        setRegisterError(err.error || 'Failed to register');
      }
    } finally {
      setRegistering(false);
    }
  };

  const handleRemove = async (id: number, name: string) => {
    const reason = prompt(`Reason for removing ${name}?`);
    if (!reason) return;
    const res = await fetch(`/api/people/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('token') },
      body: JSON.stringify({ reason }),
    });
    if (res.ok) {
      setPeople(people.filter((p: any) => p.id !== id));
    } else {
      alert("Remove failed");
    }
  };

  const handleWhatsApp = (phone: string, name: string) => {
    if (!phone) return alert('No phone number saved for ' + name);
    window.open(`https://wa.me/${phone.replace(/[^0-9]/g, '')}`, '_blank');
  };

  if (loading) return <div className="text-center p-8 text-gray-500">Loading members...</div>;

  return (
    <div className="bg-white p-4 md:p-6 rounded-lg shadow">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Member Registry ({people.length})</h2>
        {isExec && (
          <button onClick={() => setShowRegister(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded text-sm font-medium">
            + Register Member
          </button>
        )}
      </div>

      <div className="flex gap-2 mb-3 flex-wrap">
        <select value={filterMemberType} onChange={(e) => setFilterMemberType(e.target.value)} className="p-1 border rounded text-xs">
          <option value="all">All Members</option>
          <option value="new">New Members</option>
          <option value="existing">Existing Members</option>
        </select>
        <select value={filterYear} onChange={(e) => setFilterYear(e.target.value)} className="p-1 border rounded text-xs">
          <option value="all">All Years</option>
          <option value="1">Year 1</option>
          <option value="2">Year 2</option>
          <option value="3">Year 3</option>
          <option value="4">Year 4</option>
          <option value="5">Year 5</option>
          <option value="6">Year 6</option>
        </select>
      </div>
      <div className="overflow-auto">
        <table className="w-full text-left border-collapse min-w-[600px]">
          <thead>
            <tr className="border-b bg-gray-50">
	      <th className="p-2 w-12">#</th>
              <th className="p-2">Name</th>
              <th className="p-2">Phone</th>
              <th className="p-2">Joined</th>
              <th className="p-2 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {people.filter(p => { if (filterMemberType !== 'all' && p.memberType !== filterMemberType) return false; if (filterYear !== 'all' && p.yearOfStudy !== filterYear) return false; return true; }).map((p, idx) => (
              <tr key={p.id} className="border-b hover:bg-gray-50">
                <td className="p-2 text-sm text-gray-400">{idx + 1}</td>
                <td className="p-2 font-medium"><Link to={`/admin/people/${p.id}`} className="text-blue-600 hover:underline">{p.fullName}</Link></td>
                <td className="p-2 text-sm text-gray-500">{p.phone || '-'}</td>
                <td className="p-2 text-sm text-gray-500">{new Date(p.joinedAt).toLocaleDateString()}</td>
                <td className="p-2 text-center">
                  <button onClick={() => handleWhatsApp(p.phone, p.fullName)} className="p-2 bg-green-500 rounded-full hover:bg-green-600 text-white inline-flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                      <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.102-.069-.285-.09-.649-.207-1.109-.402-1.954-.844-3.223-2.801-3.319-2.93-.096-.13-.789-1.048-.789-2.003 0-.955.5-1.424.677-1.622.177-.198.387-.246.517-.246.13 0 .26.002.371.007.117.005.273-.044.427.328.159.385.544 1.332.592 1.429.048.097.08.21.015.339-.066.13-.099.21-.198.328-.099.118-.208.265-.297.354-.099.099-.203.207-.087.405.117.198.517.86 1.111 1.393.763.682 1.408.893 1.605.992.198.099.315.083.43-.05.117-.132.5-.578.633-.775.133-.197.267-.165.45-.099.183.066 1.16.548 1.36.648.198.099.33.148.377.23.048.082.048.478-.096.883z"/>
                    </svg>
                  </button>
                  <button onClick={() => handleRemove(p.id, p.fullName)} className="ml-1 p-2 bg-red-500 hover:bg-red-600 text-white rounded text-xs" title="Remove member">
                    ×
                  </button>
                </td>
              </tr>
            ))}
            {people.length === 0 && (
              <tr><td colSpan={4} className="p-6 text-center text-gray-500">No members registered yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showRegister && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-4">Register New Member</h3>

            {registerError && <div className="bg-red-50 text-red-700 p-2 rounded mb-3 text-sm">{registerError}</div>}
            {duplicateWarning && (
              <div className="bg-yellow-50 border border-yellow-200 p-3 rounded mb-3 text-sm">
                <p className="text-yellow-800">⚠️ {duplicateWarning}</p>
                <p className="text-xs text-gray-600 mt-1">Is this a different person?</p>
                <div className="flex gap-2 mt-2">
                  <button type="button" onClick={() => setDuplicateWarning(null)} className="flex-1 bg-gray-200 text-xs p-1 rounded">No, let me check</button>
                  <button type="button" onClick={() => handleRegister(true)} className="flex-1 bg-yellow-600 text-white text-xs p-1 rounded">Yes, add anyway</button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name *</label>
                <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. John Mwangi" className="w-full p-2 border rounded text-sm" autoFocus />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Phone (optional)</label>
                <input type="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="e.g. 254712345678" className="w-full p-2 border rounded text-sm" />
                <p className="text-xs text-gray-500 mt-1">Format: 254XXXXXXXXX (no + or spaces)</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Member Type</label>
                <select value={memberType} onChange={(e) => setMemberType(e.target.value)} className="w-full p-2 border rounded text-sm">
                  <option value="new">New Member</option>
                  <option value="existing">Existing Member</option>
                </select>
              </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Year of Study</label>
                  <select value={yearOfStudy} onChange={(e) => setYearOfStudy(e.target.value)} className="w-full p-2 border rounded text-sm">
                    <option value="">Select year...</option>
                    <option value="1">Year 1</option>
                    <option value="2">Year 2</option>
                    <option value="3">Year 3</option>
                    <option value="4">Year 4</option>
                    <option value="5">Year 5</option>
                    <option value="6">Year 6</option>
                  </select>
                </div>
            </div>

            <div className="flex gap-2 mt-4">
              <button onClick={() => { setShowRegister(false); setNewName(''); setNewPhone(''); setMemberType('new'); setYearOfStudy(''); setDuplicateWarning(null); }} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
              <button onClick={() => handleRegister(false)} disabled={registering} className="flex-1 bg-blue-600 text-white p-2 rounded disabled:bg-gray-400">
                {registering ? 'Registering...' : 'Register'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
