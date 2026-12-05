import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { authJson } from '../lib/api';

export function People() {
  const [people, setPeople] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authJson<{ results: any[] }>('/api/people/search?q=')
      .then(d => setPeople(d.results || []))
      .catch(() => setPeople([]))
      .finally(() => setLoading(false));
  }, []);

  const handleWhatsApp = (phone: string, name: string) => {
    if (!phone) return alert('No phone number saved for ' + name);
    window.open(`https://wa.me/${phone.replace(/[^0-9]/g, '')}`, '_blank');
  };

  if (loading) return <div className="text-center p-8 text-gray-500">Loading members...</div>;

  return (
    <div className="bg-white p-4 md:p-6 rounded-lg shadow">
      <h2 className="text-xl font-bold mb-4">Member Registry ({people.length})</h2>
      <div className="overflow-auto">
        <table className="w-full text-left border-collapse min-w-[600px]">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="p-2">Name</th>
              <th className="p-2">Phone</th>
              <th className="p-2">Joined</th>
              <th className="p-2 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {people.map(p => (
              <tr key={p.id} className="border-b hover:bg-gray-50">
                <td className="p-2 font-medium"><Link to={`/admin/people/${p.id}`} className="text-blue-600 hover:underline">{p.fullName}</Link></td>
                <td className="p-2 text-sm text-gray-500">{p.phone || '-'}</td>
                <td className="p-2 text-sm text-gray-500">{new Date(p.joinedAt).toLocaleDateString()}</td>
                <td className="p-2 text-center">
                  <button onClick={() => handleWhatsApp(p.phone, p.fullName)} className="p-2 bg-green-500 rounded-full hover:bg-green-600 text-white inline-flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                      <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.102-.069-.285-.09-.649-.207-1.109-.402-1.954-.844-3.223-2.801-3.319-2.93-.096-.13-.789-1.048-.789-2.003 0-.955.5-1.424.677-1.622.177-.198.387-.246.517-.246.13 0 .26.002.371.007.117.005.273-.044.427.328.159.385.544 1.332.592 1.429.048.097.08.21.015.339-.066.13-.099.21-.198.328-.099.118-.208.265-.297.354-.099.099-.203.207-.087.405.117.198.517.86 1.111 1.393.763.682 1.408.893 1.605.992.198.099.315.083.43-.05.117-.132.5-.578.633-.775.133-.197.267-.165.45-.099.183.066 1.16.548 1.36.648.198.099.33.148.377.23.048.082.048.478-.096.883z"/>
                    </svg>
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
    </div>
  );
}
