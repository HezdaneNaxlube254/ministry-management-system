import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Logo } from '../components/Logo';

export function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Login failed');
        return;
      }

      // Save token + role
      localStorage.setItem('token', data.token);
      localStorage.setItem('userRole', data.user.role);

      // If must change password, redirect to change password
      if (data.user.mustChangePassword) {
        navigate('/change-password');
        return;
      }

      const role = data.user.role;

      if (role === 'facilitator') {
        navigate('/admin/reports');
        return;
      }

      const leaderRoles = ['secretary', 'treasurer', 'prayer-sec', 'dad', 'mum', 'os', 'vc'];
      if (leaderRoles.includes(role)) {
        try {
          const goalsRes = await fetch('/api/goals', {
            headers: { 'Authorization': `Bearer ${data.token}` },
          });
          const goalsData = await goalsRes.json();
          if (!goalsData.goals || goalsData.goals.length === 0) {
            navigate('/onboarding');
            return;
          }
        } catch {
          // Fallback: proceed to dashboard
        }
      }

      navigate('/admin');
    } catch (err: any) {
      setError(err.message || 'Network error');
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <form onSubmit={handleLogin} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm mx-4">
        <Logo size="lg" className="mx-auto mb-4" />
        <h1 className="text-2xl font-bold mb-6 text-center">Ministry System</h1>
        {error && <p className="text-red-500 mb-4 text-sm bg-red-50 p-3 rounded">{error}</p>}
        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full p-3 border rounded-md mb-4"
          required
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full p-3 border rounded-md mb-6"
          required
        />
        <button type="submit" className="w-full bg-blue-600 text-white p-3 rounded-md hover:bg-blue-700 mb-3">
          Log In
        </button>
        <Link to="/forgot-password" className="block text-center text-sm text-blue-600 hover:underline">
          Forgot password?
        </Link>
      </form>
    </div>
  );
}
