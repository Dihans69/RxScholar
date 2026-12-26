import React, { useState } from 'react';
import { ShieldAlert, Bell, Save, AlertCircle, CheckCircle2, Wrench } from 'lucide-react';
import type {
  NotificationConfig,
  SafetyServiceEntry,
  ServiceAccessTier,
  SosGlobalSettings,
} from '../../../types/masterAdmin';

interface MasterSafetyAndCommsViewProps {
  safetyServices: SafetyServiceEntry[];
  sosSettings: SosGlobalSettings;
  notifications: NotificationConfig;
  busy: boolean;
  onSaveSafety: (next: SafetyServiceEntry[]) => Promise<void>;
  onSaveSos: (next: SosGlobalSettings) => Promise<void>;
  onSaveNotifications: (next: NotificationConfig) => Promise<void>;
  onJumpToAdminTab?: (tabId: string) => void;
}

const statusBadge = (status: SafetyServiceEntry['runtimeStatus']) => {
  if (status === 'operational') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
        <CheckCircle2 className="w-3 h-3" /> Operational (Web)
      </span>
    );
  }
  if (status === 'external_setup_required') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
        <AlertCircle className="w-3 h-3" /> External Credentials Required
      </span>
    );
  }
  if (status === 'build_required') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
        <Wrench className="w-3 h-3" /> Build Required (No Native Project)
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] font-bold">
      Disabled
    </span>
  );
};

export const MasterSafetyAndCommsView: React.FC<MasterSafetyAndCommsViewProps> = ({
  safetyServices,
  sosSettings,
  notifications,
  busy,
  onSaveSafety,
  onSaveSos,
  onSaveNotifications,
  onJumpToAdminTab,
}) => {
  const [services, setServices] = useState<SafetyServiceEntry[]>(safetyServices);
  const [sos, setSos] = useState<SosGlobalSettings>(sosSettings);
  const [comms, setComms] = useState<NotificationConfig>(notifications);
  const [subTab, setSubTab] = useState<'services' | 'parameters' | 'notifications'>('services');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'services', label: 'Safety & Alert Services', icon: ShieldAlert },
          { id: 'parameters', label: 'Safety / SOS Parameters', icon: Wrench },
          { id: 'notifications', label: 'Channels & Templates', icon: Bell },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === t.id ? 'bg-rose-600 text-white' : 'bg-slate-900 text-slate-300 border border-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'services' && (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-[11px] text-amber-200 flex items-center justify-between gap-3">
            <span>
              <strong>Honest Capability Separation:</strong> RxScholar is a web-only platform. Live clinical safety modules work immediately; Email/SMS/WhatsApp require external provider credentials; Native Android SOS/GPS hardware features are marked <code className="font-mono">BUILD_REQUIRED</code>.
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveSafety(services)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold whitespace-nowrap cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Services
            </button>
          </div>

          {services.map((svc) => (
            <div key={svc.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base">{svc.icon}</span>
                    <span className="font-bold text-sm text-white">{svc.name}</span>
                    {statusBadge(svc.runtimeStatus)}
                  </div>
                  <p className="text-[11px] text-slate-400">{svc.description}</p>
                  <p className="text-[11px] text-slate-300 italic">{svc.statusNote}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={svc.enabled}
                      disabled={svc.capability === 'BUILD_REQUIRED'}
                      onChange={(e) =>
                        setServices((prev) =>
                          prev.map((s) => (s.id === svc.id ? { ...s, enabled: e.target.checked } : s))
                        )
                      }
                    />
                    {svc.enabled ? 'Enabled' : 'Disabled'}
                  </label>
                  <select
                    value={svc.accessTier}
                    onChange={(e) =>
                      setServices((prev) =>
                        prev.map((s) =>
                          s.id === svc.id ? { ...s, accessTier: e.target.value as ServiceAccessTier } : s
                        )
                      )
                    }
                    className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    <option value="free">free</option>
                    <option value="premium">premium</option>
                    <option value="subscription_required">subscription required</option>
                    <option value="usage_based">usage based</option>
                    <option value="temporarily_free">temporarily free</option>
                    <option value="promotional">promotional</option>
                  </select>
                  {svc.integrationId && onJumpToAdminTab && (
                    <button
                      type="button"
                      onClick={() => onJumpToAdminTab('api-integrations')}
                      className="px-2.5 py-1 rounded-lg bg-sky-600/20 text-sky-300 border border-sky-500/30 cursor-pointer"
                    >
                      Configure API Key
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'parameters' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 text-xs">
          <div className="text-[11px] text-amber-300 bg-amber-950/30 border border-amber-500/30 p-2.5 rounded-lg">
            These configuration parameters are stored centrally and ready for future web/mobile safety integrations. Hardware camera, microphone, and background GPS capture require a native mobile build (<code className="font-mono">BUILD_REQUIRED</code>).
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                ['defaultTimerMinutes', 'Default Safety Timer (min)'],
                ['maxTimerMinutes', 'Max Safety Timer (min)'],
                ['reminderIntervalMinutes', 'Reminder Interval (min)'],
                ['trustedContactsMax', 'Max Trusted Contacts'],
                ['locationUpdateIntervalSeconds', 'Location Interval (sec)'],
                ['evidencePhotoIntervalSeconds', 'Photo Interval (sec)'],
                ['evidenceMaxPhotos', 'Max Evidence Photos'],
                ['evidenceRetentionDays', 'Retention Policy (days)'],
                ['duplicateDispatchGuardSeconds', 'Duplicate Alert Guard (sec)'],
              ] as Array<[keyof SosGlobalSettings, string]>
            ).map(([key, label]) => (
              <label key={key} className="space-y-1">
                <span className="text-slate-400 font-semibold">{label}</span>
                <input
                  type="number"
                  min={0}
                  value={Number(sos[key])}
                  onChange={(e) => setSos((p) => ({ ...p, [key]: Math.max(0, Number(e.target.value)) }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                />
              </label>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="text-slate-400 font-semibold">Primary Alert Channel</span>
              <select
                value={sos.primaryAlertChannel}
                onChange={(e) =>
                  setSos((p) => ({
                    ...p,
                    primaryAlertChannel: e.target.value as SosGlobalSettings['primaryAlertChannel'],
                  }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              >
                <option value="in_app">In-App (Operational)</option>
                <option value="email">Email (Setup Required)</option>
                <option value="sms">SMS (Setup Required)</option>
                <option value="whatsapp">WhatsApp (Setup Required)</option>
                <option value="push">Push (Build Required)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400 font-semibold">Fallback Channel</span>
              <select
                value={sos.fallbackAlertChannel}
                onChange={(e) =>
                  setSos((p) => ({
                    ...p,
                    fallbackAlertChannel: e.target.value as SosGlobalSettings['fallbackAlertChannel'],
                  }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              >
                <option value="in_app">In-App (Operational)</option>
                <option value="email">Email</option>
                <option value="sms">SMS</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="none">None</option>
              </select>
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveSos(sos)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Safety Parameters
            </button>
          </div>
        </div>
      )}

      {subTab === 'notifications' && (
        <div className="space-y-4 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">Notification Channels</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => onSaveNotifications(comms)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save Notifications
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {comms.channels.map((ch) => (
                <div key={ch.id} className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-100">{ch.name}</span>
                    <input
                      type="checkbox"
                      checked={ch.enabled}
                      disabled={ch.capability === 'BUILD_REQUIRED'}
                      onChange={(e) =>
                        setComms((prev) => ({
                          ...prev,
                          channels: prev.channels.map((c) =>
                            c.id === ch.id ? { ...c, enabled: e.target.checked } : c
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="text-[10px] text-slate-400">Provider: {ch.provider}</div>
                  <div className="text-[10px] text-amber-300">{ch.statusNote}</div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <label className="space-y-1">
                <span className="text-slate-400 font-semibold">Sender Name</span>
                <input
                  value={comms.senderName}
                  onChange={(e) => setComms((p) => ({ ...p, senderName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 font-semibold">Sender Email</span>
                <input
                  type="email"
                  value={comms.senderEmail}
                  onChange={(e) => setComms((p) => ({ ...p, senderEmail: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                />
              </label>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="font-bold text-white">Message Templates</div>
            {comms.templates.map((tpl) => (
              <div key={tpl.id} className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-100">{tpl.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-sky-300">
                      {tpl.channel}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-400">
                      {tpl.eventKey}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={tpl.enabled}
                    onChange={(e) =>
                      setComms((prev) => ({
                        ...prev,
                        templates: prev.templates.map((t) =>
                          t.id === tpl.id ? { ...t, enabled: e.target.checked } : t
                        ),
                      }))
                    }
                  />
                </div>
                <input
                  value={tpl.subject}
                  onChange={(e) =>
                    setComms((prev) => ({
                      ...prev,
                      templates: prev.templates.map((t) =>
                        t.id === tpl.id ? { ...t, subject: e.target.value } : t
                      ),
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  placeholder="Subject"
                />
                <textarea
                  rows={2}
                  value={tpl.body}
                  onChange={(e) =>
                    setComms((prev) => ({
                      ...prev,
                      templates: prev.templates.map((t) =>
                        t.id === tpl.id ? { ...t, body: e.target.value } : t
                      ),
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
