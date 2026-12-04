import { useState, useEffect } from 'react';
import { authJson } from '../lib/api';

// Dad/Mum panel — family overview
function FamilyPanel() {
  const [stats, setStats] = useState({ total: 0, active: 0, bondings: 0 });
  useEffect(() => {
    // Placeholder until family registry is built
    setStats({ total: 0, active: 0, bondings: 0 });
  }, []);
  return (
    <div className="bg-white p-4 rounded shadow border-l-4 border-pink-500">
      <p className="text-gray-500 text-sm">Family Bondings</p>
      <p className="text-2xl font-bold">{stats.bondings}</p>
      <p className="text-xs text-gray-400 mt-1">Bonding events organized this term</p>
    </div>
  );
}

// Prayer Sec panel
function PrayerPanel() {
  const [stats, setStats] = useState({ events: 0, avgAttendance: 0, uniqueMembers: 0 });
  useEffect(() => {
    authJson<{ events: any[] }>('/api/events?type=prayer')
      .then(d => {
        const events = d.events || [];
        setStats({ events: events.length, avgAttendance: 0, uniqueMembers: 0 });
      })
      .catch(() => {});
  }, []);
  return (
    <div className="bg-white p-4 rounded shadow border-l-4 border-purple-500">
      <p className="text-gray-500 text-sm">Prayer Events</p>
      <p className="text-2xl font-bold">{stats.events}</p>
      <p className="text-xs text-gray-400 mt-1">Prayer meetings logged</p>
    </div>
  );
}

// OS panel
function OSPanel() {
  const [stats, setStats] = useState({ total: 0, open: 0, resolved: 0 });
  useEffect(() => {
    authJson<{ challenges: any[] }>('/api/os-challenges')
      .then(d => {
        const challenges = d.challenges || [];
        setStats({
          total: challenges.length,
          open: challenges.filter((c: any) => c.status !== 'resolved').length,
          resolved: challenges.filter((c: any) => c.status === 'resolved').length,
        });
      })
      .catch(() => {});
  }, []);
  return (
    <div className="bg-white p-4 rounded shadow border-l-4 border-orange-500">
      <p className="text-gray-500 text-sm">OS Challenges</p>
      <p className="text-2xl font-bold">{stats.open}</p>
      <p className="text-xs text-gray-400 mt-1">{stats.resolved} resolved · {stats.total} total</p>
    </div>
  );
}

export function RoleDashboard() {
  const role = localStorage.getItem('userRole') || '';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
      {(role === 'dad' || role === 'mum' || role === 'vc') && <FamilyPanel />}
      {role === 'prayer-sec' && <PrayerPanel />}
      {role === 'os' && <OSPanel />}
    </div>
  );
}
