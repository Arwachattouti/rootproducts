import React from 'react';
import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import type { FriendlyError } from '../../utils/apiError';

/**
 * États partagés du back-office : chargement, erreur, vide.
 *
 * Objectif du brief §3 : « tout écran admin doit afficher un état vide, un
 * état d'erreur et un état de chargement explicites ». Ces composants sont
 * volontairement sobres (tailwind, palette du site) pour être utilisables
 * dans les écrans hérités sans les réécrire.
 */

export const AdminLoading: React.FC<{ label?: string }> = ({ label = 'Chargement…' }) => (
  <div className="flex items-center justify-center gap-3 py-16 text-[#4B2E05]/60" role="status" aria-live="polite">
    <Loader2 className="h-5 w-5 animate-spin text-[#357A32]" aria-hidden="true" />
    <span className="font-seasons text-sm">{label}</span>
  </div>
);

export const AdminError: React.FC<{
  error: FriendlyError | { message: string; hint?: string; retryable?: boolean };
  onRetry?: () => void;
  compact?: boolean;
}> = ({ error, onRetry, compact = false }) => (
  <div
    role="alert"
    className={`flex flex-col sm:flex-row sm:items-start gap-4 rounded-2xl border border-red-200 bg-red-50 ${
      compact ? 'p-4' : 'p-6'
    }`}
  >
    <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
    <div className="flex-1">
      <p className="font-seasons text-[#4B2E05]">{error.message}</p>
      {error.hint && <p className="text-sm text-[#4B2E05]/60 mt-1">{error.hint}</p>}
    </div>
    {onRetry && error.retryable !== false && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center justify-center gap-2 self-start px-4 py-2 rounded-xl bg-[#357A32] hover:bg-[#4B2E05] text-white text-sm font-seasons transition-colors"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" /> Réessayer
      </button>
    )}
  </div>
);

export const AdminEmpty: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-14 px-6">
    <Inbox className="h-9 w-9 text-[#357A32]/60 mb-3" aria-hidden="true" />
    <p className="font-seasons text-[#4B2E05]">{title}</p>
    {description && <p className="text-sm text-[#4B2E05]/60 mt-1 max-w-md">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);
