import React from 'react';

/**
 * Système de design du back-office — palette noir / blanc / gris.
 *
 * Référence : les écrans « Dashboard » et « Clients », qui partagent déjà une
 * maquette cohérente (cartes blanches à filet gris, boutons noir charbon,
 * micro-libellés en capitales espacées, tableaux à en-tête gris clair).
 *
 * Règle de couleur : le gris porte la structure, la couleur est réservée aux
 * statuts et aux alertes (vert = favorable, ambre = attention, rouge = refus).
 *
 * Aucune classe de style ne doit être recopiée d'un écran à l'autre : les
 * écrans importent ces primitives. `adminDesignSystem.test.ts` vérifie que les
 * pages n'introduisent plus de style local (ancienne palette terre/vert).
 */

/* ─────────────── Tokens réutilisables (chaînes de classes) ─────────────── */

export const SURFACE = 'bg-white rounded-2xl border border-gray-100 shadow-sm';
export const SURFACE_FLAT = 'bg-white rounded-2xl border border-gray-100';
export const INPUT =
  'w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-900 ' +
  'placeholder:text-gray-400 outline-none transition-all ' +
  'focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 disabled:opacity-60';
export const LABEL = 'block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5';
export const HINT = 'mt-1 block text-xs text-gray-400';

/* ─────────────── En-tête de page ─────────────── */

/**
 * En-tête normalisé : titre, description courte, actions à droite.
 * Sur téléphone, les actions passent sous le titre (jamais de débordement).
 */
export const AdminPageHeader: React.FC<{
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}> = ({ title, description, actions, meta }) => (
  <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">{title}</h1>
      {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      {meta && <div className="mt-2">{meta}</div>}
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2 sm:gap-3 sm:shrink-0">{actions}</div>
    )}
  </header>
);

/* ─────────────── Boutons ─────────────── */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md';

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-all ' +
  'disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] whitespace-nowrap';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  // Bouton d'action principal (identique à « Exporter » / « NOUVEAU »).
  primary: 'bg-gray-900 text-white shadow-sm hover:bg-black',
  secondary: 'bg-white border border-gray-200 text-gray-700 shadow-sm hover:bg-gray-50 hover:border-gray-300',
  // Couleur réservée aux actions destructrices.
  danger: 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-50',
  ghost: 'bg-gray-50 text-gray-600 hover:bg-gray-100 hover:text-gray-900',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'px-3 py-2 text-xs',
  md: 'px-4 sm:px-5 py-2.5 sm:py-3 text-sm',
};

export interface AdminButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icône facultative, rendue avant le texte. */
  icon?: React.ReactNode;
}

export const AdminButton: React.FC<AdminButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
    {...rest}
  >
    {icon}
    {children}
  </button>
);

/** Même rendu, mais pour un lien (`<Link>` ou `<a>`) : classe partagée. */
export const adminButtonClass = (variant: ButtonVariant = 'secondary', size: ButtonSize = 'md') =>
  `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]}`;

/** Bouton-icône compact utilisé dans les colonnes d'actions des tableaux. */
export const ADMIN_ICON_BUTTON =
  'inline-flex items-center justify-center p-2.5 rounded-xl bg-gray-50 text-gray-500 ' +
  'hover:bg-gray-900 hover:text-white transition-all disabled:opacity-50';

/* ─────────────── Cartes ─────────────── */

export const AdminCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  /** Sans rembourrage interne : utile pour les tableaux. */
  flush?: boolean;
  as?: 'div' | 'section';
}> = ({ children, className = '', flush = false, as = 'div' }) => {
  const Tag = as;
  return <Tag className={`${SURFACE} ${flush ? '' : 'p-5 sm:p-6'} ${className}`}>{children}</Tag>;
};

export const AdminSectionTitle: React.FC<{
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ title, description, icon, actions }) => (
  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
    <div className="flex items-start gap-3 min-w-0">
      {icon && <span className="mt-0.5 text-gray-400">{icon}</span>}
      <div className="min-w-0">
        <h2 className="text-base sm:text-lg font-black text-gray-900 tracking-tight">{title}</h2>
        {description && <p className="mt-0.5 text-xs sm:text-sm text-gray-500">{description}</p>}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

/* ─────────────── Cartes de statistiques ─────────────── */

export type StatTone = 'neutral' | 'success' | 'warning' | 'danger';

const STAT_TONE: Record<StatTone, { value: string; dot: string }> = {
  neutral: { value: 'text-gray-900', dot: 'bg-gray-300' },
  success: { value: 'text-emerald-700', dot: 'bg-emerald-500' },
  warning: { value: 'text-amber-700', dot: 'bg-amber-500' },
  danger: { value: 'text-rose-700', dot: 'bg-rose-500' },
};

export const AdminStatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  /** Couleur réservée aux indicateurs qui portent une alerte réelle. */
  tone?: StatTone;
}> = ({ label, value, hint, icon, tone = 'neutral' }) => (
  <div className={`${SURFACE} p-4 sm:p-5 transition-shadow hover:shadow-md`}>
    <div className="flex items-start justify-between gap-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-gray-400">{label}</p>
      {icon && (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gray-50 text-gray-400">
          {icon}
        </span>
      )}
    </div>
    <p className={`mt-2 text-xl sm:text-2xl font-black tracking-tight ${STAT_TONE[tone].value}`}>
      {value}
    </p>
    {hint && (
      <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-400">
        {tone !== 'neutral' && <span className={`h-1.5 w-1.5 rounded-full ${STAT_TONE[tone].dot}`} />}
        {hint}
      </p>
    )}
  </div>
);

/** Grille de cartes : une colonne sur téléphone, deux puis quatre au-delà. */
export const AdminStatGrid: React.FC<{
  children: React.ReactNode;
  columns?: 2 | 3 | 4;
}> = ({ children, columns = 4 }) => {
  const layout =
    columns === 2
      ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4'
      : columns === 3
        ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4'
        : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4';
  return <div className={layout}>{children}</div>;
};

/* ─────────────── Badges de statut ─────────────── */

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'dark';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-gray-100 text-gray-600',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-rose-50 text-rose-700',
  dark: 'bg-gray-900 text-white',
};

export const AdminBadge: React.FC<{
  tone?: BadgeTone;
  children: React.ReactNode;
  /** Pastille d'état devant le libellé. */
  dot?: boolean;
  className?: string;
}> = ({ tone = 'neutral', children, dot = false, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${BADGE_TONES[tone]} ${className}`}
  >
    {dot && (
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          tone === 'success'
            ? 'bg-emerald-500'
            : tone === 'warning'
              ? 'bg-amber-500'
              : tone === 'danger'
                ? 'bg-rose-500'
                : tone === 'dark'
                  ? 'bg-white'
                  : 'bg-gray-400'
        }`}
      />
    )}
    {children}
  </span>
);

/* ─────────────── Bandeau de retour d'action ─────────────── */

export const AdminNotice: React.FC<{
  type: 'ok' | 'error';
  children: React.ReactNode;
  onDismiss?: () => void;
}> = ({ type, children, onDismiss }) => (
  <div
    role={type === 'error' ? 'alert' : 'status'}
    className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
      type === 'error'
        ? 'border-rose-200 bg-rose-50 text-rose-800'
        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
    }`}
  >
    <span className="mt-0.5 shrink-0">{type === 'error' ? '⚠' : '✓'}</span>
    <p className="flex-1 font-medium">{children}</p>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 rounded-lg px-2 text-lg leading-none opacity-60 hover:opacity-100"
        aria-label="Fermer le message"
      >
        ×
      </button>
    )}
  </div>
);

/* ─────────────── Barre de recherche et filtres ─────────────── */

export const AdminToolbar: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`flex flex-col gap-3 sm:flex-row sm:items-center ${className}`}>{children}</div>
);

/** Champ de recherche avec icône, pleine largeur sur téléphone. */
export const AdminSearch: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  icon: React.ReactNode;
  label?: string;
  className?: string;
}> = ({ value, onChange, placeholder, icon, label = 'Rechercher', className = '' }) => (
  <div className={`relative flex-1 min-w-0 ${className}`}>
    <span className="sr-only">{label}</span>
    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
      {icon}
    </span>
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className={`${INPUT} pl-11`}
    />
  </div>
);

/** Liste déroulante de filtre, alignée sur les champs de recherche. */
export const AdminSelect: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }
> = ({ label, className = '', children, ...rest }) => (
  <div className="sm:w-56 shrink-0">
    <label className="sr-only">{label}</label>
    <select {...rest} className={`${INPUT} cursor-pointer appearance-none font-semibold ${className}`}>
      {children}
    </select>
  </div>
);

/* ─────────────── Tableau ─────────────── */

/**
 * Enveloppe de tableau : carte blanche, défilement horizontal conteneurisé
 * (jamais de débordement de page sur mobile) et en-tête gris clair identique
 * à celui de l'écran Clients.
 */
export const AdminTable: React.FC<{
  children: React.ReactNode;
  'aria-label'?: string;
  className?: string;
}> = ({ children, className = '', ...rest }) => (
  <div className={`${SURFACE} overflow-hidden ${className}`}>
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse" {...rest}>
        {children}
      </table>
    </div>
  </div>
);

export const AdminThead: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <thead className="bg-gray-50/50 border-b border-gray-100">{children}</thead>
);

export const AdminTh: React.FC<{
  children?: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
}> = ({ children, align = 'left', className = '' }) => (
  <th
    className={`px-4 sm:px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ${
      align === 'right' ? 'text-right' : 'text-left'
    } ${className}`}
  >
    {children}
  </th>
);

export const AdminTd: React.FC<{
  children?: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
  colSpan?: number;
}> = ({ children, align = 'left', className = '', colSpan }) => (
  <td
    colSpan={colSpan}
    className={`px-4 sm:px-6 py-4 align-middle text-sm text-gray-700 ${
      align === 'right' ? 'text-right' : 'text-left'
    } ${className}`}
  >
    {children}
  </td>
);

/** Rangée de tableau homogène : survol discret, filet léger. */
export const ADMIN_ROW = 'border-b border-gray-50 last:border-0 transition-colors hover:bg-gray-50/60';

/** Cellule de tableau en mode carte (mobile) : libellé au-dessus de la valeur. */
export const AdminDataPair: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div>
    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{label}</p>
    <div className="mt-0.5 text-sm font-semibold text-gray-800">{children}</div>
  </div>
);

/* ─────────────── Liste mobile (remplace le tableau sur téléphone) ─────────────── */

export const AdminMobileList: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="space-y-3 lg:hidden">{children}</div>
);

export const AdminMobileCard: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, children, actions }) => (
  <div className={`${SURFACE} p-4`}>
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-black text-gray-900">{title}</p>
        {subtitle && <p className="mt-0.5 truncate text-xs text-gray-400">{subtitle}</p>}
      </div>
      {badge}
    </div>
    {children && <div className="mt-3 space-y-2">{children}</div>}
    {actions && (
      <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-gray-50 pt-3">{actions}</div>
    )}
  </div>
);

/* ─────────────── Pagination ─────────────── */

export const AdminPagination: React.FC<{
  page: number;
  pages: number;
  onPage: (page: number) => void;
  label?: string;
}> = ({ page, pages, onPage, label }) => (
  <nav
    aria-label="Pagination"
    className="flex flex-col items-center justify-between gap-3 sm:flex-row"
  >
    <p className="text-xs font-medium text-gray-400">
      {label ?? `Page ${page} sur ${pages}`}
    </p>
    <div className="flex items-center gap-2">
      <AdminButton
        size="sm"
        variant="secondary"
        disabled={page <= 1}
        onClick={() => onPage(Math.max(1, page - 1))}
      >
        ← Précédent
      </AdminButton>
      <AdminButton
        size="sm"
        variant="secondary"
        disabled={page >= pages}
        onClick={() => onPage(Math.min(pages, page + 1))}
      >
        Suivant →
      </AdminButton>
    </div>
  </nav>
);

/* ─────────────── Fenêtre modale ─────────────── */

/**
 * Modale unique du back-office : voile flouté, panneau blanc arrondi, en-tête
 * avec titre + fermeture, pied d'actions optionnel. Sur téléphone elle remonte
 * depuis le bas (feuille) ; sur grand écran elle est centrée.
 */
export const AdminModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'md' | 'lg' | 'xl';
  labelledBy?: string;
}> = ({ open, onClose, title, description, children, footer, size = 'lg', labelledBy }) => {
  if (!open) return null;
  const width = size === 'md' ? 'sm:max-w-md' : size === 'xl' ? 'sm:max-w-4xl' : 'sm:max-w-2xl';
  const headingId = labelledBy || `admin-modal-${title.replace(/\W+/g, '-').toLowerCase()}`;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-start sm:overflow-y-auto sm:p-6"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        onClick={(event) => event.stopPropagation()}
        className={`relative z-10 flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:my-8 sm:rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 px-5 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <h2 id={headingId} className="text-lg sm:text-xl font-black tracking-tight text-gray-900">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-xs text-gray-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="shrink-0 rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>

        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 bg-gray-50/60 px-5 py-4 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

/* ─────────────── Champs de formulaire ─────────────── */

export const AdminField: React.FC<{
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ label, htmlFor, required, hint, className = '', children }) => (
  <div className={className}>
    <label htmlFor={htmlFor} className={LABEL}>
      {label}
      {required && <span className="ml-1 text-rose-500">*</span>}
    </label>
    {children}
    {hint && <span className={HINT}>{hint}</span>}
  </div>
);
