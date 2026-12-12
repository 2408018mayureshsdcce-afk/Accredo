import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../services/activityApi';

// Where a notification should take this user. Activity events carry activityId; KMI and
// metric-report events carry entityType + entityId.
export const notificationLink = (user, n) => {
  const role = user?.role?.name;
  if (n.entityType === 'KmiSubmission' && n.entityId) {
    if (role === 'Faculty') return `/faculty/kmi/${n.entityId}`;
    if (role === 'IQAC Sub-Incharge') return `/subincharge/kmis/${n.entityId}`;
  }
  if (n.entityType === 'MetricReport' && n.entityId) {
    if (role === 'IQAC Coordinator') return `/iqac/metrics?reportId=${n.entityId}`;
    if (role === 'IQAC Sub-Incharge') return '/subincharge/my-reports';
  }
  if (!n.activityId) return '/notifications';
  if (role === 'HOD') return n.type === 'HOD approval pending' ? `/hod/reviews/${n.activityId}` : `/hod/activities/${n.activityId}`;
  if (role === 'IQAC Sub-Incharge') return `/subincharge/activities/${n.activityId}`;
  if (role === 'IQAC Coordinator') return `/iqac/activities/${n.activityId}`;
  return `/faculty/activities/${n.activityId}`;
};

const NotificationBell = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ unread: 0, notifications: [] });
  const ref = useRef(null);

  const load = () =>
    api.get('/notifications', { params: { limit: 6 } }).then((r) => setData(r.data)).catch(() => {});

  useEffect(() => {
    load();
    const timer = setInterval(load, 45000);
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => { clearInterval(timer); document.removeEventListener('mousedown', onClick); };
  }, []);

  const refreshAll = () => { load(); window.dispatchEvent(new Event('accredo:refresh-counts')); };

  const openItem = async (n) => {
    setOpen(false);
    if (!n.isRead) await api.patch(`/notifications/${n.id}/read`).catch(() => {});
    refreshAll();
    navigate(notificationLink(user, n));
  };
  const readAll = async () => { await api.post('/notifications/read-all').catch(() => {}); refreshAll(); };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => { setOpen(!open); if (!open) load(); }}
        className="relative p-2 text-slate-500 hover:text-brand-cyan hover:bg-slate-100 rounded-lg transition-colors"
        title="Notifications"
        aria-label={`Notifications${data.unread ? `, ${data.unread} unread` : ''}`}
      >
        <Bell className="w-5 h-5" />
        {data.unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-brand-cyan text-white text-[10px] font-bold rounded-full ring-2 ring-white flex items-center justify-center">
            {data.unread > 9 ? '9+' : data.unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-96 max-w-[92vw] bg-white rounded-xl shadow-xl border border-brand-border z-50 text-left">
          <div className="flex items-center justify-between px-4 py-3 border-b border-brand-border">
            <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Notifications</span>
            {data.unread > 0 && (
              <button onClick={readAll} className="text-[11px] text-brand-cyan font-semibold flex items-center gap-1 hover:underline">
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {data.notifications.length === 0 && (
              <p className="px-4 py-8 text-center text-xs text-brand-muted">You're all caught up.</p>
            )}
            {data.notifications.map((n) => (
              <button key={n.id} onClick={() => openItem(n)} className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex gap-3 ${n.isRead ? '' : 'bg-cyan-50/40'}`}>
                <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${n.isRead ? 'bg-transparent' : 'bg-brand-cyan'}`} />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-slate-700">{n.title}</span>
                  <span className="block text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.message}</span>
                  <span className="block text-[10px] text-slate-400 mt-1">{formatDateTime(n.createdAt)}</span>
                </span>
              </button>
            ))}
          </div>
          <button onClick={() => { setOpen(false); navigate('/notifications'); }} className="w-full py-2.5 text-xs font-semibold text-brand-cyan border-t border-brand-border hover:bg-slate-50 rounded-b-xl">
            View all notifications
          </button>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
