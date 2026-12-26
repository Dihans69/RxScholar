import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { masterAdminClient, MasterAdminStatePayload } from '../../../services/masterAdminClient';
import type { FeatureManifestInput, MasterPlatformConfig } from '../../../types/masterAdmin';
import { MasterConfigBar } from './MasterConfigBar';
import { MasterIdentityBrandingView } from './MasterIdentityBrandingView';
import { MasterFeatureAndSettingsView } from './MasterFeatureAndSettingsView';
import { MasterPageAndNavBuilderView } from './MasterPageAndNavBuilderView';
import { MasterSafetyAndCommsView } from './MasterSafetyAndCommsView';
import { MasterAiWorkflowAndRolesView } from './MasterAiWorkflowAndRolesView';
import { MasterOpsSecurityBackupView } from './MasterOpsSecurityBackupView';
import { FirstTimeSetupWizard } from './FirstTimeSetupWizard';
import { SetupHealthAndSyncView } from './SetupHealthAndSyncView';

export type MasterControlSection =
  | 'master-setup-wizard'
  | 'master-setup-health'
  | 'master-sync-monitor'
  | 'master-identity'
  | 'master-features'
  | 'master-settings'
  | 'master-pages'
  | 'master-navigation'
  | 'master-safety'
  | 'master-ai-prompts'
  | 'master-workflows'
  | 'master-roles'
  | 'master-monitoring'
  | 'master-backups'
  | 'master-versions'
  | 'master-capabilities';

interface MasterControlCenterProps {
  section: MasterControlSection;
  onSelectSection: (section: MasterControlSection) => void;
  onJumpToAdminTab?: (tabId: string) => void;
}

const SECTION_META: Record<MasterControlSection, { title: string; subtitle: string }> = {
  'master-setup-wizard': {
    title: 'First-Time Master Admin Setup Wizard',
    subtitle: 'Interactive 14-stage scanner detecting your actual stack, Firebase rules, credentials, domains, and readiness.',
  },
  'master-setup-health': {
    title: 'Setup & System Health Centre',
    subtitle: 'Persistent diagnostics dashboard, clickable status health tiles, and auto-generated setup guides.',
  },
  'master-sync-monitor': {
    title: 'Propagation & Client Sync Monitor',
    subtitle: 'Verify published configuration versions reaching connected web and mobile-web clients in real time.',
  },
  'master-identity': {
    title: 'Identity, Branding & Theme Designer',
    subtitle: 'Manage display names, logos, theme presets, colors, typography, maintenance mode, and notice banners.',
  },
  'master-features': {
    title: 'Dynamic Feature Registry',
    subtitle: 'Enable/disable, hide, place in maintenance, set access tier/limits, and register future modules with live API enforcement.',
  },
  'master-settings': {
    title: 'Schema-Driven Universal Settings',
    subtitle: 'Auto-generated typed controls for runtime platform settings with instant default resets.',
  },
  'master-pages': {
    title: 'Safe Visual Page Builder & CMS',
    subtitle: 'Create custom structured pages (no raw HTML/scripts) and edit legal/info content blocks.',
  },
  'master-navigation': {
    title: 'Navigation Manager',
    subtitle: 'Reorder, rename, badge, hide, or link custom pages in the sidebar dynamically.',
  },
  'master-safety': {
    title: 'Safety, Alerts & Communications',
    subtitle: 'Manage real RxScholar safety modules, external alert credentials, templates, and build-required native slots.',
  },
  'master-ai-prompts': {
    title: 'AI Models & Versioned Prompt Manager',
    subtitle: 'Configure providers, models, quotas, cost limits, and version-controlled system prompts.',
  },
  'master-workflows': {
    title: 'No-Code Workflow Automation',
    subtitle: 'Safe allowlisted IF/THEN automation rules with dry-run testing and execution logs.',
  },
  'master-roles': {
    title: 'Custom Admin Roles & Permissions',
    subtitle: 'Manage scoped admin roles while keeping Master Admin and Super Admin protected.',
  },
  'master-monitoring': {
    title: 'Live System Monitoring & Master Audit Trail',
    subtitle: 'Inspect runtime health, memory, feature counts, integration status, and config change history.',
  },
  'master-backups': {
    title: 'Backup & Recovery Center',
    subtitle: 'Create SHA-256 verified JSON backups, download snapshots, and restore safely.',
  },
  'master-versions': {
    title: 'Version History & One-Click Rollback',
    subtitle: 'Browse every published configuration snapshot and roll back instantly.',
  },
  'master-capabilities': {
    title: 'Capability & Build Requirement Tracker',
    subtitle: 'Transparently separate live remote-editable features from external setups and native mobile builds.',
  },
};

export const MasterControlCenter: React.FC<MasterControlCenterProps> = ({
  section,
  onSelectSection,
  onJumpToAdminTab,
}) => {
  const [state, setState] = useState<MasterAdminStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const notifyLiveApp = () => {
    window.dispatchEvent(new Event('rxscholar-master-config-updated'));
  };

  const loadState = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const next = await masterAdminClient.getState();
      setState(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Master Admin state.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const saveSection = async (key: keyof MasterPlatformConfig, value: unknown) => {
    setBusy(true);
    setError('');
    try {
      const next = await masterAdminClient.saveDraftSection(key, value);
      setState(next);
      showToast(`Saved "${String(key)}" to draft. Click Publish Changes to apply live.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async (summary: string) => {
    setBusy(true);
    setError('');
    try {
      const res = await masterAdminClient.publishDraft(summary);
      setState(res.state);
      notifyLiveApp();
      showToast(`Published v${res.state.versionNumber} live!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDiscard = async () => {
    setBusy(true);
    setError('');
    try {
      const next = await masterAdminClient.discardDraft();
      setState(next);
      showToast('Draft reverted to current live configuration.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to discard draft.');
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async (versionId: string) => {
    setBusy(true);
    setError('');
    try {
      const next = await masterAdminClient.rollback(versionId);
      setState(next);
      notifyLiveApp();
      showToast(`Rolled back and published as v${next.versionNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rollback failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreBackup = async (backupId: string) => {
    setBusy(true);
    setError('');
    try {
      const next = await masterAdminClient.restoreBackup(backupId);
      setState(next);
      notifyLiveApp();
      showToast(`Backup restored and published as v${next.versionNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestorePrompt = async (promptId: string, version: number) => {
    setBusy(true);
    setError('');
    try {
      const next = await masterAdminClient.restorePromptVersion(promptId, version);
      setState(next);
      showToast(`Restored prompt v${version} into draft.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prompt restore failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterManifest = async (manifest: FeatureManifestInput) => {
    setBusy(true);
    setError('');
    try {
      const next = await masterAdminClient.registerFeatureManifest(manifest);
      setState(next);
      showToast(`Registered feature "${manifest.name}" into draft.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Feature registration failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
        <span className="text-xs font-medium">Loading Universal Master Admin Control Center...</span>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="p-6 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs space-y-2">
        <div className="font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> Failed to initialize Master Control Center
        </div>
        <p>{error || 'Please ensure you are signed in with Master Admin permissions.'}</p>
        <button
          type="button"
          onClick={loadState}
          className="px-3 py-1.5 rounded bg-rose-600 text-white font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const meta = SECTION_META[section];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white tracking-tight">{meta.title}</h2>
          <p className="text-xs text-slate-400">{meta.subtitle}</p>
        </div>
        {onJumpToAdminTab && (
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            {[
              ['payments', 'Payments'],
              ['studio-pricing', 'Pricing'],
              ['api-integrations', 'API Vault'],
              ['security-logs', 'Security Logs'],
            ].map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => onJumpToAdminTab(tabId)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-semibold cursor-pointer"
              >
                {label} <ArrowRight className="w-2.5 h-2.5" />
              </button>
            ))}
          </div>
        )}
      </div>

      <MasterConfigBar
        state={state}
        busy={busy}
        onValidate={() => masterAdminClient.validateDraft()}
        onPublish={handlePublish}
        onDiscard={handleDiscard}
        onJumpToVersions={() => onSelectSection('master-versions')}
      />

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {section === 'master-setup-wizard' && (
        <FirstTimeSetupWizard
          identity={state.draft.appIdentity}
          busy={busy}
          onSaveIdentity={(next) => saveSection('appIdentity', next)}
          onPublishDraft={handlePublish}
          onJumpToMasterSection={(sec) => onSelectSection(sec as MasterControlSection)}
          onJumpToAdminTab={onJumpToAdminTab}
        />
      )}

      {(section === 'master-setup-health' || section === 'master-sync-monitor') && (
        <SetupHealthAndSyncView
          mode={section === 'master-setup-health' ? 'health' : 'sync'}
          onOpenWizard={() => onSelectSection('master-setup-wizard')}
          onJumpToMasterSection={(sec) => onSelectSection(sec as MasterControlSection)}
          onJumpToAdminTab={onJumpToAdminTab}
        />
      )}

      {section === 'master-identity' && (
        <MasterIdentityBrandingView
          key={`id-${state.versionNumber}-${state.hasUnpublishedChanges}`}
          identity={state.draft.appIdentity}
          branding={state.draft.branding}
          theme={state.draft.theme}
          maintenance={state.draft.maintenance}
          busy={busy}
          onSaveSection={saveSection}
        />
      )}

      {(section === 'master-features' || section === 'master-settings') && (
        <MasterFeatureAndSettingsView
          key={`${section}-${state.versionNumber}-${state.draft.featureRegistry.length}`}
          mode={section === 'master-features' ? 'features' : 'settings'}
          features={state.draft.featureRegistry}
          settings={state.draft.universalSettings}
          busy={busy}
          onSaveFeatures={(next) => saveSection('featureRegistry', next)}
          onSaveSettings={(next) => saveSection('universalSettings', next)}
          onRegisterManifest={handleRegisterManifest}
          onJumpToAdminTab={onJumpToAdminTab}
        />
      )}

      {(section === 'master-pages' || section === 'master-navigation') && (
        <MasterPageAndNavBuilderView
          key={`${section}-${state.versionNumber}-${state.draft.pages.length}-${state.draft.navigation.length}`}
          mode={section === 'master-pages' ? 'pages' : 'navigation'}
          navigation={state.draft.navigation}
          pages={state.draft.pages}
          contentBlocks={state.draft.contentBlocks}
          busy={busy}
          onSaveNavigation={(next) => saveSection('navigation', next)}
          onSavePages={(next) => saveSection('pages', next)}
          onSaveContentBlocks={(next) => saveSection('contentBlocks', next)}
        />
      )}

      {section === 'master-safety' && (
        <MasterSafetyAndCommsView
          key={`safety-${state.versionNumber}`}
          safetyServices={state.draft.safetyServices}
          sosSettings={state.draft.sosSettings}
          notifications={state.draft.notifications}
          busy={busy}
          onSaveSafety={(next) => saveSection('safetyServices', next)}
          onSaveSos={(next) => saveSection('sosSettings', next)}
          onSaveNotifications={(next) => saveSection('notifications', next)}
          onJumpToAdminTab={onJumpToAdminTab}
        />
      )}

      {(section === 'master-ai-prompts' || section === 'master-workflows' || section === 'master-roles') && (
        <MasterAiWorkflowAndRolesView
          key={`${section}-${state.versionNumber}-${state.draft.workflows.length}-${state.draft.adminRoles.length}`}
          mode={section === 'master-ai-prompts' ? 'ai' : section === 'master-workflows' ? 'workflows' : 'roles'}
          aiConfig={state.draft.aiConfig}
          workflows={state.draft.workflows}
          adminRoles={state.draft.adminRoles}
          busy={busy}
          onSaveAiConfig={(next) => saveSection('aiConfig', next)}
          onRestorePrompt={handleRestorePrompt}
          onSaveWorkflows={(next) => saveSection('workflows', next)}
          onSaveRoles={(next) => saveSection('adminRoles', next)}
        />
      )}

      {(section === 'master-monitoring' ||
        section === 'master-backups' ||
        section === 'master-versions' ||
        section === 'master-capabilities') && (
        <MasterOpsSecurityBackupView
          key={`${section}-${state.versionNumber}-${state.draft.buildRequests.length}`}
          mode={
            section === 'master-monitoring'
              ? 'monitoring'
              : section === 'master-backups'
              ? 'backups'
              : section === 'master-versions'
              ? 'versions'
              : 'capabilities'
          }
          buildRequests={state.draft.buildRequests}
          busy={busy}
          onRollback={handleRollback}
          onRestoreBackup={handleRestoreBackup}
          onSaveBuildRequests={(next) => saveSection('buildRequests', next)}
        />
      )}
    </div>
  );
};
