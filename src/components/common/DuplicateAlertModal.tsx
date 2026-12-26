import React from 'react';
import { AlertTriangle, ExternalLink, FilePlus2, FolderOpen, X } from 'lucide-react';
import type { DuplicateCheckResult } from '../../types/discoveryAi';

interface DuplicateAlertModalProps {
  open: boolean;
  duplicate: DuplicateCheckResult | null;
  incomingFilename?: string;
  onClose: () => void;
  onOpenExisting?: (existingId?: string) => void;
  onViewLocation?: (location?: string) => void;
  onUploadNewVersion?: () => void;
}

export const DuplicateAlertModal: React.FC<DuplicateAlertModalProps> = ({
  open,
  duplicate,
  incomingFilename,
  onClose,
  onOpenExisting,
  onViewLocation,
  onUploadNewVersion,
}) => {
  if (!open || !duplicate) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 py-4 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/70 dark:border-amber-800/50">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Duplicate Content Detected
              </h3>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                {duplicate.relationship === 'version_variant'
                  ? 'Related publication version linked'
                  : 'Exact match already stored in your library'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800"
            aria-label="Close duplicate warning"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
          <p>{duplicate.message || 'This file already exists in your library.'}</p>

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1.5 text-xs">
            {incomingFilename && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Incoming file</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">{incomingFilename}</span>
              </div>
            )}
            {duplicate.existingTitle && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Existing record</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">{duplicate.existingTitle}</span>
              </div>
            )}
            {duplicate.existingLocation && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Location</span>
                <span className="font-medium text-teal-700 dark:text-teal-300">{duplicate.existingLocation}</span>
              </div>
            )}
            {duplicate.existingCreatedAt && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Uploaded on</span>
                <span className="text-slate-700 dark:text-slate-300">
                  {new Date(duplicate.existingCreatedAt).toLocaleString()}
                </span>
              </div>
            )}
            {duplicate.matchType && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Match method</span>
                <span className="font-mono uppercase text-[11px] text-slate-600 dark:text-slate-300">
                  {duplicate.matchType}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          {onViewLocation && (
            <button
              onClick={() => onViewLocation(duplicate.existingLocation)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              View Location
            </button>
          )}
          {onUploadNewVersion && (
            <button
              onClick={onUploadNewVersion}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-400 text-amber-800 dark:text-amber-200 bg-amber-100/70 dark:bg-amber-900/40 hover:bg-amber-200/70"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Upload as New Version
            </button>
          )}
          {onOpenExisting && (
            <button
              onClick={() => onOpenExisting(duplicate.existingId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Existing
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
