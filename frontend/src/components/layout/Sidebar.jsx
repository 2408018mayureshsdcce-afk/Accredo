import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, ChevronLeft, ChevronRight, Award } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { PORTALS } from '../../config/portals';

const Sidebar = ({ isCollapsed, setIsCollapsed }) => {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const portal = PORTALS[user?.role?.name] || PORTALS.Admin;
  const navigationItems = portal.items;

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
    return () => { alive = false; clearInterval(timer); window.removeEventListener('accredo:refresh-counts', load); };
  }, [user?.role?.name]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-30 flex flex-col bg-white border-r border-brand-border transition-all duration-300 ${
        isCollapsed ? 'w-20' : 'w-72'
      }`}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between h-20 px-4 border-b border-brand-border">
        <div className="flex items-center space-x-3 overflow-hidden">
          <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-brand-cyan to-cyan-800 flex items-center justify-center text-white shadow-md shadow-cyan-900/10">
            <Award className="w-6 h-6" />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-xl font-bold tracking-tight text-slate-700 flex items-center">
                ACCREDO
                <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-semibold text-brand-cyan bg-brand-cyanLight rounded">
                  {portal.label}
                </span>
              </span>
              <span className="text-[10px] text-brand-muted truncate font-medium uppercase tracking-wider">
                Institutional Quality & Evidence
              </span>
            </div>
          )}
        </div>

        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto">
        <div className="px-3 pb-2">
          {!isCollapsed && (
            <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
              {portal.section}
            </span>
          )}
        </div>

        {navigationItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center px-3.5 py-3 rounded-lg relative text-sm font-medium transition-all group ${
                  isActive
                    ? 'bg-brand-cyanLight text-brand-cyan font-semibold border-r-4 border-brand-cyan'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                } ${isCollapsed ? 'justify-center' : 'space-x-3'}`
              }
              title={isCollapsed ? item.name : undefined}
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`w-5 h-5 flex-shrink-0 transition-colors ${
                      isActive ? 'text-brand-cyan' : 'text-slate-300 group-hover:text-slate-500'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate flex-1">{item.name}</span>}
                  {item.badge && counts[item.badge] > 0 && (
                    <span
                      className={`text-[10px] font-bold min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center bg-brand-cyan text-white ${
                        isCollapsed ? 'absolute top-1 right-2' : ''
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
      </div>

      {/* Footer / Logout */}
      <div className="p-3 border-t border-brand-border">
        <button
          onClick={handleLogout}
          className={`flex items-center w-full px-3.5 py-3 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors group ${
            isCollapsed ? 'justify-center' : 'space-x-3'
          }`}
          title={isCollapsed ? 'Logout' : undefined}
        >
          <LogOut className="w-5 h-5 flex-shrink-0 text-rose-500 group-hover:text-rose-700" />
          {!isCollapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
