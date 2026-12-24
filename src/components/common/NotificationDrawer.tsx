import React, { useEffect, useState } from 'react';
import {
  X,
  Bell,
  CheckCheck,
  BookOpen,
  CheckSquare,
  Pill,
  Newspaper,
  Microscope,
  HelpCircle,
  Megaphone,
  Trash2,
  ExternalLink,
  ShieldAlert,
  Clock,
  Plus,
  Play,
  Check,
  Flame,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';
import { AppNotification, NotificationType, StudyReminder } from '../../types';
import { useNotifications } from '../../context/NotificationContext';
import { KnowledgeIntelligenceClient } from '../../services/knowledgeIntelligenceClient';
import type { UserTopicNotificationRecord } from '../../types/researchIntelligence';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tabId: string) => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const {
    notifications,
    studyReminders,
    unreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    addStudyReminder,
    toggleStudyReminder,
    deleteStudyReminder,
    addCustomNotification,
  } = useNotifications();

  const [activeTab, setActiveTab] = useState<'notifications' | 'reminders'>('notifications');
  const [filter, setFilter] = useState<'all' | 'unread' | 'announcements'>('all');
  const [topicAlerts, setTopicAlerts] = useState<UserTopicNotificationRecord[]>([]);

  // New Reminder form state
  const [isAddingReminder, setIsAddingReminder] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newInterval, setNewInterval] = useState(45);
  const [newTime, setNewTime] = useState('20:00');
  const [newTargetType, setNewTargetType] = useState<'drug' | 'note' | 'flashcard' | 'mcq'>('drug');

  useEffect(() => {
    if (!isOpen) return;
    KnowledgeIntelligenceClient.getPublicTopicNotifications()
      .then((alerts) => setTopicAlerts(alerts))
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    await addStudyReminder({
      title: newTitle.trim(),
      description: newDesc.trim(),
      targetType: newTargetType,
      timeString: newTime,
      intervalMinutes: Number(newInterval),
      isActive: true,
      daysOfWeek: [1, 2, 3, 4, 5, 6],
    });

    setIsAddingReminder(false);
    setNewTitle('');
    setNewDesc('');
  };

  const handleTestTrigger = async (reminder: StudyReminder) => {
    await addCustomNotification(
      `🔔 Study Interval: ${reminder.title}`,
      reminder.description || 'Time for your scheduled active recall study session.',
      'mcq_challenge',
      reminder.targetType === 'drug' ? 'drugs' : reminder.targetType === 'flashcard' ? 'flashcards' : 'notes'
    );
  };

  const getIcon = (type: NotificationType) => {
    switch (type) {
      case 'announcement':
        return <Megaphone className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
      case 'mcq_challenge':
      case 'new_mcq':
        return <CheckSquare className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case 'new_note':
        return <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'pharma_news':
        return <Newspaper className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
      case 'new_research':
        return <Microscope className="w-4 h-4 text-teal-600 dark:text-teal-400" />;
      case 'qa_reply':
        return <HelpCircle className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
      case 'moderation':
        return <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
      default:
        return <Bell className="w-4 h-4 text-slate-600 dark:text-slate-400" />;
    }
  };

  const filteredNotifications = (notifications || []).filter((n) => {
    if (filter === 'unread') return !n.isRead;
    if (filter === 'announcements') return n.type === 'announcement';
    return true;
  });

  const handleItemClick = async (notif: AppNotification) => {
    if (!notif.isRead) {
      await markAsRead(notif.id);
    }
    if (notif.link) {
      onNavigate(notif.link);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/60 backdrop-blur-xs flex justify-end animate-fade-in">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 transition-colors">
        {/* Drawer Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white font-serif">
                Activity & Study Alerts
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Study intervals, new monographs, and feed
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                {unreadCount} new
              </span>
            )}
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Switcher (Notifications vs Study Reminders) */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 pt-2">
          <button
            onClick={() => setActiveTab('notifications')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'notifications'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Notifications ({notifications.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('reminders')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'reminders'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Study Intervals ({studyReminders.length})</span>
          </button>
        </div>

        {/* TAB 1: NOTIFICATIONS FEED */}
        {activeTab === 'notifications' && (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Filter and Actions */}
            <div className="px-4 py-2 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <div className="flex gap-1.5">
                <button
                  onClick={() => setFilter('all')}
                  className={`px-2.5 py-1 rounded-md font-medium text-[11px] transition ${
                    filter === 'all'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  All ({notifications.length})
                </button>
                <button
                  onClick={() => setFilter('unread')}
                  className={`px-2.5 py-1 rounded-md font-medium text-[11px] transition ${
                    filter === 'unread'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Unread ({unreadCount})
                </button>
                <button
                  onClick={() => setFilter('announcements')}
                  className={`px-2.5 py-1 rounded-md font-medium text-[11px] transition ${
                    filter === 'announcements'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Broadcasts
                </button>
              </div>

              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold flex items-center gap-1 text-[11px]"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            {/* Notification List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 p-2 custom-scrollbar">
              {topicAlerts.length > 0 && (
                <div className="mb-2 space-y-1">
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                    Published Research Topic Alerts ({topicAlerts.filter((a) => !a.isRead).length} unread)
                  </div>
                  {topicAlerts.slice(0, 6).map((alert) => (
                    <div
                      key={alert.notificationId}
                      onClick={async () => {
                        if (!alert.isRead) {
                          await KnowledgeIntelligenceClient.markPublicTopicNotificationRead(alert.notificationId);
                          setTopicAlerts((prev) =>
                            prev.map((x) =>
                              x.notificationId === alert.notificationId ? { ...x, isRead: true } : x
                            )
                          );
                        }
                        onNavigate('research');
                        onClose();
                      }}
                      className={`p-3 rounded-xl transition cursor-pointer border ${
                        alert.isRead
                          ? 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800'
                          : 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-200 dark:border-teal-900'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <Microscope className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                            {alert.paperTitle}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                            {alert.message}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {alert.discipline} · {new Date(alert.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {filteredNotifications.length === 0 && topicAlerts.length === 0 ? (
                <div className="text-center py-16 px-4">
                  <Bell className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                    No notifications in this view
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                    You will be notified when new notes, PYQ MCQs, or drug monographs are published.
                  </p>
                </div>
              ) : (
                filteredNotifications.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    className={`p-3.5 rounded-xl transition cursor-pointer mb-1 border group relative ${
                      item.isRead
                        ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 border-transparent'
                        : 'bg-emerald-50/60 dark:bg-emerald-950/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border-emerald-100 dark:border-emerald-900 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 p-2 rounded-lg bg-white dark:bg-slate-800 shadow-2xs border border-slate-100 dark:border-slate-700 shrink-0">
                        {getIcon(item.type)}
                      </div>
                      <div className="flex-1 min-w-0 pr-6">
                        <div className="flex items-center gap-2 flex-wrap mb-0.5">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            {item.title}
                          </h4>
                          {item.targetAudience && item.targetAudience !== 'all' && (
                            <span className="px-1.5 py-0.2 rounded bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 text-[9px] font-semibold uppercase">
                              {item.targetAudience}
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mb-2 line-clamp-2">
                          {item.message}
                        </p>

                        <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
                          <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                          {item.link && (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 group-hover:underline">
                              <span>Open</span>
                              <ExternalLink className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteNotification(item.id);
                        }}
                        className="absolute top-3 right-3 text-slate-300 dark:text-slate-600 hover:text-rose-600 dark:hover:text-rose-400 opacity-0 group-hover:opacity-100 transition p-1"
                        title="Delete notification"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: STUDY REMINDERS & INTERVALS */}
        {activeTab === 'reminders' && (
          <div className="flex-1 flex flex-col min-h-0 p-3 space-y-3 overflow-y-auto custom-scrollbar">
            {/* Quick Action: Add Study Interval */}
            {!isAddingReminder ? (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    Active Recall Study Intervals
                  </h4>
                  <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                    Set spaced reminders for monographs & notes
                  </p>
                </div>
                <button
                  onClick={() => setIsAddingReminder(true)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition flex items-center gap-1 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Timer</span>
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleCreateReminder}
                className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3 animate-fade-in"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Schedule New Study Interval
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsAddingReminder(false)}
                    className="text-slate-400 hover:text-slate-600 text-xs"
                  >
                    Cancel
                  </button>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Study Goal / Topic Title*
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Spaced review: Cephalosporin SAR"
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Interval (Minutes)
                    </label>
                    <select
                      value={newInterval}
                      onChange={(e) => setNewInterval(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    >
                      <option value={25}>25 Min (Pomodoro)</option>
                      <option value={45}>45 Min (Standard)</option>
                      <option value={60}>60 Min (Deep Study)</option>
                      <option value={120}>2 Hours</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Target Subject
                    </label>
                    <select
                      value={newTargetType}
                      onChange={(e) => setNewTargetType(e.target.value as any)}
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    >
                      <option value="drug">Drug Monograph</option>
                      <option value="note">Syllabus Note</option>
                      <option value="flashcard">Flashcard Deck</option>
                      <option value="mcq">MCQ Practice</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold"
                  >
                    Save Study Interval
                  </button>
                </div>
              </form>
            )}

            {/* List of Active Reminders */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block px-1">
                Active Study Timers ({studyReminders.length})
              </span>

              {studyReminders.map((reminder) => (
                <div
                  key={reminder.id}
                  className="p-3.5 bg-white dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 uppercase">
                          {reminder.targetType}
                        </span>
                        {reminder.intervalMinutes && (
                          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            Every {reminder.intervalMinutes}m
                          </span>
                        )}
                      </div>
                      <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                        {reminder.title}
                      </h5>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {reminder.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Active toggle */}
                      <button
                        onClick={() => toggleStudyReminder(reminder.id, !reminder.isActive)}
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                          reminder.isActive ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full bg-white transition-transform ${
                            reminder.isActive ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700 text-[10px] text-slate-400">
                    <span>Scheduled for daily recall</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleTestTrigger(reminder)}
                        className="text-blue-600 dark:text-blue-400 font-semibold hover:underline flex items-center gap-1"
                        title="Simulate timer alert now"
                      >
                        <Play className="w-3 h-3" />
                        <span>Test Alert</span>
                      </button>
                      <button
                        onClick={() => deleteStudyReminder(reminder.id)}
                        className="text-rose-500 hover:text-rose-700 p-1"
                        title="Delete reminder"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
