import React from 'react';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive focus-visible:ring-offset-2';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'quiet' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'border border-olive bg-olive text-white hover:bg-olive-fonce hover:border-olive-fonce',
  secondary: 'border border-cacao bg-cacao text-white hover:bg-cacao/90',
  outline: 'border border-cacao/20 bg-white text-cacao hover:border-cacao/40 hover:bg-paille',
  quiet: 'border border-transparent bg-transparent text-cacao hover:bg-paille',
  danger: 'border border-red-700 bg-red-700 text-white hover:bg-red-800',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 text-site-14',
  md: 'min-h-11 px-5 text-site-14',
  lg: 'min-h-12 px-6 text-site-16',
};

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
};

/** Public-site button primitive. Defaults to `type="button"` to avoid accidental form submission. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', fullWidth = false, type = 'button', className = '', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-site-12 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${focusRing} ${buttonVariants[variant]} ${buttonSizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`.trim()}
      {...props}
    />
  ),
);
Button.displayName = 'Button';

export type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
};

/** Labeled input with built-in hint/error association and a visible keyboard focus state. */
export const Field = React.forwardRef<HTMLInputElement, FieldProps>(
  ({ id, label, hint, error, className = '', containerClassName = '', ...inputProps }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? inputProps.name ?? generatedId;
    const hintId = inputId ? `${inputId}-hint` : undefined;
    const errorId = inputId && error ? `${inputId}-error` : undefined;
    const describedBy = [inputProps['aria-describedby'], hint && hintId, error && errorId]
      .filter(Boolean)
      .join(' ') || undefined;

    return (
      <div className={`grid gap-1.5 ${containerClassName}`.trim()}>
        <label htmlFor={inputId} className="text-site-14 font-medium text-cacao">
          {label}
          {inputProps.required && <span aria-hidden="true" className="ml-1 text-red-700">*</span>}
        </label>
        <input
          {...inputProps}
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : inputProps['aria-invalid']}
          aria-describedby={describedBy}
          className={`min-h-11 w-full rounded-site-12 border bg-white px-3.5 py-2.5 text-site-16 text-cacao placeholder:text-gray-500 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500 ${focusRing} ${error ? 'border-red-700' : 'border-cacao/25 hover:border-cacao/40'} ${className}`.trim()}
        />
        {hint && <p id={hintId} className="text-site-14 text-gray-600">{hint}</p>}
        {error && <p id={errorId} className="text-site-14 font-medium text-red-800" role="alert">{error}</p>}
      </div>
    );
  },
);
Field.displayName = 'Field';

export type CardProps = React.HTMLAttributes<HTMLElement> & {
  as?: 'article' | 'div' | 'section';
  padding?: 'sm' | 'md' | 'lg';
};

const cardPadding = { sm: 'p-4', md: 'p-5 sm:p-6', lg: 'p-6 sm:p-8' };

/** Neutral public content surface; accepts semantic section/article elements. */
export const Card = React.forwardRef<HTMLElement, CardProps>(
  ({ as: Element = 'div', padding = 'md', className = '', ...props }, ref) => (
    <Element
      ref={ref as React.Ref<HTMLDivElement & HTMLElement>}
      className={`rounded-site-24 border border-cacao/10 bg-white shadow-sm ${cardPadding[padding]} ${className}`.trim()}
      {...props}
    />
  ),
);
Card.displayName = 'Card';

export type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & {
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
};

const badgeTones: Record<NonNullable<BadgeProps['tone']>, string> = {
  neutral: 'border-cacao/15 bg-paille text-cacao',
  success: 'border-olive/25 bg-olive/10 text-olive-fonce',
  warning: 'border-amber-700/25 bg-amber-50 text-amber-900',
  danger: 'border-red-700/20 bg-red-50 text-red-800',
};

export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', className = '', ...props }) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-site-12 font-semibold ${badgeTones[tone]} ${className}`.trim()}
    {...props}
  />
);
Badge.displayName = 'Badge';

export type NoticeProps = React.HTMLAttributes<HTMLDivElement> & {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  announce?: boolean;
};

const noticeTones: Record<NonNullable<NoticeProps['tone']>, string> = {
  info: 'border-cacao/15 bg-paille text-cacao',
  success: 'border-olive/25 bg-olive/5 text-cacao',
  warning: 'border-amber-700/25 bg-amber-50 text-amber-950',
  danger: 'border-red-700/20 bg-red-50 text-red-900',
};

export const Notice: React.FC<NoticeProps> = ({
  tone = 'info', title, announce = true, className = '', children, ...props
}) => (
  <div
    role={announce ? (tone === 'danger' ? 'alert' : 'status') : undefined}
    aria-live={announce ? (tone === 'danger' ? 'assertive' : 'polite') : undefined}
    className={`rounded-site-12 border p-4 ${noticeTones[tone]} ${className}`.trim()}
    {...props}
  >
    {title && <p className="mb-1 font-semibold">{title}</p>}
    {children}
  </div>
);
Notice.displayName = 'Notice';

export type SectionProps = React.HTMLAttributes<HTMLElement> & {
  title?: string;
  description?: React.ReactNode;
  headingId?: string;
};

export const Section: React.FC<SectionProps> = ({
  title, description, headingId, className = '', children, ...props
}) => (
  <section
    aria-labelledby={title ? headingId : undefined}
    className={`space-y-5 ${className}`.trim()}
    {...props}
  >
    {(title || description) && (
      <header>
        {title && <h2 id={headingId} className="font-display text-site-24 leading-tight text-cacao">{title}</h2>}
        {description && <p className="mt-2 max-w-3xl text-site-16 leading-relaxed text-gray-700">{description}</p>}
      </header>
    )}
    {children}
  </section>
);
Section.displayName = 'Section';

export type EmptyStateProps = React.HTMLAttributes<HTMLDivElement> & {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  title, description, action, icon, className = '', ...props
}) => (
  <div className={`rounded-site-24 border border-dashed border-cacao/20 bg-creme px-6 py-10 text-center ${className}`.trim()} {...props}>
    {icon && <span aria-hidden="true" className="mb-3 inline-flex text-gray-600">{icon}</span>}
    <h3 className="font-display text-site-24 text-cacao">{title}</h3>
    {description && <p className="mx-auto mt-2 max-w-lg text-site-14 leading-relaxed text-gray-700">{description}</p>}
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
);
EmptyState.displayName = 'EmptyState';
