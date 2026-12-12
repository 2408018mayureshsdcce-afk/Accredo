import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Search,
  User as UserIcon,
  Key,
  LogOut,
  ChevronDown,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from './NotificationBell';
import { resolvePageMeta, homeFor } from '../../config/portals';

const Navbar = ({ onOpenPasswordModal }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const profileRef = useRef(null);
  const notifRef = useRef(null);

  const currentPage = resolvePageMeta(location.pathname);
  const isAdmin = (user?.role?.name || 'Admin') === 'Admin';

  // Close popovers on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setIsNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 h-20 bg-white/95 backdrop-blur border-b border-brand-border px-6 flex items-center justify-between">
      {/* Page Title & Breadcrumb */}
      <div>
        <div className="flex items-center space-x-2 text-xs text-brand-muted">
          <span>ACCREDO</span>
          <span>/</span>
          <span className="text-brand-cyan font-medium capitalize">
            {currentPage.crumb || location.pathname.replace('/', '') || 'Dashboard'}
          </span>
        </div>
        <h1 className="text-lg font-semibold text-slate-700 tracking-tight leading-tight">
          {currentPage.title}
        </h1>
      </div>

      {/* Right Controls */}
      <div className="flex items-center space-x-4">
        {/* Search Input */}
        <div className={`relative hidden ${isAdmin ? 'md:block' : ''}`}>
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Search records, criteria, faculty..."
            className="w-64 pl-9 pr-4 py-1.5 text-xs rounded-lg border border-brand-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-all"
          />
        </div>

        {/* Notifications: live for Faculty/HOD, original static panel for Admin */}
        {!isAdmin && <NotificationBell />}
        {isAdmin && (
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            className="relative p-2 text-slate-500 hover:text-brand-cyan hover:bg-slate-100 rounded-lg transition-colors"
            title="Institutional Notifications"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-brand-cyan rounded-full ring-2 ring-white animate-pulse" />
          </button>

          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-brand-border p-4 z-50 text-left">
              <div className="flex items-center justify-between pb-3 border-b border-brand-border">
                <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  System Alerts
                </span>
                <span className="text-[11px] text-brand-cyan font-semibold">2 Upcoming</span>
              </div>
              <div className="divide-y divide-slate-100 text-xs mt-2">
                <div className="py-2.5">
                  <p className="font-medium text-slate-600">Course Outcome Files Due</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Faculty deadline for Criterion 1 on Nov 25, 2026.</p>
                </div>
                <div className="py-2.5">
                  <p className="font-medium text-slate-600">Active Academic Year 2026–2027</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Primary institutional cycle operational.</p>
                </div>
              </div>
            </div>
          )}
        </div>
        )}

        {/* User Profile Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center space-x-3 p-1.5 pl-2.5 rounded-lg hover:bg-slate-50 border border-transparent hover:border-brand-border transition-colors"
          >
            <div className="w-9 h-9 rounded-full bg-cyan-100 border border-cyan-200 text-brand-cyan flex items-center justify-center font-bold text-sm shadow-sm">
              {user?.fullName ? user.fullName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'AD'}
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-semibold text-slate-700 leading-tight">
                {user?.fullName || 'Administrator'}
              </span>
              <span className="text-[10px] text-brand-muted font-medium">
                {user?.role?.name || 'Administrator'}
              </span>
            </div>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </button>

          {isProfileOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-brand-border py-2 z-50 text-left">
              <div className="px-4 py-2.5 border-b border-brand-border">
                <p className="text-xs font-semibold text-slate-700 truncate">{user?.fullName}</p>
                <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold bg-cyan-50 text-brand-cyan rounded">
                  {user?.department?.name || (isAdmin ? 'Central Administration' : user?.role?.name)}
                </span>
              </div>

              <div className="py-1">
                <button
                  onClick={() => {
                    setIsProfileOpen(false);
                    onOpenPasswordModal();
                  }}
                  className="flex items-center w-full px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors space-x-2"
                >
                  <Key className="w-4 h-4 text-slate-400" />
                  <span>Change Password</span>
                </button>
                {isAdmin && <button
                  onClick={() => {
                    setIsProfileOpen(false);
                    navigate('/academic-year');
                  }}
                  className="flex items-center w-full px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors space-x-2"
                >
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span>Switch Academic Year</span>
                </button>}
              </div>

              <div className="pt-1 border-t border-brand-border">
                <button
                  onClick={handleLogout}
                  className="flex items-center w-full px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 transition-colors space-x-2"
                >
                  <LogOut className="w-4 h-4 text-rose-500" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
