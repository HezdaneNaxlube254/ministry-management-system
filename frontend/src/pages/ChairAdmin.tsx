import { authFetch } from '../lib/api';
import { useState, useEffect } from 'react';

const ROLE_OPTIONS = [
  { value: 'chair', label: 'Chair' },
  { value: 'vc', label: 'Vice Chair' },
  { value: 'mum', label: 'Mum' },
  { value: 'dad', label: 'Dad' },
  { value: 'os', label: 'OS' },
  { value: 'secretary', label: 'Secretary' },
  { value: 'treasurer', label: 'Treasurer' },
  { value: 'prayer-sec', label: 'Prayer Secretary' },
  { value: 'facilitator', label: 'Facilitator (per school)' },
  { value: 'patron', label: 'Patron' },
];

export function ChairAdmin() {
  const [tab, setTab] = useState('accounts');
  const [accounts, setAccounts] = useState<any[]>([]);
  const [schools, setSchools] = useState<any[]>([]);
  const [pendingTargets, setPendingTargets] = useState<any[]>([]);
  const [passwordRequests, setPasswordRequests] = useState<any[]>([]);
  const [newUsername, setNewUsername] = useState('');
  const [newRole, setNewRole] = useState('facilitator');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolCode, setNewSchoolCode] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAll = () => {
    authFetch('/api/admin/accounts', { credentials: 'include' }).then(r => r.json()).then(d => setAccounts(d.accounts || []));
    authFetch('/api/admin/schools', { credentials: 'include' }).then(r => r.json()).then(d => setSchools(d.schools || []));
    authFetch('/api/admin/targets/pending', { credentials: 'include' }).then(r => r.json()).then(d => setPendingTargets(d.targets || []));
    fetch('/api/password/pending', { headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') } }).then(r => r.json()).then(d => setPasswordRequests(d.requests || []));
  };

  useEffect(() => { loadAll(); }, []);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/accounts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ username: newUsername, role: newRole, displayName: newDisplayName || newUsername }),
    });
    if (res.ok) {
      setNewUsername(''); setNewDisplayName('');
      flash(`Account "${newUsername}" created with default password ministry2026`);
      loadAll();
    } else {
      const err = await res.json(); alert(err.error);
    }
  };

  const handleResetPassword = async (id: number, username: string) => {
    if (!confirm(`Reset ${username}'s password to ministry2026?`)) return;
    const res = await authFetch(`/api/admin/accounts/${id}/reset-password`, { method: 'PUT', credentials: 'include' });
    const data = await res.json();
    flash(data.message);
  };

  const handleToggleAccount = async (id: number) => {
    await authFetch(`/api/admin/accounts/${id}/toggle`, { method: 'PUT', credentials: 'include' });
    loadAll();
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/schools', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ name: newSchoolName, code: newSchoolCode }),
    });
    if (res.ok) {
      const data = await res.json();
      flash(`School "${newSchoolName}" added. Facilitator account "${newSchoolCode}" created with password ministry2026.`);
      setNewSchoolName(''); setNewSchoolCode('');
      loadAll();
    } else {
      const err = await res.json(); alert(err.error);
    }
  };

  const handleToggleSchool = async (id: number, name: string) => {
    await authFetch(`/api/admin/schools/${id}/toggle`, { method: 'PUT', credentials: 'include' });
    loadAll();
  };

  const handleApprove = async (id: number) => {
    await authFetch(`/api/admin/targets/${id}/approve`, { method: 'PUT', credentials: 'include' });
    loadAll();
  };

  const handleApprovePasswordReset = async (id: number) => {
    await fetch(`/api/password/${id}/approve`, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
    });
    loadAll();
  };

  const handleRejectPasswordReset = async (id: number) => {
    await fetch(`/api/password/${id}/reject`, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
    });
    loadAll();
  };

  const handleReject = async (id: number) => {
    await authFetch(`/api/admin/targets/${id}/reject`, { method: 'PUT', credentials: 'include' });
    loadAll();
  };

  return (
    <div className="bg-white p-4 md:p-6 rounded-lg shadow">
      {feedback && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-800 rounded">
          {feedback}
        </div>
      )}

      <div className="flex gap-2 mb-6 border-b overflow-x-auto">
        {['accounts', 'schools', 'targets', 'password-requests'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 font-medium whitespace-nowrap ${tab === t ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500'}`}>
            {t === 'password-requests' ? 'Password Requests' : t.charAt(0).toUpperCase() + t.slice(1)}
            {t === 'targets' && pendingTargets.length > 0 && (
              <span className="ml-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{pendingTargets.length}</span>
            )}
            {t === 'password-requests' && passwordRequests.length > 0 && (
              <span className="ml-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{passwordRequests.length}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'accounts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-bold mb-3">Create Account</h3>
            <form onSubmit={handleCreateAccount} className="space-y-3 bg-gray-50 p-4 rounded">
              <input value={newUsername} onChange={e => setNewUsername(e.target.value)} placeholder="Username" required className="w-full p-2 border rounded" />
              <input value={newDisplayName} onChange={e => setNewDisplayName(e.target.value)} placeholder="Display Name (optional)" className="w-full p-2 border rounded" />
              <select value={newRole} onChange={e => setNewRole(e.target.value)} className="w-full p-2 border rounded">
                {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
              <button type="submit" className="w-full bg-blue-600 text-white p-2 rounded">Create (default password: ministry2026)</button>
              <p className="text-xs text-gray-500">For facilitators, use the Schools tab — it creates both the school and its login automatically.</p>
            </form>
          </div>
          <div>
            <h3 className="font-bold mb-3">All Accounts ({accounts.length})</h3>
            <div className="max-h-96 overflow-auto border rounded">
              <table className="w-full text-sm min-w-[500px]">
                <thead className="bg-gray-100 sticky top-0">
                  <tr>
                    <th className="p-2 text-left">Username</th>
                    <th className="p-2 text-left">Role</th>
                    <th className="p-2 text-left">Status</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map(a => (
                    <tr key={a.id} className="border-t">
                      <td className="p-2 font-mono">{a.username}</td>
                      <td className="p-2">{ROLE_OPTIONS.find(r => r.value === a.role)?.label || a.role}</td>
                      <td className="p-2">
                        <span className={a.isActive ? 'text-green-600' : 'text-red-600'}>
                          ● {a.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="p-2 text-right space-x-2 whitespace-nowrap">
                        <button onClick={() => handleResetPassword(a.id, a.username)} className="text-xs bg-yellow-200 px-2 py-1 rounded">Reset</button>
                        <button onClick={() => handleToggleAccount(a.id)} className="text-xs bg-gray-200 px-2 py-1 rounded">{a.isActive ? 'Off' : 'On'}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'schools' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-bold mb-3">Add School</h3>
            <form onSubmit={handleCreateSchool} className="space-y-3 bg-gray-50 p-4 rounded">
              <input value={newSchoolName} onChange={e => setNewSchoolName(e.target.value)} placeholder="School Name" required className="w-full p-2 border rounded" />
              <input value={newSchoolCode} onChange={e => setNewSchoolCode(e.target.value)} placeholder="Login Code (e.g. kamulu-sec)" required className="w-full p-2 border rounded" />
              <button type="submit" className="w-full bg-blue-600 text-white p-2 rounded">Add School + Facilitator Login</button>
              <p className="text-xs text-gray-500">This also creates the school's facilitator account (username = code, password = ministry2026).</p>
            </form>
          </div>
          <div>
            <h3 className="font-bold mb-3">All Schools ({schools.length})</h3>
            <ul className="border rounded divide-y max-h-96 overflow-auto">
              {schools.map(s => (
                <li key={s.id} className="p-2 flex justify-between items-center text-sm">
                  <div>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-xs text-gray-500 font-mono">{s.code}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={s.isActive ? 'text-green-600 text-xs' : 'text-red-600 text-xs'}>
                      ● {s.isActive ? 'Active' : 'Inactive'}
                    </span>
                    <button onClick={() => handleToggleSchool(s.id, s.name)} className="text-xs bg-gray-200 px-2 py-1 rounded">
                      {s.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === 'targets' && (
        <div>
          <h3 className="font-bold mb-3">Pending Target Approvals ({pendingTargets.length})</h3>
          {pendingTargets.length === 0 ? (
            <p className="text-gray-500">No pending approvals.</p>
          ) : (
            <div className="overflow-auto">
              <table className="w-full text-sm border min-w-[600px]">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="p-2 text-left">Account</th>
                    <th className="p-2 text-left">Metric</th>
                    <th className="p-2 text-left">Target</th>
                    <th className="p-2 text-left">Submitted</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {pendingTargets.map(t => {
                    const owner = accounts.find(a => a.id === t.accountId);
                    return (
                      <tr key={t.id} className="border-t">
                        <td className="p-2">{owner ? owner.username : `#${t.accountId}`}</td>
                        <td className="p-2">{t.metricName}</td>
                        <td className="p-2 font-bold">{t.targetValue}</td>
                        <td className="p-2 text-gray-500">{new Date(t.createdAt).toLocaleDateString()}</td>
                        <td className="p-2 text-right space-x-2 whitespace-nowrap">
                          <button onClick={() => handleApprove(t.id)} className="bg-green-600 text-white text-xs px-2 py-1 rounded">Approve</button>
                          <button onClick={() => handleReject(t.id)} className="bg-red-600 text-white text-xs px-2 py-1 rounded">Reject</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'password-requests' && (
        <div>
          <h3 className="font-bold mb-3">Pending Password Reset Requests ({passwordRequests.length})</h3>
          {passwordRequests.length === 0 ? (
            <p className="text-gray-500">No pending password reset requests.</p>
          ) : (
            <div className="overflow-auto">
              <table className="w-full text-sm border min-w-[600px]">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="p-2 text-left">Username</th>
                    <th className="p-2 text-left">Role</th>
                    <th className="p-2 text-left">Requested</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {passwordRequests.map(r => (
                    <tr key={r.id} className="border-t">
                      <td className="p-2 font-mono">{r.username}</td>
                      <td className="p-2">{r.role}</td>
                      <td className="p-2 text-gray-500">{new Date(r.requestedAt).toLocaleString()}</td>
                      <td className="p-2 text-right space-x-2 whitespace-nowrap">
                        <button onClick={() => handleApprovePasswordReset(r.id)} className="bg-green-600 text-white text-xs px-2 py-1 rounded">
                          Approve (reset to ministry2026)
                        </button>
                        <button onClick={() => handleRejectPasswordReset(r.id)} className="bg-red-600 text-white text-xs px-2 py-1 rounded">
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'password-requests' && (
        <div>
          <h3 className="font-bold mb-3">Pending Password Reset Requests ({passwordRequests.length})</h3>
          {passwordRequests.length === 0 ? (
            <p className="text-gray-500">No pending password reset requests.</p>
          ) : (
            <div className="overflow-auto">
              <table className="w-full text-sm border min-w-[600px]">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="p-2 text-left">Username</th>
                    <th className="p-2 text-left">Role</th>
                    <th className="p-2 text-left">Requested</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {passwordRequests.map((r: any) => (
                    <tr key={r.id} className="border-t">
                      <td className="p-2 font-mono">{r.username}</td>
                      <td className="p-2">{r.role}</td>
                      <td className="p-2 text-gray-500">{new Date(r.requestedAt).toLocaleString()}</td>
                      <td className="p-2 text-right space-x-2 whitespace-nowrap">
                        <button onClick={() => handleApprovePasswordReset(r.id)} className="bg-green-600 text-white text-xs px-2 py-1 rounded">
                          Approve
                        </button>
                        <button onClick={() => handleRejectPasswordReset(r.id)} className="bg-red-600 text-white text-xs px-2 py-1 rounded">
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
