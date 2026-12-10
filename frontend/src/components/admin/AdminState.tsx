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
    className="flex items-center justify-center gap-3 py-16 text-gray-500"
    role="status"
    aria-live="polite"
  >
    <Loader2 className="h-5 w-5 animate-spin text-gray-400" aria-hidden="true" />
    <span className="text-sm font-medium">{label}</span>
  </div>
);

export const AdminError: React.FC<{
  error: FriendlyError | { message: string; hint?: string; retryable?: boolean };
  onRetry?: () => void;
  compact?: boolean;
}> = ({ error, onRetry, compact = false }) => (
  <div
    role="alert"
    className={`flex flex-col sm:flex-row sm:items-start gap-4 rounded-2xl border border-rose-200 bg-rose-50 ${
      compact ? 'p-4' : 'p-6'
    }`}
  >
    <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
    <div className="flex-1">
      <p className="text-sm font-semibold text-rose-900">{error.message}</p>
      {error.hint && <p className="text-sm text-rose-800/70 mt-1">{error.hint}</p>}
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
    <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-50">
      <Inbox className="h-6 w-6 text-gray-300" aria-hidden="true" />
    </span>
    <p className="text-sm font-bold text-gray-800">{title}</p>
    {description && <p className="text-sm text-gray-500 mt-1 max-w-md">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

