import { useState } from 'react';
import { Link } from 'react-router-dom';

export function ForgotPassword() {
  const [username, setUsername] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/password/request-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });

      const data = await res.json();

      if (res.ok) {
        setSubmitted(true);
        setMessage(data.message || 'Your request has been submitted.');
      } else {
        setError(data.error || 'Failed to submit request');
      }
    } catch (err: any) {
      setError(err.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm mx-4 text-center">
          <div className="text-5xl mb-4">✓</div>
          <h1 className="text-xl font-bold mb-2">Request Submitted</h1>
          <p className="text-gray-600 mb-6 text-sm">{message}</p>
          <p className="text-sm text-gray-500 mb-6">
            The Chair will approve your reset. Once approved, log in with the default password <strong>ministry2026</strong> and you'll be prompted to change it.
          </p>
          <Link to="/login" className="block w-full bg-blue-600 text-white p-3 rounded font-bold hover:bg-blue-700">
            Back to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm mx-4">
        <h1 className="text-xl font-bold mb-2 text-center">Forgot Password?</h1>
        <p className="text-sm text-gray-600 mb-6 text-center">
          Enter your username. The Chair will approve your reset request.
        </p>

        {error && <div className="bg-red-50 text-red-700 p-3 rounded mb-4 text-sm">{error}</div>}

        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Your username"
          required
          className="w-full p-3 border rounded mb-6"
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-blue-600 text-white p-3 rounded font-bold hover:bg-blue-700 disabled:bg-gray-400 mb-3"
        >
          {submitting ? 'Submitting...' : 'Request Reset'}
        </button>

        <Link to="/login" className="block text-center text-sm text-blue-600 hover:underline">
          Back to Login
        </Link>
      </form>
    </div>
  );
}
