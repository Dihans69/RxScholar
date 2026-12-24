import React, { useState, useEffect } from 'react';
import {
  Shield,
  Search,
  Filter,
  RefreshCw,
  Download,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Terminal,
  UserCheck,
  KeyRound,
  CreditCard,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { adminAuthService } from '../../services/adminAuthService';
import { firebaseCloudFunctions } from '../../firebase/cloudFunctionsClient';
import { timestampToIso } from '../../firebase/collections';
import { AdminActivityLog } from '../../types';

interface AdminSecurityActivityLogProps {
  authProvider?: 'firebase' | 'express';
}

export const AdminSecurityActivityLog: React.FC<AdminSecurityActivityLogProps> = ({ authProvider }) => {
  const isFirebaseSession = authProvider === 'firebase';
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedActionType, setSelectedActionType] = useState<string>('ALL');
  const [selectedResultFilter, setSelectedResultFilter] = useState<string>('ALL');
  const [nextCursorId, setNextCursorId] = useState<string | null>(null);

  const mapFirestoreLog = (docLog: any): AdminActivityLog => {
    const rawResult = String(docLog.result || 'SUCCESS').toUpperCase();
    const result: AdminActivityLog['result'] =
      rawResult === 'DENIED' || rawResult === 'FAILURE'
        ? rawResult === 'DENIED'
          ? 'WARNING'
          : 'FAILURE'
        : 'SUCCESS';

    const detailsStr =
      typeof docLog.details === 'string'
        ? docLog.details
        : docLog.details && typeof docLog.details === 'object'
        ? `${docLog.targetCollection ? `[${docLog.targetCollection}${docLog.targetId ? `/${docLog.targetId}` : ''}] ` : ''}${JSON.stringify(docLog.details)}`
        : '';

    return {
      id: docLog.id || `${docLog.actorUid}_${docLog.action}_${docLog.timestamp}`,
      actionType: docLog.action || 'UNKNOWN_ACTION',
      adminAccount: docLog.actorEmail || docLog.actorUid || 'system',
      adminRole: docLog.result === 'DENIED' ? 'DENIED' : 'FIREBASE_ADMIN',
      ipAddress: docLog.targetCollection ? `col:${docLog.targetCollection}` : 'cloud-function',
      timestamp: timestampToIso(docLog.timestamp) || new Date().toISOString(),
      result,
      details: detailsStr,
    };
  };

  const fetchLogs = async (append = false, cursor?: string) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      if (isFirebaseSession) {
        const res = await firebaseCloudFunctions.getAuditLogs({
          pageSize: 50,
          actionFilter: selectedActionType !== 'ALL' ? selectedActionType : undefined,
          resultFilter: selectedResultFilter !== 'ALL' ? selectedResultFilter : undefined,
          cursorId: append ? cursor : undefined,
        });
        const mapped = (res.logs || []).map(mapFirestoreLog);
        setLogs((prev) => (append ? [...prev, ...mapped] : mapped));
        setNextCursorId(res.nextCursorId || null);
      } else {
        const data = await adminAuthService.getActivityLogs(250, selectedActionType);
        setLogs(data);
        setNextCursorId(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to retrieve audit logs from backend.');
      if (!append) setLogs([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchLogs(false);
  }, [selectedActionType, selectedResultFilter, isFirebaseSession]);

  const filteredLogs = logs.filter((log) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      log.actionType.toLowerCase().includes(q) ||
      log.adminAccount.toLowerCase().includes(q) ||
      (log.adminRole && log.adminRole.toLowerCase().includes(q)) ||
      log.ipAddress.toLowerCase().includes(q) ||
      (log.details && log.details.toLowerCase().includes(q))
    );
  });

  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(logs, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute(
      'download',
      `rxscholar-admin-audit-log-${new Date().toISOString().slice(0, 10)}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const getResultBadge = (result: 'SUCCESS' | 'FAILURE' | 'WARNING') => {
    switch (result) {
      case 'SUCCESS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" />
            SUCCESS
          </span>
        );
      case 'FAILURE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <XCircle className="w-3 h-3" />
            FAILURE
          </span>
        );
      case 'WARNING':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <AlertTriangle className="w-3 h-3" />
            DENIED
          </span>
        );
    }
  };

  const getActionIcon = (action: string) => {
    if (action.includes('LOGIN') || action.includes('USER')) return <UserCheck className="w-4 h-4 text-blue-400" />;
    if (action.includes('PASSWORD') || action.includes('2FA') || action.includes('ADMIN'))
      return <KeyRound className="w-4 h-4 text-amber-400" />;
    if (action.includes('PAYMENT') || action.includes('REFUND'))
      return <CreditCard className="w-4 h-4 text-emerald-400" />;
    if (action.includes('RESET')) return <RotateCcw className="w-4 h-4 text-rose-400" />;
    return <Terminal className="w-4 h-4 text-slate-400" />;
  };

  return (
    <div id="admin-security-logs-panel" className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-5 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-rose-400 border border-slate-700">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <span>Security &amp; Audit Activity Log</span>
              <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono border border-slate-700">
                {logs.length} Events
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              {isFirebaseSession
                ? 'Server-timestamped immutable Firestore adminAuditLogs stream.'
                : 'Cryptographically timestamped record of administrative actions, authentication attempts, and system modifications.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchLogs(false)}
            disabled={loading}
            id="admin-logs-refresh-btn"
            className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleExportJSON}
            id="admin-logs-export-btn"
            className="flex items-center gap-2 px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => fetchLogs(false)}
            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            id="admin-logs-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by action, administrator email, target, or details..."
            className="w-full pl-9 pr-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
          />
        </div>

        <div className="relative">
          <Filter className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
          <select
            id="admin-logs-action-filter"
            value={selectedActionType}
            onChange={(e) => setSelectedActionType(e.target.value)}
            className="w-full pl-9 pr-8 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 appearance-none"
          >
            <option value="ALL">All Event Categories</option>
            {isFirebaseSession ? (
              <>
                <option value="BOOTSTRAP_INITIAL_SUPER_ADMIN">Initial Admin Bootstrap</option>
                <option value="ADMIN_CREATED">Admin Created</option>
                <option value="ADMIN_ROLE_UPDATED">Admin Role Updated</option>
                <option value="ADMIN_PERMISSIONS_UPDATED">Admin Permissions Updated</option>
                <option value="ADMIN_DEACTIVATED">Admin Deactivated</option>
                <option value="USER_STATUS_UPDATED">User Status Updated</option>
                <option value="APP_SETTINGS_UPDATED">App Settings Updated</option>
                <option value="EDUCATIONAL_CONTENT_CREATED">Content Created</option>
                <option value="EDUCATIONAL_CONTENT_UPDATED">Content Updated</option>
                <option value="EDUCATIONAL_CONTENT_PUBLISHED">Content Published</option>
                <option value="UNAUTHORIZED_ADMIN_ATTEMPT">Unauthorized Attempt</option>
              </>
            ) : (
              <>
                <option value="LOGIN_SUCCESS">Login Success</option>
                <option value="LOGIN_FAILED">Login Failed (Security Alert)</option>
                <option value="LOGOUT">Session Logout</option>
                <option value="PASSWORD_CHANGE">Password Changed</option>
                <option value="2FA_ENABLE">2FA Enabled</option>
                <option value="2FA_DISABLE">2FA Disabled</option>
                <option value="ACCOUNT_CREATE">Admin Account Created</option>
                <option value="ACCOUNT_UPDATE">Admin Account Modified</option>
                <option value="PAYMENT_CONFIG_UPDATE">Payment Config Updated</option>
                <option value="PAYMENT_CONFIG_RESET">Payment Config Factory Reset</option>
                <option value="REFUND_PROCESSED">Refund Executed</option>
              </>
            )}
          </select>
        </div>

        {isFirebaseSession && (
          <div className="relative">
            <select
              value={selectedResultFilter}
              onChange={(e) => setSelectedResultFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
            >
              <option value="ALL">All Results</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="DENIED">DENIED</option>
              <option value="FAILURE">FAILURE</option>
            </select>
          </div>
        )}
      </div>

      {/* Logs Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-slate-400 uppercase font-semibold text-[11px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action Event</th>
                <th className="py-3 px-4">Administrator</th>
                <th className="py-3 px-4">Result</th>
                <th className="py-3 px-4">Source / Target</th>
                <th className="py-3 px-4">Audit Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 font-sans">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
                      <span>Retrieving server-timestamped audit events...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 font-sans">
                    No matching administrative activity events found.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap text-[11px]">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 font-sans font-semibold text-slate-200">
                        {getActionIcon(log.actionType)}
                        <span>{log.actionType}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-sans">
                        <span className="font-medium text-slate-200">{log.adminAccount}</span>
                        {log.adminRole && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                            {log.adminRole}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{getResultBadge(log.result)}</td>
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap text-[11px]">
                      {log.ipAddress}
                    </td>
                    <td className="py-3 px-4 font-sans text-slate-300 max-w-xs truncate" title={log.details}>
                      {log.details || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {isFirebaseSession && nextCursorId && (
          <div className="p-3 bg-slate-950/60 border-t border-slate-800 flex justify-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => fetchLogs(true, nextCursorId)}
              className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loadingMore ? 'Loading more events...' : 'Load Older Events'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
