import React, { useState, useEffect, useMemo } from 'react';
import {
  Key,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Save,
  Lock,
  Zap,
  Plus,
  Search,
  Trash2,
  Sliders,
  Info,
  Power,
  X,
  Clock,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { adminAuthService } from '../../services/adminAuthService';
import {
  AdminSession,
  INTEGRATION_CATEGORIES,
  IntegrationCategory,
  IntegrationConfigDoc,
  IntegrationConnectionStatus,
  IntegrationPublicConfig,
} from '../../types';

interface Props {
  session: AdminSession;
}

const STATUS_BADGE_MAP: Record<
  IntegrationConnectionStatus,
  { label: string; className: string }
> = {
  connected: {
    label: 'Connected',
    className: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/70',
  },
  disconnected: {
    label: 'Ready / Untested',
    className: 'bg-sky-950/80 text-sky-300 border-sky-700/70',
  },
  error: {
    label: 'Connection Error',
    className: 'bg-rose-950/80 text-rose-300 border-rose-700/70',
  },
  not_configured: {
    label: 'Not Configured',
    className: 'bg-amber-950/80 text-amber-300 border-amber-700/70',
  },
  disabled: {
    label: 'Disabled',
    className: 'bg-slate-800 text-slate-400 border-slate-700',
  },
};

function formatDateTime(ts?: unknown): string {
  if (!ts) return 'Never';
  const d =
    typeof ts === 'string' || typeof ts === 'number'
      ? new Date(ts)
      : ts instanceof Date
      ? ts
      : typeof (ts as { toDate?: () => Date }).toDate === 'function'
      ? (ts as { toDate: () => Date }).toDate()
      : new Date(String(ts));
  if (Number.isNaN(d.getTime())) return 'Never';
  return d.toLocaleString();
}

export const AdminApiIntegrationsManager: React.FC<Props> = ({ session }) => {
  const [items, setItems] = useState<IntegrationConfigDoc[]>([]);
  const [canManageSecrets, setCanManageSecrets] = useState<boolean>(
    session.role === 'SUPER_ADMIN' || session.permissions?.manageIntegrationSecrets === true
  );
  const [backendMode, setBackendMode] = useState<'cloud_functions' | 'express_vault'>('express_vault');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [bannerMessage, setBannerMessage] = useState<string>('');

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  // Expanded instructions & actions state
  const [expandedInstructions, setExpandedInstructions] = useState<Record<string, boolean>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Edit Public Config Modal
  const [editingConfigItem, setEditingConfigItem] = useState<IntegrationConfigDoc | null>(null);
  const [configName, setConfigName] = useState('');
  const [configDescription, setConfigDescription] = useState('');
  const [configCategory, setConfigCategory] = useState<IntegrationCategory>('AI Services');
  const [configPublic, setConfigPublic] = useState<IntegrationPublicConfig>({});
  const [configOtherText, setConfigOtherText] = useState('');
  const [configDocsUrl, setConfigDocsUrl] = useState('');
  const [configInstructions, setConfigInstructions] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Rotate / Replace Secrets Modal (password-only, never reveals previous values)
  const [secretModalItem, setSecretModalItem] = useState<IntegrationConfigDoc | null>(null);
  const [secretApiKey, setSecretApiKey] = useState('');
  const [secretKeyVal, setSecretKeyVal] = useState('');
  const [secretWebhookVal, setSecretWebhookVal] = useState('');
  const [savingSecret, setSavingSecret] = useState(false);

  // Add Integration Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newProvider, setNewProvider] = useState('');
  const [newCategory, setNewCategory] = useState<IntegrationCategory>('Other External APIs');
  const [newDescription, setNewDescription] = useState('');
  const [newEndpoint, setNewEndpoint] = useState('');
  const [newProjectId, setNewProjectId] = useState('');
  const [newApplicationId, setNewApplicationId] = useState('');
  const [newModelName, setNewModelName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newSenderId, setNewSenderId] = useState('');
  const [newBucketName, setNewBucketName] = useState('');
  const [newInstructions, setNewInstructions] = useState('');
  const [newDocsUrl, setNewDocsUrl] = useState('');
  const [newApiKeySecret, setNewApiKeySecret] = useState('');
  const [newSecretKeySecret, setNewSecretKeySecret] = useState('');
  const [creatingIntegration, setCreatingIntegration] = useState(false);

  // Delete Confirmation Modal (replaces window.confirm)
  const [deleteTarget, setDeleteTarget] = useState<IntegrationConfigDoc | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadIntegrations = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await adminAuthService.listIntegrations();
      setItems(res.items);
      setCanManageSecrets(res.canManageSecrets);
      setBackendMode(res.backendMode);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to load external integrations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIntegrations();
  }, []);

  const showBanner = (msg: string) => {
    setBannerMessage(msg);
    setTimeout(() => setBannerMessage(''), 4000);
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && item.connectionStatus !== statusFilter) return false;
      if (q) {
        const hit =
          item.name.toLowerCase().includes(q) ||
          item.provider.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q) ||
          (item.publicConfig?.projectId || '').toLowerCase().includes(q) ||
          (item.publicConfig?.modelName || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, searchQuery, categoryFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = items.length;
    const enabled = items.filter((i) => i.isEnabled).length;
    const connected = items.filter((i) => i.connectionStatus === 'connected').length;
    const errors = items.filter((i) => i.connectionStatus === 'error').length;
    const configured = items.filter((i) => i.isConfigured).length;
    return { total, enabled, connected, errors, configured };
  }, [items]);

  const openEditConfig = (item: IntegrationConfigDoc) => {
    setEditingConfigItem(item);
    setConfigName(item.name);
    setConfigDescription(item.description || '');
    setConfigCategory(item.category);
    setConfigPublic({ ...(item.publicConfig || {}) });
    setConfigOtherText(
      item.publicConfig?.other
        ? Object.entries(item.publicConfig.other)
            .map(([k, v]) => `${k}=${v}`)
            .join('\n')
        : ''
    );
    setConfigDocsUrl(item.documentationUrl || '');
    setConfigInstructions(item.setupInstructions || '');
  };

  const handleSavePublicConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingConfigItem) return;
    setSavingConfig(true);
    setErrorMessage('');
    try {
      const otherMap: Record<string, string> = {};
      configOtherText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .forEach((line) => {
          const idx = line.indexOf('=');
          if (idx > 0) {
            const k = line.slice(0, idx).trim();
            const v = line.slice(idx + 1).trim();
            if (k) otherMap[k] = v;
          }
        });

      const nextPublic: IntegrationPublicConfig = {
        ...configPublic,
        ...(Object.keys(otherMap).length > 0 ? { other: otherMap } : { other: undefined }),
      };

      const updated = await adminAuthService.updateIntegration({
        integrationId: editingConfigItem.integrationId,
        name: configName.trim(),
        description: configDescription.trim(),
        category: configCategory,
        publicConfig: nextPublic,
        documentationUrl: configDocsUrl.trim() || undefined,
        setupInstructions: configInstructions.trim() || undefined,
      });

      setItems((prev) =>
        prev.map((it) => (it.integrationId === updated.integrationId ? updated : it))
      );
      setEditingConfigItem(null);
      showBanner(`Updated configuration for ${updated.name}.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to save configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const openSecretModal = (item: IntegrationConfigDoc) => {
    setSecretModalItem(item);
    setSecretApiKey('');
    setSecretKeyVal('');
    setSecretWebhookVal('');
  };

  const handleRotateSecrets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secretModalItem) return;
    if (!canManageSecrets) {
      setErrorMessage('Only Super Administrators or authorized secret managers can update secrets.');
      return;
    }

    const payload: {
      integrationId: string;
      apiKey?: string;
      secretKey?: string;
      webhookSecret?: string;
    } = { integrationId: secretModalItem.integrationId };

    if (secretApiKey.trim()) payload.apiKey = secretApiKey.trim();
    if (secretKeyVal.trim()) payload.secretKey = secretKeyVal.trim();
    if (secretWebhookVal.trim()) payload.webhookSecret = secretWebhookVal.trim();

    if (!payload.apiKey && !payload.secretKey && !payload.webhookSecret) {
      setErrorMessage('Enter at least one new secret value to replace.');
      return;
    }

    setSavingSecret(true);
    setErrorMessage('');
    try {
      const res = await adminAuthService.updateIntegrationSecrets(payload);
      setItems((prev) =>
        prev.map((it) => (it.integrationId === res.integration.integrationId ? res.integration : it))
      );
      setSecretModalItem(null);
      setSecretApiKey('');
      setSecretKeyVal('');
      setSecretWebhookVal('');
      showBanner(`Encrypted credentials rotated for ${res.integration.name}. Previous secrets remain hidden.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to rotate encrypted credentials.');
    } finally {
      setSavingSecret(false);
    }
  };

  const handleToggle = async (item: IntegrationConfigDoc) => {
    setTogglingId(item.integrationId);
    setErrorMessage('');
    try {
      const updated = await adminAuthService.toggleIntegration(item.integrationId, !item.isEnabled);
      setItems((prev) =>
        prev.map((it) => (it.integrationId === updated.integrationId ? updated : it))
      );
      showBanner(`${updated.name} ${updated.isEnabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to toggle integration state.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleTestConnection = async (item: IntegrationConfigDoc) => {
    setTestingId(item.integrationId);
    setErrorMessage('');
    try {
      const res = await adminAuthService.testIntegrationConnection(item.integrationId);
      setItems((prev) =>
        prev.map((it) => (it.integrationId === res.integration.integrationId ? res.integration : it))
      );
      showBanner(
        `${item.name}: ${res.code} (${res.latencyMs}ms) — ${res.message}`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || `Connection test failed for ${item.name}.`);
    } finally {
      setTestingId(null);
    }
  };

  const handleCreateIntegration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setErrorMessage('Integration name is required.');
      return;
    }
    setCreatingIntegration(true);
    setErrorMessage('');
    try {
      const publicConfig: IntegrationPublicConfig = {};
      if (newEndpoint.trim()) publicConfig.endpoint = newEndpoint.trim();
      if (newProjectId.trim()) publicConfig.projectId = newProjectId.trim();
      if (newApplicationId.trim()) publicConfig.applicationId = newApplicationId.trim();
      if (newModelName.trim()) publicConfig.modelName = newModelName.trim();
      if (newEmail.trim()) publicConfig.email = newEmail.trim();
      if (newSenderId.trim()) publicConfig.senderId = newSenderId.trim();
      if (newBucketName.trim()) publicConfig.bucketName = newBucketName.trim();

      const secretFields: ('apiKey' | 'secretKey')[] = [];
      const secrets: { apiKey?: string; secretKey?: string } = {};
      if (newApiKeySecret.trim()) {
        secretFields.push('apiKey');
        secrets.apiKey = newApiKeySecret.trim();
      }
      if (newSecretKeySecret.trim()) {
        secretFields.push('secretKey');
        secrets.secretKey = newSecretKeySecret.trim();
      }

      const requiredFields: string[] = [];
      if (publicConfig.endpoint) requiredFields.push('endpoint');
      if (secrets.apiKey) requiredFields.push('apiKey');

      const created = await adminAuthService.createIntegration({
        name: newName.trim(),
        provider: (newProvider.trim() || newName.trim()).toLowerCase(),
        category: newCategory,
        description: newDescription.trim(),
        publicConfig,
        requiredFields,
        secretFields,
        secrets: Object.keys(secrets).length > 0 ? secrets : undefined,
        documentationUrl: newDocsUrl.trim() || undefined,
        setupInstructions: newInstructions.trim() || undefined,
        isEnabled: true,
      });

      setItems((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setShowAddModal(false);
      setNewName('');
      setNewProvider('');
      setNewDescription('');
      setNewEndpoint('');
      setNewProjectId('');
      setNewApplicationId('');
      setNewModelName('');
      setNewEmail('');
      setNewSenderId('');
      setNewBucketName('');
      setNewInstructions('');
      setNewDocsUrl('');
      setNewApiKeySecret('');
      setNewSecretKeySecret('');
      showBanner(`Created integration '${created.name}'.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to create integration.');
    } finally {
      setCreatingIntegration(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMessage('');
    try {
      await adminAuthService.deleteIntegration(deleteTarget.integrationId);
      setItems((prev) => prev.filter((it) => it.integrationId !== deleteTarget.integrationId));
      showBanner(`Deleted integration '${deleteTarget.name}' and purged encrypted secrets.`);
      setDeleteTarget(null);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to delete integration.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100">Settings → API & Integrations</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Centralized encrypted credential vault & dynamic endpoint configuration across all external services.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Vault: {backendMode === 'cloud_functions' ? 'Cloud Functions + Secret Vault' : 'AES-256-GCM Server Vault'}
          </span>

          <button
            onClick={loadIntegrations}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Integration
          </button>
        </div>
      </div>

      {/* KPI Summary Bar */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Total Integrations</p>
          <p className="text-xl font-bold text-slate-100 mt-1">{stats.total}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Enabled</p>
          <p className="text-xl font-bold text-indigo-300 mt-1">{stats.enabled}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Configured</p>
          <p className="text-xl font-bold text-sky-300 mt-1">{stats.configured}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Verified Online</p>
          <p className="text-xl font-bold text-emerald-400 mt-1">{stats.connected}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Attention / Errors</p>
          <p className="text-xl font-bold text-rose-400 mt-1">{stats.errors}</p>
        </div>
      </div>

      {/* Security Policy Banner */}
      {!canManageSecrets ? (
        <div className="bg-amber-950/40 border border-amber-800/60 rounded-xl p-4 flex items-start gap-3">
          <Lock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-bold text-amber-200 uppercase tracking-wider">Secret Rotation Restricted</p>
            <p className="text-amber-300/80 mt-0.5">
              You can edit public endpoints/IDs, enable/disable integrations, and test connectivity. Secret replacement and deletion require Super Administrator or <span className="font-mono">manageIntegrationSecrets</span> permission.
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 flex items-center gap-2.5 text-xs text-slate-300">
          <ShieldAlert className="w-4 h-4 text-indigo-400 shrink-0" />
          <span>
            Zero-Exposure Policy Active: Private API keys, key secrets, and webhook secrets are encrypted server-side and never returned in full after saving (only masked <span className="font-mono text-indigo-300">••••••••1234</span> indicators are shown).
          </span>
        </div>
      )}

      {/* Alerts */}
      {bannerMessage && (
        <div className="bg-emerald-950/50 border border-emerald-700/60 rounded-xl p-3 flex items-center justify-between gap-2 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{bannerMessage}</span>
          </div>
          <button onClick={() => setBannerMessage('')} className="text-emerald-300 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="bg-rose-950/50 border border-rose-700/60 rounded-xl p-3 flex items-center justify-between gap-2 text-xs text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage('')} className="text-rose-300 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by service name, provider, model, project ID, or description..."
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="All">All Categories (9)</option>
          {INTEGRATION_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="All">All Statuses</option>
          <option value="connected">Connected</option>
          <option value="disconnected">Ready / Untested</option>
          <option value="not_configured">Not Configured</option>
          <option value="error">Error</option>
          <option value="disabled">Disabled</option>
        </select>
      </div>

      {/* Integrations Cards Grid */}
      {loading && items.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center text-xs text-slate-400">
          Loading centralized integrations registry...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center text-xs text-slate-400">
          No integrations match the active filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const statusStyle = STATUS_BADGE_MAP[item.connectionStatus] || STATUS_BADGE_MAP.disconnected;
            const isTesting = testingId === item.integrationId;
            const isToggling = togglingId === item.integrationId;
            const instructionsOpen = Boolean(expandedInstructions[item.integrationId]);
            const maskedEntries = Object.entries(item.maskedSecrets || {}).filter(([, v]) => Boolean(v));

            return (
              <div
                key={item.integrationId}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-700 transition"
              >
                <div className="space-y-3">
                  {/* Card Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-100">{item.name}</h3>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-medium">
                          {item.category}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded border font-semibold ${statusStyle.className}`}>
                          {statusStyle.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{item.description || `Provider: ${item.provider}`}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleToggle(item)}
                        disabled={isToggling}
                        title={item.isEnabled ? 'Disable Integration' : 'Enable Integration'}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                          item.isEnabled
                            ? 'bg-emerald-950/60 border-emerald-700/70 text-emerald-300 hover:bg-emerald-900/60'
                            : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        {item.isEnabled ? 'Enabled' : 'Disabled'}
                      </button>

                      {item.documentationUrl && (
                        <a
                          href={item.documentationUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                          title="Open Official Documentation"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Public Configuration Summary */}
                  <div className="bg-slate-950/80 border border-slate-800/90 rounded-lg p-3 space-y-2 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {item.publicConfig?.modelName && (
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Model</span>
                          <span className="font-mono text-slate-200">{item.publicConfig.modelName}</span>
                        </div>
                      )}
                      {item.publicConfig?.projectId && (
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Project ID</span>
                          <span className="font-mono text-slate-200 break-all">{item.publicConfig.projectId}</span>
                        </div>
                      )}
                      {item.publicConfig?.applicationId && (
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Application ID</span>
                          <span className="font-mono text-slate-200 break-all">{item.publicConfig.applicationId}</span>
                        </div>
                      )}
                      {item.publicConfig?.bucketName && (
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Storage Bucket</span>
                          <span className="font-mono text-slate-200 break-all">{item.publicConfig.bucketName}</span>
                        </div>
                      )}
                      {item.publicConfig?.senderId && (
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Sender ID</span>
                          <span className="font-mono text-slate-200">{item.publicConfig.senderId}</span>
                        </div>
                      )}
                      {item.publicConfig?.email && (
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Contact Email</span>
                          <span className="font-mono text-slate-200">{item.publicConfig.email}</span>
                        </div>
                      )}
                      {item.publicConfig?.toolName && (
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Tool Name</span>
                          <span className="font-mono text-slate-200">{item.publicConfig.toolName}</span>
                        </div>
                      )}
                      {item.publicConfig?.environment && (
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Environment</span>
                          <span className="font-mono text-slate-200 uppercase">{item.publicConfig.environment}</span>
                        </div>
                      )}
                      {item.publicConfig?.endpoint && (
                        <div className="sm:col-span-2">
                          <span className="text-[10px] uppercase text-slate-500 block">HTTPS Endpoint</span>
                          <span className="font-mono text-slate-300 break-all">{item.publicConfig.endpoint}</span>
                        </div>
                      )}
                    </div>

                    {/* Masked Secret Indicators */}
                    {(item.secretFields?.length > 0 || maskedEntries.length > 0) && (
                      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                        <span className="text-[10px] uppercase text-slate-500">Encrypted Secrets:</span>
                        {maskedEntries.length > 0 ? (
                          maskedEntries.map(([field, maskedVal]) => (
                            <span
                              key={field}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-950/60 border border-indigo-800/60 text-[11px] font-mono text-indigo-200"
                            >
                              <Lock className="w-2.5 h-2.5 text-indigo-400" />
                              {field}: {maskedVal}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-amber-300/90">No private secret stored yet</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Connection Timestamps & Last Result */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-400">
                    <div className="bg-slate-950/50 border border-slate-800/60 rounded-lg px-2.5 py-1.5">
                      <span className="text-slate-500 block text-[10px]">Last Success</span>
                      <span className="text-emerald-300 font-medium">{formatDateTime(item.lastSuccessfulConnection)}</span>
                    </div>
                    <div className="bg-slate-950/50 border border-slate-800/60 rounded-lg px-2.5 py-1.5">
                      <span className="text-slate-500 block text-[10px]">Last Failure</span>
                      <span className="text-rose-300 font-medium">{formatDateTime(item.lastFailedConnection)}</span>
                    </div>
                    <div className="bg-slate-950/50 border border-slate-800/60 rounded-lg px-2.5 py-1.5">
                      <span className="text-slate-500 block text-[10px] flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" /> Last Updated
                      </span>
                      <span className="text-slate-200 font-medium">{formatDateTime(item.updatedAt)}</span>
                    </div>
                  </div>

                  {item.lastTestMessage && (
                    <div
                      className={`text-[11px] px-3 py-1.5 rounded-lg border ${
                        item.lastErrorCode === 'connection_successful'
                          ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-300'
                          : 'bg-rose-950/30 border-rose-800/50 text-rose-300'
                      }`}
                    >
                      <span className="font-mono font-semibold mr-1.5">[{item.lastErrorCode}]</span>
                      {item.lastTestMessage}
                    </div>
                  )}

                  {/* Collapsible Configuration Instructions */}
                  {item.setupInstructions && (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedInstructions((prev) => ({
                            ...prev,
                            [item.integrationId]: !prev[item.integrationId],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-300 hover:text-indigo-200"
                      >
                        <Info className="w-3.5 h-3.5" />
                        Configuration Instructions
                        {instructionsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                      {instructionsOpen && (
                        <p className="mt-1.5 text-xs text-slate-300 bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 leading-relaxed">
                          {item.setupInstructions}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openEditConfig(item)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg transition"
                    >
                      <Sliders className="w-3.5 h-3.5 text-sky-400" />
                      Edit Config
                    </button>

                    {(item.secretFields?.length > 0 || item.isCustom) && (
                      <button
                        onClick={() => openSecretModal(item)}
                        disabled={!canManageSecrets}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition ${
                          canManageSecrets
                            ? 'bg-indigo-950/60 hover:bg-indigo-900/70 text-indigo-200 border-indigo-700/70'
                            : 'bg-slate-800/50 text-slate-500 border-slate-800 cursor-not-allowed'
                        }`}
                      >
                        <Key className="w-3.5 h-3.5 text-indigo-400" />
                        Update Secrets
                      </button>
                    )}

                    <button
                      onClick={() => handleTestConnection(item)}
                      disabled={isTesting}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg transition"
                    >
                      {isTesting ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-400" />
                      ) : (
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      Test Connection
                    </button>
                  </div>

                  {canManageSecrets && (
                    <button
                      onClick={() => setDeleteTarget(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:text-rose-200 hover:bg-rose-950/60 border border-transparent hover:border-rose-800/60 rounded-lg transition"
                      title="Delete integration configuration"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* EDIT PUBLIC CONFIG MODAL */}
      {editingConfigItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-100">Edit Configuration — {editingConfigItem.name}</h3>
                <p className="text-xs text-slate-400">Non-secret endpoints, project IDs, application IDs, and model settings.</p>
              </div>
              <button onClick={() => setEditingConfigItem(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePublicConfig} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={configName}
                    onChange={(e) => setConfigName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Category</label>
                  <select
                    value={configCategory}
                    onChange={(e) => setConfigCategory(e.target.value as IntegrationCategory)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
                  >
                    {INTEGRATION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Description</label>
                <input
                  type="text"
                  value={configDescription}
                  onChange={(e) => setConfigDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">HTTPS Endpoint</label>
                  <input
                    type="url"
                    value={configPublic.endpoint || ''}
                    onChange={(e) => setConfigPublic((p) => ({ ...p, endpoint: e.target.value }))}
                    placeholder="https://api.example.com"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Model Name</label>
                  <input
                    type="text"
                    value={configPublic.modelName || ''}
                    onChange={(e) => setConfigPublic((p) => ({ ...p, modelName: e.target.value }))}
                    placeholder="gemini-4-hydrogen or gemini-2.5-flash"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Project ID</label>
                  <input
                    type="text"
                    value={configPublic.projectId || ''}
                    onChange={(e) => setConfigPublic((p) => ({ ...p, projectId: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Application ID</label>
                  <input
                    type="text"
                    value={configPublic.applicationId || ''}
                    onChange={(e) => setConfigPublic((p) => ({ ...p, applicationId: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={configPublic.email || ''}
                    onChange={(e) => setConfigPublic((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Tool Name</label>
                  <input
                    type="text"
                    value={configPublic.toolName || ''}
                    onChange={(e) => setConfigPublic((p) => ({ ...p, toolName: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Sender ID</label>
                  <input
                    type="text"
                    value={configPublic.senderId || ''}
                    onChange={(e) => setConfigPublic((p) => ({ ...p, senderId: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Storage Bucket Name</label>
                  <input
                    type="text"
                    value={configPublic.bucketName || ''}
                    onChange={(e) => setConfigPublic((p) => ({ ...p, bucketName: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Environment (optional)</label>
                <input
                  type="text"
                  value={configPublic.environment || ''}
                  onChange={(e) => setConfigPublic((p) => ({ ...p, environment: e.target.value }))}
                  placeholder="test or live"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Additional Service Parameters (key=value per line)</label>
                <textarea
                  rows={2}
                  value={configOtherText}
                  onChange={(e) => setConfigOtherText(e.target.value)}
                  placeholder="firestoreDatabaseId=..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Documentation URL</label>
                <input
                  type="url"
                  value={configDocsUrl}
                  onChange={(e) => setConfigDocsUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Configuration Instructions</label>
                <textarea
                  rows={2}
                  value={configInstructions}
                  onChange={(e) => setConfigInstructions(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingConfigItem(null)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
                >
                  {savingConfig ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Public Config
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ROTATE / REPLACE SECRETS MODAL (ZERO REVEAL) */}
      {secretModalItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-indigo-700/60 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-100">Update Secrets — {secretModalItem.name}</h3>
                <p className="text-xs text-slate-400">Replace credentials securely without revealing existing secrets.</p>
              </div>
              <button onClick={() => setSecretModalItem(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRotateSecrets} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  API Key / Key ID{' '}
                  {secretModalItem.maskedSecrets?.apiKey && (
                    <span className="font-mono text-indigo-300 ml-1">
                      (Current: {secretModalItem.maskedSecrets.apiKey})
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={secretApiKey}
                  onChange={(e) => setSecretApiKey(e.target.value)}
                  placeholder="Enter new API key (leave blank to keep existing)"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                />
              </div>

              {(secretModalItem.secretFields?.includes('secretKey') || secretModalItem.isCustom) && (
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Secret Key{' '}
                    {secretModalItem.maskedSecrets?.secretKey && (
                      <span className="font-mono text-indigo-300 ml-1">
                        (Current: {secretModalItem.maskedSecrets.secretKey})
                      </span>
                    )}
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={secretKeyVal}
                    onChange={(e) => setSecretKeyVal(e.target.value)}
                    placeholder="Enter new Secret Key (leave blank to keep existing)"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
              )}

              {(secretModalItem.secretFields?.includes('webhookSecret') || secretModalItem.isCustom) && (
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Webhook Secret{' '}
                    {secretModalItem.maskedSecrets?.webhookSecret && (
                      <span className="font-mono text-indigo-300 ml-1">
                        (Current: {secretModalItem.maskedSecrets.webhookSecret})
                      </span>
                    )}
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={secretWebhookVal}
                    onChange={(e) => setSecretWebhookVal(e.target.value)}
                    placeholder="Enter new Webhook Secret (leave blank to keep existing)"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSecretModalItem(null)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSecret}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
                >
                  {savingSecret ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
                  Encrypt & Save Secret
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD INTEGRATION MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-100">Add New External Integration</h3>
                <p className="text-xs text-slate-400">Register any new API, database, analytics, or external service dynamically.</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateIntegration} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Integration Name *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Google Analytics 4"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Category *</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as IntegrationCategory)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
                  >
                    {INTEGRATION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Provider Slug</label>
                  <input
                    type="text"
                    value={newProvider}
                    onChange={(e) => setNewProvider(e.target.value)}
                    placeholder="e.g. ga4, drugbank, custom_api"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">HTTPS Endpoint</label>
                  <input
                    type="url"
                    value={newEndpoint}
                    onChange={(e) => setNewEndpoint(e.target.value)}
                    placeholder="https://api.service.com/v1"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Description</label>
                <input
                  type="text"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Purpose of this integration inside RxScholar"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Project ID</label>
                  <input
                    type="text"
                    value={newProjectId}
                    onChange={(e) => setNewProjectId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Application ID</label>
                  <input
                    type="text"
                    value={newApplicationId}
                    onChange={(e) => setNewApplicationId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Model Name</label>
                  <input
                    type="text"
                    value={newModelName}
                    onChange={(e) => setNewModelName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Sender ID</label>
                  <input
                    type="text"
                    value={newSenderId}
                    onChange={(e) => setNewSenderId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Bucket Name</label>
                  <input
                    type="text"
                    value={newBucketName}
                    onChange={(e) => setNewBucketName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                  />
                </div>
              </div>

              {canManageSecrets && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block text-indigo-300 font-semibold mb-1">Initial API Key (Encrypted)</label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={newApiKeySecret}
                      onChange={(e) => setNewApiKeySecret(e.target.value)}
                      placeholder="Stored encrypted on server"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-indigo-300 font-semibold mb-1">Initial Secret Key (Encrypted)</label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={newSecretKeySecret}
                      onChange={(e) => setNewSecretKeySecret(e.target.value)}
                      placeholder="Stored encrypted on server"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Documentation URL</label>
                <input
                  type="url"
                  value={newDocsUrl}
                  onChange={(e) => setNewDocsUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Setup Instructions</label>
                <textarea
                  rows={2}
                  value={newInstructions}
                  onChange={(e) => setNewInstructions(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingIntegration}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
                >
                  {creatingIntegration ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Create Integration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-700/60 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-rose-500/15 text-rose-400">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-100">Delete Integration</h3>
                <p className="text-xs text-slate-300 mt-1">
                  Are you sure you want to delete <span className="font-bold text-white">{deleteTarget.name}</span> and purge all encrypted credentials associated with it?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
              >
                {deleting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
