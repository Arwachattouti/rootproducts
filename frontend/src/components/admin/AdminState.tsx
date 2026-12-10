import React from 'react';
import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import type { FriendlyError } from '../../utils/apiError';
import { AdminButton } from './ui';

/**
 * États partagés du back-office : chargement, erreur, vide.
 *
 * Objectif du brief §3 : « tout écran admin doit afficher un état vide, un
 * état d'erreur et un état de chargement explicites ».
 *
 * Palette alignée sur le système de design (`./ui`) : gris pour la structure,
 * couleur uniquement pour l'erreur (rouge) et l'action de reprise (noir).
 */

export const AdminLoading: React.FC<{ label?: string }> = ({ label = 'Chargement…' }) => (
  <div
    className="flex items-center justify-center gap-3 py-16 text-ink-500"
    role="status"
    aria-live="polite"
  >
    <Loader2 className="h-4 w-4 animate-spin text-ink-300" aria-hidden="true" />
    <span className="text-[13px] font-medium">{label}</span>
  </div>
);

export const AdminError: React.FC<{
  error: FriendlyError | { message: string; hint?: string; retryable?: boolean };
  onRetry?: () => void;
  compact?: boolean;
}> = ({ error, onRetry, compact = false }) => (
  <div
    role="alert"
    className={`flex flex-col sm:flex-row sm:items-start gap-4 rounded-[14px] border border-rose-200/80 bg-rose-50/70 ${
      compact ? 'p-4' : 'p-6'
    }`}
  >
    <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
    <div className="flex-1">
      <p className="text-[13px] font-semibold text-rose-900">{error.message}</p>
      {error.hint && <p className="mt-1 text-[12.5px] text-rose-800/80">{error.hint}</p>}
    </div>
    {onRetry && error.retryable !== false && (
      <AdminButton
        variant="secondary"
        size="sm"
        onClick={onRetry}
        icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
        className="self-start"
      >
        Réessayer
      </AdminButton>
    )}
  </div>
);

export const AdminEmpty: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-14 px-6">
    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-ink-100 bg-ink-50/60">
      <Inbox className="h-4 w-4 text-ink-300" aria-hidden="true" />
    </span>
    <p className="font-display text-[16px] leading-tight text-ink-950">{title}</p>
    {description && <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-ink-400">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

