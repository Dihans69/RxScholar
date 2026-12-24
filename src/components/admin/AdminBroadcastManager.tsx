import React, { useState, useEffect } from 'react';
import {
  Megaphone,
  Send,
  Bell,
  Trash2,
  CheckCircle2,
  Users,
  AlertCircle,
  ExternalLink,
  BookOpen,
  CheckSquare,
  Newspaper,
  Microscope,
  Pill,
} from 'lucide-react';
import { AppNotification, NotificationType, UserRole, SubjectId } from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { DbService } from '../../services/dbService';

interface AdminBroadcastManagerProps {
  onSetStatusMessage: (msg: string) => void;
}

export const AdminBroadcastManager: React.FC<AdminBroadcastManagerProps> = ({
  onSetStatusMessage,
}) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [notifType, setNotifType] = useState<NotificationType>('announcement');
  const [targetAudience, setTargetAudience] = useState<string>('all');
  const [targetSubject, setTargetSubject] = useState<string>('all');
  const [link, setLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = async () => {
    const list = await DbService.getNotifications();
    setNotifications(list);
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !message.trim()) {
      setError('Please provide both headline title and announcement message.');
      return;
    }

    setLoading(true);
    try {
      await DbService.broadcastAnnouncement(
        title.trim(),
        message.trim(),
        notifType,
        targetAudience,
        targetSubject !== 'all' ? (targetSubject as SubjectId) : undefined,
        link.trim() || undefined
      );

      onSetStatusMessage('Announcement broadcasted successfully to platform!');
      setSuccess(true);
      setTitle('');
      setMessage('');
      setLink('');
      await loadNotifications();

      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to broadcast announcement');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteNotif = async (id: string) => {
    if (!window.confirm('Delete this notification?')) return;
    try {
      await DbService.deleteNotification(id);
      onSetStatusMessage('Notification deleted.');
      await loadNotifications();
    } catch (err: any) {
      alert(err.message || 'Failed to delete notification');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-slate-200">
        <div>
          <h3 className="text-base font-bold text-slate-800 font-serif flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-purple-600" />
            <span>Platform Announcement & Alert Broadcaster</span>
          </h3>
          <p className="text-xs text-slate-500">
            Send real-time alerts, board exam updates, maintenance notices, and featured study releases to all or targeted student cohorts.
          </p>
        </div>

        <span className="px-3 py-1.5 rounded-lg bg-purple-50 text-purple-800 text-xs font-bold border border-purple-200">
          {notifications.length} Active System Alerts
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Broadcast Form (1 Col) */}
        <div className="lg:col-span-1 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <h4 className="text-sm font-bold text-slate-800 font-serif flex items-center gap-2">
            <Send className="w-4 h-4 text-purple-600" />
            <span>Compose Announcement</span>
          </h4>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Broadcast dispatched successfully!</span>
            </div>
          )}

          <form onSubmit={handleBroadcast} className="space-y-3.5 text-xs">
            {/* Title */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Announcement Headline
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. GPAT 2026 PYQ Revision Module Live"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none"
              />
            </div>

            {/* Notification Type */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Notification Category
              </label>
              <select
                value={notifType}
                onChange={(e) => setNotifType(e.target.value as NotificationType)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none bg-white font-medium"
              >
                <option value="announcement">General Platform Announcement</option>
                <option value="mcq_challenge">MCQ Practice Challenge</option>
                <option value="new_note">New High-Yield Study Note</option>
                <option value="pharma_news">Pharma Industry News</option>
                <option value="new_research">Research Breakthrough</option>
                <option value="system">System Notice / Maintenance</option>
              </select>
            </div>

            {/* Target Audience */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Target User Role
              </label>
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none bg-white font-medium"
              >
                <option value="all">All Users & Roles (Universal)</option>
                <option value="students">Students Only</option>
                <option value="pharmacists">Licensed Pharmacists Only</option>
                <option value="faculty">Faculty & Professors Only</option>
                <option value="contributors">Contributors</option>
              </select>
            </div>

            {/* Target Subject */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Target Discipline (Optional)
              </label>
              <select
                value={targetSubject}
                onChange={(e) => setTargetSubject(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none bg-white"
              >
                <option value="all">All Disciplines</option>
                {SUBJECT_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Message Body */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Announcement Message
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write message content for all users..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none"
              />
            </div>

            {/* Link target */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Target Tab or Page Link
              </label>
              <input
                type="text"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="e.g. mcqs, notes, news, drugs, research"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{loading ? 'Broadcasting...' : 'Broadcast to Platform'}</span>
            </button>
          </form>
        </div>

        {/* Existing Alerts Feed (2 Cols) */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4 flex flex-col">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-800 font-serif flex items-center gap-2">
              <Bell className="w-4 h-4 text-purple-600" />
              <span>Live Broadcast History & Feeds</span>
            </h4>
            <span className="text-xs text-slate-400">
              {notifications.length} alerts distributed
            </span>
          </div>

          <div className="space-y-2.5 overflow-y-auto max-h-[600px] flex-1 pr-1 custom-scrollbar">
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-400 py-16 text-center">
                No active announcements currently broadcasted.
              </p>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className="p-4 rounded-xl border border-slate-100 hover:border-purple-200 bg-slate-50/50 hover:bg-slate-50 transition group flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 text-sm">
                        {notif.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold capitalize">
                        {notif.type}
                      </span>
                      {notif.targetAudience && notif.targetAudience !== 'all' && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold uppercase">
                          {notif.targetAudience}
                        </span>
                      )}
                    </div>

                    <p className="text-slate-600 leading-relaxed">{notif.message}</p>

                    <div className="flex items-center gap-4 text-[11px] text-slate-400 pt-1">
                      <span>{new Date(notif.createdAt).toLocaleDateString()}</span>
                      {notif.link && (
                        <span className="text-blue-600 font-semibold flex items-center gap-1">
                          <span>Route: {notif.link}</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeleteNotif(notif.id)}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition opacity-0 group-hover:opacity-100"
                    title="Delete Notification"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
