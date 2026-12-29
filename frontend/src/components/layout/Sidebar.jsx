import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, ChevronLeft, ChevronRight, Award, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { PORTALS } from '../../config/portals';

const Sidebar = ({ isCollapsed, setIsCollapsed, mobileOpen = false, setMobileOpen = () => {} }) => {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const portal = PORTALS[user?.role?.name] || PORTALS.Admin;
  const navigationItems = portal.items;

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, setMobileOpen]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, setMobileOpen]);

  // Count pills (pending reviews, returned activities, unread notifications).
  const [counts, setCounts] = useState({});
  useEffect(() => {
    if (!navigationItems.some((i) => i.badge)) return undefined;
    let alive = true;
    const load = () =>
      api.get('/notifications/summary').then((r) => alive && setCounts(r.data)).catch(() => {});
    load();
    const timer = setInterval(load, 45000);
    window.addEventListener('accredo:refresh-counts', load);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('accredo:refresh-counts', load);
    };
  }, [user?.role?.name]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        id="portal-sidebar"
        aria-label="Primary portal navigation"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-brand-navy text-slate-100 border-r border-slate-800/80 transition-all duration-200 ${
          isCollapsed ? 'lg:w-20' : 'lg:w-72'
        } w-72 ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between h-18 min-h-[72px] px-4 border-b border-white/10">
          <div className="flex items-center space-x-3 overflow-hidden">
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-amber-300">
              <Award className="w-5 h-5" aria-hidden="true" />
            </div>
            {(!isCollapsed || mobileOpen) && (
              <div className="flex flex-col min-w-0">
                <span className="font-serif text-lg font-bold tracking-tight text-white flex items-center">
                  ACCREDO
                  <span className="ml-2 px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wide text-amber-200 bg-white/10 border border-white/15 rounded">
                    {portal.label}
                  </span>
                </span>
                <span className="text-[10px] text-slate-300 truncate font-medium uppercase tracking-wider">
                  Institutional Quality Portal
                </span>
              </div>
            )}
          </div>

          {/* Desktop Collapse Button */}
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label={portal.section}>
          {(!isCollapsed || mobileOpen) && (
            <div className="px-3 pb-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                {portal.section}
              </span>
            </div>
          )}

          {navigationItems.map((item) => {
            const Icon = item.icon;
            const collapsedDesktop = isCollapsed && !mobileOpen;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center px-3 py-2.5 rounded-lg relative text-sm font-medium transition-colors group ${
                    isActive
                      ? 'bg-white/15 text-white font-semibold shadow-sm border-l-[3px] border-amber-400'
                      : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                  } ${collapsedDesktop ? 'justify-center' : 'gap-3'}`
                }
                title={collapsedDesktop ? item.name : undefined}
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-[18px] h-[18px] flex-shrink-0 transition-colors ${
                        isActive ? 'text-amber-300' : 'text-slate-400 group-hover:text-slate-200'
                      }`}
                      aria-hidden="true"
                    />
                    {!collapsedDesktop && <span className="truncate flex-1">{item.name}</span>}
                    {item.badge && counts[item.badge] > 0 && (
                      <span
                        className={`text-[10px] font-bold min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center bg-amber-400 text-slate-950 tabular-nums ${
                          collapsedDesktop ? 'absolute top-1 right-1.5' : ''
                        }`}
                      >
                        {counts[item.badge]}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer / Logout */}
        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={handleLogout}
            className={`flex items-center w-full px-3 py-2.5 rounded-lg text-sm font-medium text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors group ${
              isCollapsed && !mobileOpen ? 'justify-center' : 'gap-3'
            }`}
            title={isCollapsed && !mobileOpen ? 'Sign out' : undefined}
          >
            <LogOut className="w-[18px] h-[18px] flex-shrink-0 text-rose-300 group-hover:text-white" aria-hidden="true" />
            {(!isCollapsed || mobileOpen) && <span>Sign Out</span>}
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
