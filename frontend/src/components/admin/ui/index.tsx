import React from 'react';
import { ArrowUpDown } from 'lucide-react';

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

/* ═══════════════════════════════════════════════════════════════════════
   LANGAGE VISUEL « ATELIER » (v2)
   ───────────────────────────────────────────────────────────────────────
   Ajouts, pas remplacements : les primitives ci-dessus restent en place et
   continuent de servir les autres écrans. Cette section pousse plus loin le
   soin typographique et le détail de finition :

     · titres en Lora (sérif éditorial) et interface en Inter — les deux
       polices sont libres (SIL OFL) et auto-hébergées ;
     · échelle « encre » (gris légèrement bleuté) plutôt que du noir pur ;
     · étiquettes en majuscules très espacées, chiffres tabulaires ;
     · filets d'un pixel et ombres diffuses, jamais de bord lourd.

   Une page adopte ce langage en important `StudioHeader`, `StudioStat`,
   `StudioBadge`, `StudioPanel`, `StudioTable`… au lieu des primitives v1.
   ═══════════════════════════════════════════════════════════════════════ */

/* ── Jetons v2 ────────────────────────────────────────────────────────── */

/** Carte : blanc pur, filet encre très clair, ombre diffuse et froide. */
export const STUDIO_CARD =
  'rounded-[14px] border border-ink-100 bg-white shadow-[0_1px_2px_rgba(11,15,19,0.04),0_8px_24px_-16px_rgba(11,15,19,0.18)]';

/** Champ de saisie : léger, focus net sans halo coloré. */
export const STUDIO_INPUT =
  'w-full rounded-[10px] border border-ink-200 bg-white px-3.5 py-2.5 text-[13.5px] text-ink-900 ' +
  'placeholder:text-ink-300 outline-none transition-all duration-150 ' +
  'hover:border-ink-300 focus:border-ink-900 focus:ring-[3px] focus:ring-ink-900/[0.07] ' +
  'disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-400';

/** Micro-libellé : la signature typographique du back-office. */
export const STUDIO_EYEBROW =
  'text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400';

/** Chiffres alignés dans les colonnes et les statistiques. */
export const STUDIO_NUM = 'tabular-nums tracking-tight';

/* ── En-tête de page v2 ───────────────────────────────────────────────── */

/**
 * En-tête : surtitre, titre sérif, description, actions. Le titre de page est
 * le seul endroit où la sérif apparaît en gros — c'est ce qui donne le ton
 * éditorial sans nuire à la lisibilité des données.
 */
export const StudioHeader: React.FC<{
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}> = ({ eyebrow, title, description, actions, meta }) => (
  <header className="flex flex-col gap-5 border-b border-ink-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      {eyebrow && <p className={`${STUDIO_EYEBROW} mb-2`}>{eyebrow}</p>}
      <h1 className="font-display text-[26px] leading-[1.15] tracking-[-0.01em] text-ink-950 sm:text-[32px]">
        {title}
      </h1>
      {description && (
        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-500">{description}</p>
      )}
      {meta && <div className="mt-3">{meta}</div>}
    </div>
    {actions && (
      <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
    )}
  </header>
);

/* ── Boutons v2 ───────────────────────────────────────────────────────── */

const STUDIO_BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-[10px] text-[13px] font-semibold ' +
  'transition-all duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-45 ' +
  'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ink-900/15 whitespace-nowrap';

type StudioVariant = 'solid' | 'outline' | 'quiet' | 'danger';
type StudioSize = 'sm' | 'md';

const STUDIO_VARIANTS: Record<StudioVariant, string> = {
  solid: 'bg-ink-950 text-white hover:bg-black shadow-[0_1px_2px_rgba(11,15,19,0.28)]',
  outline: 'border border-ink-200 bg-white text-ink-700 hover:border-ink-300 hover:bg-ink-50',
  quiet: 'text-ink-500 hover:bg-ink-50 hover:text-ink-900',
  danger: 'border border-rose-200 bg-white text-rose-700 hover:border-rose-300 hover:bg-rose-50',
};

const STUDIO_SIZES: Record<StudioSize, string> = {
  sm: 'h-8 px-3 text-[12px]',
  md: 'h-10 px-4',
};

export const StudioButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: StudioVariant;
    size?: StudioSize;
    icon?: React.ReactNode;
  }
> = ({ variant = 'solid', size = 'md', icon, className = '', children, type = 'button', ...rest }) => (
  <button
    type={type}
    className={`${STUDIO_BUTTON_BASE} ${STUDIO_VARIANTS[variant]} ${STUDIO_SIZES[size]} ${className}`}
    {...rest}
  >
    {icon}
    {children}
  </button>
);

/** Même rendu pour un lien. */
export const studioButtonClass = (variant: StudioVariant = 'outline', size: StudioSize = 'md') =>
  `${STUDIO_BUTTON_BASE} ${STUDIO_VARIANTS[variant]} ${STUDIO_SIZES[size]}`;

/* ── Statistiques v2 ──────────────────────────────────────────────────── */

export type StudioTone = 'neutral' | 'positive' | 'attention' | 'critical';

const STUDIO_TONE_TEXT: Record<StudioTone, string> = {
  neutral: 'text-ink-950',
  positive: 'text-emerald-700',
  attention: 'text-amber-700',
  critical: 'text-rose-700',
};

/**
 * Statistique : libellé discret, valeur large en chiffres tabulaires, détail
 * en pied. La couleur n'apparaît que si l'indicateur porte une alerte réelle.
 */
export const StudioStat: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: StudioTone;
}> = ({ label, value, hint, icon, tone = 'neutral' }) => (
  <div className={`${STUDIO_CARD} group p-5 transition-shadow duration-200 hover:shadow-[0_2px_4px_rgba(11,15,19,0.05),0_16px_40px_-24px_rgba(11,15,19,0.28)]`}>
    <div className="flex items-start justify-between gap-3">
      <p className={STUDIO_EYEBROW}>{label}</p>
      {icon && (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-300 transition-colors group-hover:text-ink-500">
          {icon}
        </span>
      )}
    </div>
    <p className={`mt-3 font-display text-[30px] leading-none ${STUDIO_NUM} ${STUDIO_TONE_TEXT[tone]}`}>
      {value}
    </p>
    {hint && <p className="mt-2.5 text-[12px] leading-snug text-ink-400">{hint}</p>}
  </div>
);

export const StudioStatGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
);

/* ── Statuts v2 ───────────────────────────────────────────────────────── */

const STUDIO_BADGE: Record<StudioTone | 'dark', string> = {
  neutral: 'border-ink-200 bg-white text-ink-500',
  positive: 'border-emerald-200/70 bg-emerald-50/60 text-emerald-700',
  attention: 'border-amber-200/70 bg-amber-50/60 text-amber-700',
  critical: 'border-rose-200/70 bg-rose-50/60 text-rose-700',
  dark: 'border-ink-950 bg-ink-950 text-white',
};

const STUDIO_DOT: Record<StudioTone | 'dark', string> = {
  neutral: 'bg-ink-300',
  positive: 'bg-emerald-500',
  attention: 'bg-amber-500',
  critical: 'bg-rose-500',
  dark: 'bg-white',
};

/** Pastille de statut : contour fin, teinte très pâle, jamais de bloc plein criard. */
export const StudioBadge: React.FC<{
  tone?: StudioTone | 'dark';
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}> = ({ tone = 'neutral', children, dot = false, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-[3px] text-[10.5px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap ${STUDIO_BADGE[tone]} ${className}`}
  >
    {dot && <span className={`h-[5px] w-[5px] rounded-full ${STUDIO_DOT[tone]}`} />}
    {children}
  </span>
);

/* ── Panneau, barre d'outils, tableau v2 ──────────────────────────────── */

export const StudioPanel: React.FC<{
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
}> = ({ title, description, actions, children, className = '', flush = false }) => (
  <section className={`${STUDIO_CARD} ${flush ? '' : 'p-5 sm:p-6'} ${className}`}>
    {(title || actions) && (
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {title && <h2 className="font-display text-[17px] leading-tight text-ink-950">{title}</h2>}
          {description && <p className="mt-1 text-[12.5px] text-ink-400">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    )}
    {children}
  </section>
);

export const StudioToolbar: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div className={`flex flex-col gap-2.5 sm:flex-row sm:items-center ${className}`}>{children}</div>
);

export const StudioSearch: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  icon: React.ReactNode;
  label?: string;
  className?: string;
}> = ({ value, onChange, placeholder, icon, label = 'Rechercher', className = '' }) => (
  <div className={`relative min-w-0 flex-1 ${className}`}>
    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300">
      {icon}
    </span>
    <input
      type="search"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className={`${STUDIO_INPUT} pl-10`}
    />
  </div>
);

export const StudioTable: React.FC<{
  children: React.ReactNode;
  'aria-label'?: string;
  className?: string;
}> = ({ children, className = '', ...rest }) => (
  <div className={`${STUDIO_CARD} overflow-hidden ${className}`}>
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left" {...rest}>
        {children}
      </table>
    </div>
  </div>
);

export const StudioThead: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <thead className="border-b border-ink-100 bg-ink-50/50">{children}</thead>
);

export const StudioTh: React.FC<{
  children?: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
}> = ({ children, align = 'left', className = '' }) => (
  <th
    className={`${STUDIO_EYEBROW} px-4 py-3 sm:px-5 ${align === 'right' ? 'text-right' : 'text-left'} ${className}`}
  >
    {children}
  </th>
);

export const StudioTd: React.FC<{
  children?: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
  colSpan?: number;
}> = ({ children, align = 'left', className = '', colSpan }) => (
  <td
    colSpan={colSpan}
    className={`px-4 py-3.5 align-middle text-[13px] text-ink-700 sm:px-5 ${
      align === 'right' ? 'text-right' : 'text-left'
    } ${className}`}
  >
    {children}
  </td>
);

/** Rangée : filet d'un pixel, survol très discret, filet gauche à l'entrée de souris. */
export const STUDIO_ROW =
  'group border-b border-ink-100/80 last:border-0 transition-colors duration-150 hover:bg-ink-50/60';

/** Bouton-icône de ligne : invisible au repos, révélé au survol de la rangée. */
export const STUDIO_ROW_ACTION =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-300 transition-all duration-150 ' +
  'hover:bg-white hover:text-ink-900 hover:shadow-[0_1px_2px_rgba(11,15,19,0.12)] ' +
  'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ink-900/15';

/* ─────────────── Tokens réutilisables (chaînes de classes) ─────────────── */

export const SURFACE = STUDIO_CARD;
export const SURFACE_FLAT = 'bg-white rounded-[14px] border border-ink-100';
export const INPUT = STUDIO_INPUT;
export const LABEL = 'block text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400 mb-1.5';
export const HINT = 'mt-1 block text-[11.5px] text-ink-400';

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
  <header className="flex flex-col gap-5 border-b border-ink-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      <h1 className="font-display text-[26px] leading-[1.15] tracking-[-0.01em] text-ink-950 sm:text-[32px]">
        {title}
      </h1>
      {description && (
        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-500">{description}</p>
      )}
      {meta && <div className="mt-3">{meta}</div>}
    </div>
    {actions && (
      <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
    )}
  </header>
);

/* ─────────────── Boutons ─────────────── */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md';

const BUTTON_BASE = STUDIO_BUTTON_BASE;

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  // Action principale : noir encre, jamais de couleur de marque.
  primary: STUDIO_VARIANTS.solid,
  secondary: STUDIO_VARIANTS.outline,
  // Couleur réservée aux actions destructrices.
  danger: STUDIO_VARIANTS.danger,
  ghost: STUDIO_VARIANTS.quiet,
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: STUDIO_SIZES.sm,
  md: STUDIO_SIZES.md,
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
export const ADMIN_ICON_BUTTON = STUDIO_ROW_ACTION;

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
      {icon && <span className="mt-0.5 text-ink-300">{icon}</span>}
      <div className="min-w-0">
        <h2 className="font-display text-[17px] leading-tight text-ink-950">{title}</h2>
        {description && <p className="mt-1 text-[12.5px] text-ink-400">{description}</p>}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

/* ─────────────── Cartes de statistiques ─────────────── */

export type StatTone = 'neutral' | 'success' | 'warning' | 'danger';

export const AdminStatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  /** Couleur réservée aux indicateurs qui portent une alerte réelle. */
  tone?: StatTone;
}> = ({ label, value, hint, icon, tone = 'neutral' }) => (
  <StudioStat
    label={label}
    value={value}
    hint={hint}
    icon={icon}
    tone={
      tone === 'success'
        ? 'positive'
        : tone === 'warning'
          ? 'attention'
          : tone === 'danger'
            ? 'critical'
            : 'neutral'
    }
  />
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
  neutral: STUDIO_BADGE.neutral,
  success: STUDIO_BADGE.positive,
  warning: STUDIO_BADGE.attention,
  danger: STUDIO_BADGE.critical,
  dark: STUDIO_BADGE.dark,
};

export const AdminBadge: React.FC<{
  tone?: BadgeTone;
  children: React.ReactNode;
  /** Pastille d'état devant le libellé. */
  dot?: boolean;
  className?: string;
}> = ({ tone = 'neutral', children, dot = false, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-[3px] text-[10.5px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap ${BADGE_TONES[tone]} ${className}`}
  >
    {dot && <span className={`h-[5px] w-[5px] rounded-full ${STUDIO_DOT[tone === 'success' ? 'positive' : tone === 'warning' ? 'attention' : tone === 'danger' ? 'critical' : tone === 'dark' ? 'dark' : 'neutral']}`} />}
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
    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
      {icon}
    </span>
    <input
      type="search"
      aria-label={label}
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
  <thead className="border-b border-ink-100 bg-ink-50/50">{children}</thead>
);

export const AdminTh: React.FC<{
  children?: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
}> = ({ children, align = 'left', className = '' }) => (
  <th
    className={`${STUDIO_EYEBROW} px-4 py-3 sm:px-5 ${
      align === 'right' ? 'text-right' : 'text-left'
    } ${className}`}
  >
    {children}
  </th>
);

/**
 * P2-4 : en-tête de colonne triable. Le tableau reste triable au clavier
 * (c'est un `<button type="button">` dans le `<th>`) et le sens courant est annoncé aux
 * lecteurs d'écran par `aria-sort`, pas seulement par une flèche visuelle.
 */
export const AdminSortableTh: React.FC<{
  children: React.ReactNode;
  column: string;
  sort: { key: string; direction: 'asc' | 'desc' } | null;
  onSort: (column: string) => void;
  align?: 'left' | 'right';
  className?: string;
}> = ({ children, column, sort, onSort, align = 'left', className = '' }) => {
  const active = sort?.key === column;
  const ariaSort = active ? (sort?.direction === 'asc' ? 'ascending' : 'descending') : 'none';
  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={`${STUDIO_EYEBROW} px-4 py-3 sm:px-5 ${
        align === 'right' ? 'text-right' : 'text-left'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex items-center gap-1.5 rounded transition-colors hover:text-ink-950 ${
          active ? 'text-ink-950' : ''
        } ${align === 'right' ? 'flex-row-reverse' : ''}`}
        title={`Trier par ${String(children)}`}
      >
        <span>{children}</span>
        <ArrowUpDown
          className={`h-3 w-3 shrink-0 ${active ? 'opacity-100' : 'opacity-40'}`}
          aria-hidden="true"
        />
      </button>
    </th>
  );
};

export const AdminTd: React.FC<{
  children?: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
  colSpan?: number;
}> = ({ children, align = 'left', className = '', colSpan }) => (
  <td
    colSpan={colSpan}
    className={`px-4 py-3.5 align-middle text-[13px] text-ink-700 sm:px-5 ${
      align === 'right' ? 'text-right' : 'text-left'
    } ${className}`}
  >
    {children}
  </td>
);

/** Rangée de tableau homogène : survol discret, filet léger. */
export const ADMIN_ROW = STUDIO_ROW;

/** Cellule de tableau en mode carte (mobile) : libellé au-dessus de la valeur. */
export const AdminDataPair: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div>
    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">{label}</p>
    <div className="mt-0.5 text-[12.5px] font-semibold text-ink-800">{children}</div>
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
        <p className="truncate text-[13px] font-semibold text-ink-950">{title}</p>
        {subtitle && <p className="mt-0.5 truncate text-[11.5px] text-ink-400">{subtitle}</p>}
      </div>
      {badge}
    </div>
    {children && <div className="mt-3 space-y-2">{children}</div>}
    {actions && (
      <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-ink-100 pt-3">{actions}</div>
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
    <p className="text-[12px] text-ink-400">
      {label ?? `Page ${page} sur ${pages}`}
    </p>
    <div className="flex items-center gap-2">
      <AdminButton
        size="sm"
        variant="secondary"
        disabled={page <= 1}
        onClick={() => onPage(Math.max(1, page - 1))}
      >
        Précédent
      </AdminButton>
      <AdminButton
        size="sm"
        variant="secondary"
        disabled={page >= pages}
        onClick={() => onPage(Math.min(pages, page + 1))}
      >
        Suivant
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
  const width = size === 'md' ? 'sm:max-w-md' : size === 'xl' ? 'sm:max-w-3xl' : 'sm:max-w-xl';
  const headingId = labelledBy || `admin-modal-${title.replace(/\W+/g, '-').toLowerCase()}`;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-start sm:overflow-y-auto sm:p-6"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-ink-950/35 backdrop-blur-[2px]" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        onClick={(event) => event.stopPropagation()}
        className={`relative z-10 flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-t-[18px] bg-white shadow-[0_24px_64px_-24px_rgba(11,15,19,0.45)] sm:my-8 sm:rounded-[16px]`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4">
          <div className="min-w-0">
            <h2 id={headingId} className="font-display text-[19px] leading-tight text-ink-950">
              {title}
            </h2>
            {description && <p className="mt-1 text-[12.5px] leading-relaxed text-ink-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="shrink-0 rounded-lg p-1.5 text-ink-300 transition-colors hover:bg-ink-50 hover:text-ink-900"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>

        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-ink-100 bg-ink-50/40 px-5 py-3.5">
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

export const StudioModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'md' | 'lg' | 'xl';
}> = ({ open, onClose, title, eyebrow, description, children, footer, size = 'lg' }) => {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const width = size === 'md' ? 'sm:max-w-md' : size === 'xl' ? 'sm:max-w-3xl' : 'sm:max-w-lg';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div className="absolute inset-0 bg-ink-950/35 backdrop-blur-[2px]" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className={`relative z-10 flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-t-[18px] bg-white shadow-[0_24px_64px_-24px_rgba(11,15,19,0.45)] sm:rounded-[16px]`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">{eyebrow}</p>
            )}
            <h2 className={`font-display text-[19px] leading-tight text-ink-950 ${eyebrow ? 'mt-1' : ''}`}>{title}</h2>
            {description && <p className="mt-1 text-[12.5px] leading-relaxed text-ink-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="shrink-0 rounded-lg p-1.5 text-ink-300 transition-colors hover:bg-ink-50 hover:text-ink-900"
          >
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-ink-100 bg-ink-50/40 px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

/* ── Champs et modale : API v2 autonomes ──────────────────────────────── */

/**
 * Champ de saisie v2. On l'expose pour les pages qui n'utilisent pas
 * `AdminField` (lequel reste en place pour les autres écrans).
 */
export const StudioInput = STUDIO_INPUT;

export const StudioField: React.FC<{
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ label, htmlFor, required, hint, className = '', children }) => (
  <div className={className}>
    <label htmlFor={htmlFor} className="mb-1.5 block text-[11px] font-semibold text-ink-500">
      {label}
      {required && <span className="ml-1 text-rose-500">*</span>}
    </label>
    {children}
    {hint && <p className="mt-1 text-[11.5px] text-ink-400">{hint}</p>}
  </div>
);

/** Liste déroulante v2 : `options` évite de recopier des `<option>` partout. */
export const StudioSelect: React.FC<{
  label: string;
  value: string;
  onChange: React.ChangeEventHandler<HTMLSelectElement>;
  options: Array<{ value: string; label: string }>;
  className?: string;
}> = ({ label, value, onChange, options, className = '' }) => (
  <div className={`shrink-0 sm:w-56 ${className}`}>
    <select
      aria-label={label}
      value={value}
      onChange={onChange}
      className={`${STUDIO_INPUT} cursor-pointer font-medium`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </div>
);
