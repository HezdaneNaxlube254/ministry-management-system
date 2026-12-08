import { useState, useEffect } from 'react';

interface Person {
  id: number;
  memberNumber?: string;
  fullName: string;
  phone?: string;
}

interface PersonPickerProps {
  onSelect: (p: Person) => void;
  label: string;
}

export function PersonPicker({ onSelect, label }: PersonPickerProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Person[]>([]);
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [newPhone, setNewPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!query || query.length < 2) {
      setResults([]);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/people/search?q=${encodeURIComponent(query)}`, {
          headers: {
            'Authorization': 'Bearer ' + localStorage.getItem('token'),
          },
        });

        if (!res.ok) {
          // Non-200 response — try to parse error, but don't crash
          const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
          setError(err.error || `Failed: ${res.status}`);
          setResults([]);
          return;
        }

        const data = await res.json();
        // Safely handle response shape — data.results might be undefined
        const list = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
        setResults(list);
      } catch (err: any) {
        setError(err.message || 'Search failed');
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [query]);

  const handleAddNew = async (force: boolean) => {
    setWarning(null);
    setError(null);
    try {
      const res = await fetch('/api/people/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + localStorage.getItem('token'),
        },
        body: JSON.stringify({ fullName: query, phone: newPhone || null, force }),
      });

      if (res.status === 409) {
        const data = await res.json();
        setWarning(data.warning || 'Similar name found');
        return;
      }

      if (res.ok) {
        const data = await res.json();
        if (data.person) {
          onSelect(data.person);
          setQuery('');
          setResults([]);
          setNewPhone('');
        }
      } else {
        const err = await res.json().catch(() => ({ error: 'Failed to create' }));
        setError(err.error || 'Failed to create person');
      }
    } catch (err: any) {
      setError(err.message || 'Create failed');
    }
  };

  return (
    <div className="w-full">
      {label && <label className="block text-sm font-semibold text-gray-700 mb-2">{label}</label>}

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search registry by name..."
        className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
      />

      {loading && <p className="text-sm text-gray-500 mt-1">Searching...</p>}

      {error && (
        <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
          {error}
        </div>
      )}

      {!warning && !loading && !error && results.length > 0 && (
        <ul className="mt-2 divide-y divide-gray-200 border border-gray-200 rounded-md max-h-48 overflow-y-auto bg-white">
          {results.map((p) => (
            <li
              key={p.id}
              onClick={() => {
                onSelect(p);
                setQuery('');
                setResults([]);
              }}
              className="p-2 hover:bg-blue-50 cursor-pointer text-sm flex justify-between items-center"
            >
              <div className="flex items-center gap-2">
                {p.memberNumber && (
                  <span className="bg-blue-100 text-blue-700 text-xs px-1.5 py-0.5 rounded font-mono">{p.memberNumber}</span>
                )}
                <span>{p.fullName}</span>
              </div>
              <span className="text-gray-400 text-xs">{p.phone || 'No phone'}</span>
            </li>
          ))}
        </ul>
      )}

      {query.length >= 2 && !loading && !warning && !error && results.length === 0 && (
        <div className="mt-2 p-3 bg-gray-50 border rounded-md">
          <p className="text-sm text-gray-600 mb-2">No matches found. Register new person?</p>
          <input
            type="tel"
            placeholder="Phone (optional, e.g. 254712345678)"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            className="w-full p-2 border rounded text-sm mb-2"
          />
          <button
            onClick={() => handleAddNew(false)}
            className="w-full bg-blue-600 text-white py-1.5 text-sm rounded hover:bg-blue-700"
          >
            + Register "{query}"
          </button>
        </div>
      )}

      {warning && (
        <div className="mt-2 p-3 bg-yellow-50 border border-yellow-200 rounded">
          <p className="text-sm text-yellow-800 font-semibold mb-2">⚠️ {warning}</p>
          <p className="text-xs text-gray-600 mb-2">Are you sure this is a different person?</p>
          <div className="flex gap-2">
            <button
              onClick={() => setWarning(null)}
              className="flex-1 bg-gray-200 py-1 rounded text-sm"
            >
              No, let me check
            </button>
            <button
              onClick={() => handleAddNew(true)}
              className="flex-1 bg-yellow-600 text-white py-1 rounded text-sm"
            >
              Yes, add anyway
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
