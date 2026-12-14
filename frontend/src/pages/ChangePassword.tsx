import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authFetch, authJson } from '../lib/api';

export function ChangePassword() {
  const navigate = useNavigate();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forceMode, setForceMode] = useState(false);
  const [resetApproved, setResetApproved] = useState(false);

  useEffect(() => {
    // Check if user must change password (first login or after reset)
    authJson<{ user: any }>('/api/auth/me').then(d => {
      if (d.user.mustChangePassword) setForceMode(true);
    }).catch(() => {});

    // Check if a reset was approved
    authJson<{ request: any }>('/api/password/my-request-status').then(d => {
      if (d.request?.status === 'approved') {
        setResetApproved(true);
        setForceMode(true);
      }
    }).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch('/api/password/change-password', {
        method: 'POST',
        body: JSON.stringify({
          oldPassword: resetApproved ? undefined : oldPassword,
          newPassword,
        }),
      });

      if (res.ok) {
        // Don't clear the token — backend keeps the session alive after password change.
        // Check if they need to set goals first.
        try {
          const goalsRes = await authJson<{ goals: any[] }>('/api/goals');
          if (!goalsRes.goals || goalsRes.goals.length === 0) {
            navigate('/onboarding');
          } else {
            navigate('/admin');
          }
        } catch {
          navigate('/admin');
        }
      } else {
        const err = await res.json();
        setError(err.error || 'Failed to change password');
      }
    } catch (e: any) {
      setError(e.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center py-10">
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-md mx-4">
        <h1 className="text-2xl font-bold mb-2 text-center">
          {forceMode ? 'Change Your Password' : 'Change Password'}
        </h1>

        {forceMode && (
          <p className="text-sm text-blue-700 bg-blue-50 p-3 rounded mb-4 text-center">
            {resetApproved
              ? 'Your password was reset by the Chair. Please set a new password.'
              : 'You must change your password before continuing.'}
          </p>
        )}

        {error && <div className="bg-red-50 text-red-700 p-3 rounded mb-4 text-sm">{error}</div>}

        {!resetApproved && (
          <div className="mb-4">
            <label className="block text-sm font-semibold mb-1">Current Password</label>
            <input
              type="password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              required
              className="w-full p-3 border rounded"
            />
          </div>
        )}

        <div className="mb-4">
          <label className="block text-sm font-semibold mb-1">New Password</label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={6}
            className="w-full p-3 border rounded"
          />
          <p className="text-xs text-gray-500 mt-1">At least 6 characters</p>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-semibold mb-1">Confirm New Password</label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="w-full p-3 border rounded"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-blue-600 text-white p-3 rounded font-bold hover:bg-blue-700 disabled:bg-gray-400"
        >
          {submitting ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
