import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Logo } from '../components/Logo';
import { Home, MessageSquare, Target, DollarSign,  AlertTriangle, Calendar, Settings, CheckSquare, ScrollText, Key, LogOut, Menu, X } from 'lucide-react';

export function AdminLayout() {
  const navigate = useNavigate();
  const role = localStorage.getItem('userRole');
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleLogout = async () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    navigate('/login');
  };

  const closeMenu = () => setIsMenuOpen(false);

  const canSeeEvents = ['chair', 'patron', 'prayer-sec', 'dad', 'mum', 'secretary'].includes(role || '');
  const canSeeOS = ['chair', 'patron', 'os'].includes(role || '');
  const canSeeAdmin = role === 'chair' || role === 'patron';
  const isExec = ['chair', 'patron', 'mum', 'dad', 'os', 'secretary', 'treasurer', 'prayer-sec'].includes(role || '');

  const NavLink = ({ to, icon: Icon, label }: { to: string; icon: any; label: string }) => (
    <Link to={to} onClick={closeMenu} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-100 text-gray-700 font-medium border-b border-gray-100">
      <Icon size={18} />
      <span>{label}</span>
    </Link>
  );

  return (
    <div className="min-h-screen bg-gray-50 print:bg-white">
      <nav className="bg-white shadow-sm mb-6 print:hidden sticky top-0 z-40">
        <div className="flex items-center justify-between px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-2 rounded hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {isMenuOpen ? <X size={24} className="text-gray-700" /> : <Menu size={24} className="text-gray-700" />}
            </button>
            <Link to="/admin" onClick={closeMenu} className="text-base md:text-lg font-bold text-gray-800 hover:text-blue-600">
              Ministry System
            </Link>
          </div>
          <span className="text-xs md:text-sm text-gray-500 capitalize">{role}</span>
        </div>

        {isMenuOpen && (
          <>
            <div className="fixed inset-0 bg-black/20 z-30" onClick={closeMenu} aria-hidden="true" />
            <div className="absolute left-0 right-0 top-full bg-white shadow-lg border-t border-gray-200 z-40 max-h-[calc(100vh-4rem)] overflow-y-auto">
              <NavLink to="/admin" icon={Home} label="Dashboard" />

              {isExec && <NavLink to="/admin/messages" icon={MessageSquare} label="Messages" />}
              {isExec && <NavLink to="/admin/my-goals" icon={Target} label="My Goals" />}
              {(role === 'chair' || role === 'patron' || role === 'treasurer') && <NavLink to="/admin/treasury" icon={DollarSign} label="Treasury" />}
              {canSeeEvents && <NavLink to="/admin/events" icon={Calendar} label="Events" />}
              {canSeeOS && <NavLink to="/admin/os-challenges" icon={AlertTriangle} label="OS Challenges" />}
              {canSeeAdmin && <NavLink to="/admin/admin-panel" icon={Settings} label="Admin Panel" />}
              {canSeeAdmin && <NavLink to="/admin/action-review" icon={CheckSquare} label="Action Review" />}
              {canSeeAdmin && <NavLink to="/admin/audit-log" icon={ScrollText} label="Audit Log" />}
              {canSeeAdmin && <NavLink to="/admin/password-requests" icon={Key} label="Password Requests" />}

              <button onClick={handleLogout} className="flex items-center gap-3 w-full text-left px-4 py-3 hover:bg-red-50 text-red-600 font-medium">
                <LogOut size={18} />
                <span>Log Out</span>
              </button>
            </div>
          </>
        )}
      {['chair', 'patron', 'mum', 'vc', 'dad', 'secretary'].includes(role || '') && (
        <Link to="/admin/calendar" onClick={closeMenu} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-100 text-gray-700 font-medium border-b border-gray-100">
          <Calendar size={18} />
          <span>Calendar</span>
        </Link>
      )}
      </nav>

      <main className="max-w-6xl mx-auto px-3 md:px-6 pb-12 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </div>
  );
}
