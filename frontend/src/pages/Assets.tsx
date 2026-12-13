import { useState, useEffect } from 'react';
import { authFetch, authJson } from '../lib/api';

interface Asset {
  id: number;
  name: string;
  quantity: number;
  condition: string;
  location: string | null;
  notes: string | null;
}

export function Assets() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Asset | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    authJson<{ assets: Asset[] }>('/api/assets')
      .then(d => setAssets(d.assets || []))
      .catch(() => setAssets([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);
    
    const payload = {
      name: data.get('name'),
      quantity: Number(data.get('quantity')),
      condition: data.get('condition'),
      location: data.get('location'),
      notes: data.get('notes'),
    };

    const url = editing ? `/api/assets/${editing.id}` : '/api/assets';
    const method = editing ? 'PUT' : 'POST';

    const res = await authFetch(url, {
      method,
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      setShowForm(false);
      setEditing(null);
      load();
    } else {
      alert('Failed to save asset');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this asset?')) return;
    const res = await authFetch(`/api/assets/${id}`, { method: 'DELETE' });
    if (res.ok) load();
  };

  return (
    <div className="max-w-4xl">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold">Ministry Assets</h2>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="bg-blue-600 text-white px-4 py-2 rounded shadow text-sm">
          + Add Asset
        </button>
      </div>

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : assets.length === 0 ? (
        <div className="bg-white p-8 rounded shadow text-center text-gray-500">
          No assets recorded yet.
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-3 font-semibold text-gray-600">Asset Name</th>
                <th className="p-3 font-semibold text-gray-600">Qty</th>
                <th className="p-3 font-semibold text-gray-600">Condition</th>
                <th className="p-3 font-semibold text-gray-600">Location</th>
                <th className="p-3 text-right font-semibold text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {assets.map(a => (
                <tr key={a.id} className="hover:bg-gray-50">
                  <td className="p-3 font-medium">{a.name}</td>
                  <td className="p-3">{a.quantity}</td>
                  <td className="p-3 capitalize">{a.condition}</td>
                  <td className="p-3 text-gray-500">{a.location || '-'}</td>
                  <td className="p-3 text-right space-x-2">
                    <button onClick={() => { setEditing(a); setShowForm(true); }} className="text-blue-600 hover:underline">Edit</button>
                    <button onClick={() => handleDelete(a.id)} className="text-red-600 hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-4">{editing ? 'Edit Asset' : 'Add Asset'}</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <input name="name" defaultValue={editing?.name} required placeholder="Asset Name (e.g., Keyboard)" className="w-full p-2 border rounded text-sm" />
              <input name="quantity" type="number" min="1" defaultValue={editing?.quantity || 1} required placeholder="Quantity" className="w-full p-2 border rounded text-sm" />
              <select name="condition" defaultValue={editing?.condition || 'good'} className="w-full p-2 border rounded text-sm">
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="broken">Broken / Needs Repair</option>
              </select>
              <input name="location" defaultValue={editing?.location || ''} placeholder="Location (e.g., Main Office)" className="w-full p-2 border rounded text-sm" />
              <textarea name="notes" defaultValue={editing?.notes || ''} placeholder="Notes (optional)" className="w-full p-2 border rounded text-sm" rows={2} />
              
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 bg-gray-200 p-2 rounded">Cancel</button>
                <button type="submit" className="flex-1 bg-blue-600 text-white p-2 rounded">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
