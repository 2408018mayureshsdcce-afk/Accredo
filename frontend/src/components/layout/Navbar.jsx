import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Search,
  Key,
  LogOut,
  ChevronDown,
  Calendar,
  Menu
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from './NotificationBell';
import { resolvePageMeta } from '../../config/portals';

const Navbar = ({ onOpenPasswordModal, onOpenMobileMenu }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const profileRef = useRef(null);
  const notifRef = useRef(null);

  const currentPage = resolvePageMeta(location.pathname);
  const isAdmin = (user?.role?.name || 'Admin') === 'Admin';

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setIsNotificationsOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setIsProfileOpen(false);
        setIsNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 min-h-[72px] bg-white/95 backdrop-blur border-b border-brand-border px-4 sm:px-6 flex items-center justify-between gap-4 print:hidden">
      {/* Left: Mobile drawer button + Page Title & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            aria-controls="portal-sidebar"
            className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:text-brand-cyan hover:bg-slate-100 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="flex items-center space-x-1.5 text-[11px] text-brand-muted">
            <span className="font-semibold tracking-wide text-slate-500">ACCREDO</span>
            <span aria-hidden="true">/</span>
            <span className="text-brand-cyan font-semibold capitalize truncate">
              {currentPage.crumb || location.pathname.replace('/', '') || 'Dashboard'}
            </span>
          </nav>
          <h1 className="font-serif text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-snug truncate">
            {currentPage.title}
          </h1>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center space-x-2 sm:space-x-3 flex-shrink-0">
        {/* Search Input (Admin) */}
        <div className={`relative hidden ${isAdmin ? 'md:block' : ''}`}>
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" aria-hidden="true" />
          </div>
          <input
            type="search"
            aria-label="Search institutional records"
            placeholder="Search records, criteria, faculty..."
            className="w-60 lg:w-64 pl-9 pr-3 py-1.5 text-xs text-slate-800 rounded-lg border border-brand-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-all"
          />
        </div>

        {/* Notifications */}
        {!isAdmin && <NotificationBell />}
        {isAdmin && (
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
              aria-expanded={isNotificationsOpen}
              aria-label="Institutional notifications"
              className="relative p-2 text-slate-600 hover:text-brand-cyan hover:bg-slate-100 rounded-lg transition-colors"
              title="Institutional Notifications"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-amber-500 rounded-full ring-2 ring-white" />
            </button>

            {isNotificationsOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-xl shadow-academic-md border border-brand-border p-4 z-50 text-left">
                <div className="flex items-center justify-between pb-3 border-b border-brand-border">
                  <span className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                    System Alerts
                  </span>
                  <span className="text-[11px] text-brand-cyan font-semibold">2 Upcoming</span>
                </div>
                <div className="divide-y divide-slate-100 text-xs mt-2">
                  <div className="py-2.5">
                    <p className="font-semibold text-slate-800">Course Outcome Files Due</p>
                    <p className="text-[11px] text-brand-muted mt-0.5">Faculty deadline for Criterion 1 on Nov 25, 2026.</p>
                  </div>
                  <div className="py-2.5">
                    <p className="font-semibold text-slate-800">Active Academic Year 2026–2027</p>
                    <p className="text-[11px] text-brand-muted mt-0.5">Primary institutional cycle operational.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* User Profile Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            aria-expanded={isProfileOpen}
            aria-haspopup="menu"
            className="flex items-center space-x-2.5 p-1.5 pl-2 rounded-lg hover:bg-slate-50 border border-transparent hover:border-brand-border transition-colors"
          >
            <div className="w-9 h-9 rounded-full bg-brand-cyanLight border border-brand-border text-brand-cyan flex items-center justify-center font-bold text-xs">
              {user?.fullName ? user.fullName.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase() : 'AD'}
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-semibold text-slate-800 leading-tight">
                {user?.fullName || 'Administrator'}
              </span>
              <span className="text-[11px] text-brand-muted font-medium">
                {user?.role?.name || 'Administrator'}
              </span>
            </div>
            <ChevronDown className="w-4 h-4 text-slate-500" aria-hidden="true" />
          </button>

          {isProfileOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-academic-md border border-brand-border py-2 z-50 text-left"
            >
              <div className="px-4 py-2.5 border-b border-brand-border">
                <p className="text-xs font-semibold text-slate-900 truncate">{user?.fullName}</p>
                <p className="text-[11px] text-brand-muted truncate">{user?.email}</p>
                <span className="inline-block mt-1.5 px-2 py-0.5 text-[10px] font-semibold bg-brand-cyanLight text-brand-cyan rounded">
                  {user?.department?.name || (isAdmin ? 'Central Administration' : user?.role?.name)}
                </span>
              </div>

              <div className="py-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsProfileOpen(false);
                    onOpenPasswordModal();
                  }}
                  className="flex items-center w-full px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors space-x-2"
                >
                  <Key className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>Change Password</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsProfileOpen(false);
                      navigate('/academic-year');
                    }}
                    className="flex items-center w-full px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors space-x-2"
                  >
                    <Calendar className="w-4 h-4 text-slate-500" aria-hidden="true" />
                    <span>Switch Academic Year</span>
                  </button>
                )}
              </div>

              <div className="pt-1 border-t border-brand-border">
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="flex items-center w-full px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors space-x-2"
                >
                  <LogOut className="w-4 h-4 text-rose-600" aria-hidden="true" />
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
