import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { authJson } from '../lib/api';

// New Members panel — shared by VC and Dad
function NewMembersPanel() {
  const [members, setMembers] = useState<any[]>([]);

  useEffect(() => {
    authJson<{ newMembers: any[] }>('/api/new-members')
      .then(d => setMembers(d.newMembers || []))
      .catch(() => {});
  }, []);

  if (members.length === 0) return null;

  return (
    <div className="bg-white rounded-lg shadow border-l-4 border-pink-500 p-4">
      <div className="flex justify-between items-center mb-2">
        <h3 className="font-bold text-sm">New Members (last 30 days)</h3>
        <Link to="/admin/people" className="text-xs text-blue-600 hover:underline">View all</Link>
      </div>
      <ul className="space-y-1">
        {members.slice(0, 5).map((m: any) => (
          <li key={m.id} className="text-xs flex justify-between items-center py-1 border-b last:border-0">
            <Link to={`/admin/people/${m.id}`} className="text-blue-600 hover:underline">{m.fullName}</Link>
            <span className="text-gray-500">Year {m.yearOfStudy} · {m.memberType}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Family bonding stats — Dad/Mum
function FamilyPanel() {
  const [stats, setStats] = useState({ bondings: 0 });
  useEffect(() => {
    authJson<{ events: any[] }>('/api/events?type=bonding')
      .then(d => setStats({ bondings: (d.events || []).length }))
      .catch(() => {});
  }, []);
  return (
    <div className="bg-white p-4 rounded shadow border-l-4 border-pink-500">
      <p className="text-gray-500 text-sm">Family Bondings</p>
      <p className="text-2xl font-bold">{stats.bondings}</p>
      <p className="text-xs text-gray-400 mt-1">Bonding events organized</p>
    </div>
  );
}

// Upcoming calendar preview — VC
function UpcomingCalendarPanel() {
  const [upcoming, setUpcoming] = useState<any[]>([]);

  useEffect(() => {
    authJson<{ entries: any[] }>('/api/calendar')
      .then(d => {
        const now = new Date();
        const future = (d.entries || []).filter((e: any) => new Date(e.date) >= now).slice(0, 3);
        setUpcoming(future);
      })
      .catch(() => {});
  }, []);

  if (upcoming.length === 0) return null;

  return (
    <div className="bg-white rounded-lg shadow border-l-4 border-purple-500 p-4">
      <div className="flex justify-between items-center mb-2">
        <h3 className="font-bold text-sm">Upcoming Mondays</h3>
        <Link to="/admin/calendar" className="text-xs text-blue-600 hover:underline">View all</Link>
      </div>
      <ul className="space-y-1">
        {upcoming.map((e: any) => (
          <li key={e.id} className="text-xs py-1 border-b last:border-0">
            <p className="font-medium">{e.topic}</p>
            <p className="text-gray-500">{new Date(e.date).toLocaleDateString()} · {e.speaker}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Prayer panel
function PrayerPanel() {
  const [stats, setStats] = useState({ events: 0 });
  useEffect(() => {
    authJson<{ events: any[] }>('/api/events?type=prayer')
      .then(d => setStats({ events: (d.events || []).length }))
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

  const showNewMembers = ['mum', 'dad', 'vc', 'chair', 'patron', 'secretary'].includes(role);
  const showCalendar = ['mum', 'vc', 'dad'].includes(role);

  return (
    <div className="space-y-4 mb-6">
      {/* Stat tiles row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(role === 'dad' || role === 'mum' || role === 'vc') && <FamilyPanel />}
        {role === 'prayer-sec' && <PrayerPanel />}
        {role === 'os' && <OSPanel />}
      </div>

      {/* New members + calendar row */}
      {showNewMembers && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <NewMembersPanel />
          {showCalendar && <UpcomingCalendarPanel />}
        </div>
      )}
    </div>
  );
}
