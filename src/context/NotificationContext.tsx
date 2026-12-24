import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AppNotification, StudyReminder, NoteItem, DrugMonograph } from '../types';
import { DbService } from '../services/dbService';

interface NotificationContextType {
  notifications: AppNotification[];
  studyReminders: StudyReminder[];
  unreadCount: number;
  activeStudyAlert: StudyReminder | null;
  dismissActiveAlert: () => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  addCustomNotification: (title: string, message: string, type?: AppNotification['type'], link?: string) => Promise<void>;
  addStudyReminder: (reminder: Omit<StudyReminder, 'id' | 'createdAt'>) => Promise<void>;
  toggleStudyReminder: (id: string, active: boolean) => Promise<void>;
  deleteStudyReminder: (id: string) => Promise<void>;
  scheduleReminderForDrug: (drug: DrugMonograph, intervalMinutes?: number) => Promise<void>;
  scheduleReminderForNote: (note: NoteItem, intervalMinutes?: number) => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [studyReminders, setStudyReminders] = useState<StudyReminder[]>([]);
  const [activeStudyAlert, setActiveStudyAlert] = useState<StudyReminder | null>(null);

  const refreshNotifications = useCallback(async () => {
    try {
      const [notifs, reminders] = await Promise.all([
        DbService.getNotifications(),
        DbService.getStudyReminders(),
      ]);
      setNotifications(notifs || []);
      setStudyReminders(reminders || []);
    } catch (err) {
      console.warn('Error refreshing notifications:', err);
    }
  }, []);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  // Periodic timer to check study reminders and intervals (every 15 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const currentHours = String(now.getHours()).padStart(2, '0');
      const currentMins = String(now.getMinutes()).padStart(2, '0');
      const currentTimeString = `${currentHours}:${currentMins}`;
      const currentDayOfWeek = now.getDay();

      studyReminders.forEach((reminder) => {
        if (!reminder.isActive) return;

        // Check day match
        if (reminder.daysOfWeek && reminder.daysOfWeek.length > 0) {
          if (!reminder.daysOfWeek.includes(currentDayOfWeek)) return;
        }

        // Check if matching timeString
        const lastTriggered = reminder.lastTriggeredAt ? new Date(reminder.lastTriggeredAt) : null;
        const minutesSinceLastTrigger = lastTriggered
          ? (now.getTime() - lastTriggered.getTime()) / (1000 * 60)
          : 999;

        const timeMatches = reminder.timeString === currentTimeString;
        const intervalMatches =
          reminder.intervalMinutes && minutesSinceLastTrigger >= reminder.intervalMinutes;

        if ((timeMatches && minutesSinceLastTrigger > 2) || (intervalMatches && minutesSinceLastTrigger > 20)) {
          // Trigger reminder
          setActiveStudyAlert(reminder);
          reminder.lastTriggeredAt = now.toISOString();
          DbService.updateStudyReminder(reminder);

          // Add in-app notification
          addCustomNotification(
            `🔔 Study Interval: ${reminder.title}`,
            reminder.description || 'Time for your scheduled active recall study session.',
            'mcq_challenge',
            reminder.targetType === 'drug' ? 'drugs' : reminder.targetType === 'flashcard' ? 'flashcards' : 'notes'
          );
        }
      });
    }, 15000);

    return () => clearInterval(interval);
  }, [studyReminders]);

  const unreadCount = (notifications || []).filter((n) => !n.isRead).length;

  const markAsRead = async (id: string) => {
    try {
      await DbService.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n))
      );
    } catch (err) {
      console.warn('Error marking notification as read:', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await DbService.markAllNotificationsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() }))
      );
    } catch (err) {
      console.warn('Error marking all notifications as read:', err);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await DbService.deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.warn('Error deleting notification:', err);
    }
  };

  const addCustomNotification = async (
    title: string,
    message: string,
    type: AppNotification['type'] = 'announcement',
    link?: string
  ) => {
    const newNotif: AppNotification = {
      id: `notif-${Date.now()}`,
      title,
      message,
      type,
      link,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    try {
      await DbService.addNotification(newNotif);
      setNotifications((prev) => [newNotif, ...prev]);
    } catch (err) {
      console.warn('Error adding custom notification:', err);
      setNotifications((prev) => [newNotif, ...prev]);
    }
  };

  const addStudyReminder = async (reminderData: Omit<StudyReminder, 'id' | 'createdAt'>) => {
    const newReminder: StudyReminder = {
      ...reminderData,
      id: `rem-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    try {
      await DbService.addStudyReminder(newReminder);
      setStudyReminders((prev) => [newReminder, ...prev]);
      await addCustomNotification(
        'Study Reminder Created',
        `Scheduled study reminder for "${newReminder.title}" at ${newReminder.timeString || 'interval'}.`,
        'system'
      );
    } catch (err) {
      console.warn('Error adding study reminder:', err);
    }
  };

  const toggleStudyReminder = async (id: string, active: boolean) => {
    try {
      await DbService.toggleStudyReminder(id, active);
      setStudyReminders((prev) =>
        prev.map((r) => (r.id === id ? { ...r, isActive: active } : r))
      );
    } catch (err) {
      console.warn('Error toggling study reminder:', err);
    }
  };

  const deleteStudyReminder = async (id: string) => {
    try {
      await DbService.deleteStudyReminder(id);
      setStudyReminders((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.warn('Error deleting study reminder:', err);
    }
  };

  const scheduleReminderForDrug = async (drug: DrugMonograph, intervalMinutes = 45) => {
    const reminder: Omit<StudyReminder, 'id' | 'createdAt'> = {
      title: `Review Monograph: ${drug.genericName}`,
      description: `Active recall on indications, mechanism of action, and counseling points for ${drug.genericName}.`,
      targetType: 'drug',
      targetId: drug.id,
      targetTitle: drug.genericName,
      timeString: '20:00',
      intervalMinutes,
      daysOfWeek: [1, 2, 3, 4, 5],
      isActive: true,
    };
    await addStudyReminder(reminder);
  };

  const scheduleReminderForNote = async (note: NoteItem, intervalMinutes = 30) => {
    const reminder: Omit<StudyReminder, 'id' | 'createdAt'> = {
      title: `Study Session: ${note.title}`,
      description: `Spaced review for ${note.topic} in ${note.subjectId}.`,
      subjectId: note.subjectId,
      targetType: 'note',
      targetId: note.id,
      targetTitle: note.title,
      timeString: '19:00',
      intervalMinutes,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      isActive: true,
    };
    await addStudyReminder(reminder);
  };

  const dismissActiveAlert = () => {
    setActiveStudyAlert(null);
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        studyReminders,
        unreadCount,
        activeStudyAlert,
        dismissActiveAlert,
        markAsRead,
        markAllAsRead,
        deleteNotification,
        addCustomNotification,
        addStudyReminder,
        toggleStudyReminder,
        deleteStudyReminder,
        scheduleReminderForDrug,
        scheduleReminderForNote,
        refreshNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = (): NotificationContextType => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
