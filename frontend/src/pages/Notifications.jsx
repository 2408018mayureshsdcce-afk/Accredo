import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ClipboardCheck, Undo2, BadgeCheck, ArrowRightCircle, Inbox, FileSpreadsheet } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../services/activityApi';
import { notificationLink } from '../components/layout/NotificationBell';

const ICONS = {
  'HOD approval pending': { icon: ClipboardCheck, tone: 'bg-amber-50 text-amber-600' },
  'IQAC verification': { icon: ArrowRightCircle, tone: 'bg-violet-50 text-violet-600' },
  'Report approved': { icon: BadgeCheck, tone: 'bg-emerald-50 text-emerald-600' },
  'Report returned': { icon: Undo2, tone: 'bg-rose-50 text-rose-600' },
  'KMI submission': { icon: Inbox, tone: 'bg-cyan-50 text-brand-cyan' },
  'KMI correction requested': { icon: Undo2, tone: 'bg-rose-50 text-rose-600' },
  'Metric report evaluation': { icon: FileSpreadsheet, tone: 'bg-indigo-50 text-indigo-600' }
};

const Notifications = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [unread, setUnread] = useState(0);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const res = await api.get('/notifications', { params: { limit: 100, unread: onlyUnread ? 1 : undefined } });
    setRows(res.data.notifications);
    setUnread(res.data.unread);
    setLoading(false);
    window.dispatchEvent(new Event('accredo:refresh-counts'));
  };
  useEffect(() => { load(); }, [onlyUnread]);

  const open = async (n) => {
    if (!n.isRead) await api.patch(`/notifications/${n.id}/read`).catch(() => {});
    navigate(notificationLink(user, n));
  };
  const readAll = async () => { await api.post('/notifications/read-all'); load(); };

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-lg border border-brand-border bg-white p-0.5 text-xs font-medium">
          {[['All', false], [`Unread (${unread})`, true]].map(([label, v]) => (
            <button key={label} onClick={() => setOnlyUnread(v)} className={`px-3 py-1.5 rounded-md ${onlyUnread === v ? 'bg-brand-cyanLight text-brand-cyan' : 'text-slate-500'}`}>{label}</button>
          ))}
        </div>
        <button onClick={readAll} disabled={unread === 0} className="text-xs font-semibold text-brand-cyan flex items-center gap-1.5 disabled:text-slate-300">
          <CheckCheck className="w-4 h-4" /> Mark all as read
        </button>
      </div>
      <div className="bg-white rounded-xl border border-brand-border shadow-sm divide-y divide-slate-100">
        {loading && <p className="p-8 text-center text-xs text-brand-muted">Loading…</p>}
        {!loading && rows.length === 0 && (
          <div className="p-12 text-center">
            <Bell className="w-8 h-8 mx-auto text-slate-200" />
            <p className="mt-2 text-sm text-slate-500">{onlyUnread ? 'No unread notifications.' : 'No notifications yet.'}</p>
          </div>
        )}
        {rows.map((n) => {
          const meta = ICONS[n.type] || ICONS['IQAC verification'];
          const Icon = meta.icon;
          return (
            <button key={n.id} onClick={() => open(n)} className={`w-full text-left px-5 py-4 flex gap-4 hover:bg-slate-50 transition-colors ${n.isRead ? '' : 'bg-cyan-50/40'}`}>
              <span className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${meta.tone}`}><Icon className="w-4 h-4" /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-700">{n.title}</span>
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-brand-cyan" />}
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">{n.message}</span>
                <span className="block text-[11px] text-slate-400 mt-1">{n.type} · {formatDateTime(n.createdAt)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default Notifications;
