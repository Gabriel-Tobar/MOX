"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ChevronDown, Tag, X } from "lucide-react";
import { cn, initials } from "@/lib/utils";

/* ============================ BOTÃO ============================ */
const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-pill font-medium whitespace-nowrap transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime";

const btnVariants = {
  lime: "btn-shine bg-lime text-lime-ink font-semibold hover:brightness-110 hover:-translate-y-0.5 hover:shadow-glow",
  dark: "bg-surface-2 border border-line-2 text-text hover:border-lime hover:text-lime-soft hover:-translate-y-0.5",
  ghost: "text-muted hover:text-text hover:bg-surface-2",
  danger: "bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20",
} as const;

const btnSizes = {
  sm: "px-4 py-2 text-[0.85rem]",
  md: "px-5 py-2.5 text-[0.92rem]",
  lg: "px-6 py-3 text-[0.95rem]",
} as const;

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof btnVariants;
  size?: keyof typeof btnSizes;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "lime", size = "md", ...props }, ref) => (
    <button
      ref={ref}
      className={cn(btnBase, btnVariants[variant], btnSizes[size], className)}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export function buttonCls(
  variant: keyof typeof btnVariants = "lime",
  size: keyof typeof btnSizes = "md",
  className?: string,
) {
  return cn(btnBase, btnVariants[variant], btnSizes[size], className);
}

/* ============================ CARD ============================ */
export function Card({
  className,
  spotlight = true,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { spotlight?: boolean }) {
  return (
    <div
      className={cn(
        "card-surface p-5 sm:p-6 shadow-card",
        spotlight && "spot",
        className,
      )}
      {...props}
    />
  );
}

export function SectionTitle({
  title,
  hint,
  right,
  className,
}: {
  title: string;
  hint?: string;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-end justify-between gap-4", className)}>
      <div>
        <h3 className="display text-lg text-text">{title}</h3>
        {hint && <p className="mt-0.5 text-[0.82rem] text-dim">{hint}</p>}
      </div>
      {right}
    </div>
  );
}

/* ============================ BADGE ============================ */
export function Badge({
  children,
  className,
  dot,
  style,
  dotStyle,
}: {
  children: React.ReactNode;
  className?: string;
  dot?: string;
  /** Pra cor dinâmica (hex vindo de dado, não de classe Tailwind) — ex.: estágios de pipeline configuráveis. */
  style?: React.CSSProperties;
  dotStyle?: React.CSSProperties;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-[0.72rem] font-medium ring-1 ring-inset",
        className,
      )}
      style={style}
    >
      {(dot || dotStyle) && <i className={cn("h-1.5 w-1.5 rounded-full", dot)} style={dotStyle} />}
      {children}
    </span>
  );
}

/* ============================ INPUT ============================ */
export interface FieldProps {
  label?: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}
export function Field({ label, hint, error, children }: FieldProps) {
  return (
    <label className="block">
      {label && (
        <span className="mb-1.5 block text-[0.78rem] font-medium text-muted">
          {label}
        </span>
      )}
      {children}
      {hint && !error && (
        <span className="mt-1 block text-[0.72rem] text-dim">{hint}</span>
      )}
      {error && (
        <span className="mt-1 block text-[0.72rem] text-rose-400">{error}</span>
      )}
    </label>
  );
}

const inputCls =
  "w-full rounded-xl bg-surface-2 border border-line-2 px-3.5 py-2.5 text-[0.92rem] text-text placeholder:text-dim outline-none transition-colors focus:border-lime focus:bg-surface-3";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(inputCls, className)} {...props} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(inputCls, "min-h-[92px] resize-y", className)}
    {...props}
  />
));
Textarea.displayName = "Textarea";

/**
 * Dropdown com a cara da MOX (não é o `<select>` nativo do navegador) — mesma API pública
 * (`value`/`onChange`/`children` de `<option>`) pra funcionar como troca direta nos 14+
 * call-sites existentes, sem precisar tocar em cada um deles.
 */
export const Select = React.forwardRef<
  HTMLButtonElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, value, onChange, disabled, name, id }, ref) => {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  const options = React.useMemo(
    () =>
      React.Children.toArray(children)
        .filter((c): c is React.ReactElement<React.OptionHTMLAttributes<HTMLOptionElement>> => React.isValidElement(c))
        .map((c) => ({
          value: c.props.value !== undefined ? String(c.props.value) : String(c.props.children ?? ""),
          label: c.props.children,
          disabled: c.props.disabled,
        })),
    [children],
  );
  const current = options.find((o) => o.value === value) ?? options[0];

  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  function pick(v: string) {
    setOpen(false);
    onChange?.({ target: { value: v, name } } as unknown as React.ChangeEvent<HTMLSelectElement>);
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={ref}
        type="button"
        id={id}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          inputCls,
          "flex cursor-pointer items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <span className="truncate">{current?.label}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-dim transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-line-2 bg-surface-2 p-1.5 shadow-card"
          >
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                disabled={o.disabled}
                onClick={() => pick(o.value)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[0.86rem] transition-colors disabled:pointer-events-none disabled:opacity-40",
                  o.value === current?.value ? "bg-lime/10 text-lime-soft" : "text-muted hover:bg-surface-3 hover:text-text",
                )}
              >
                <span className="truncate">{o.label}</span>
                {o.value === current?.value && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
Select.displayName = "Select";

/* ============================ AVATAR ============================ */
export function Avatar({
  name,
  url,
  size = 36,
  className,
}: {
  name: string;
  url?: string;
  size?: number;
  className?: string;
}) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={name}
      width={size}
      height={size}
      className={cn("rounded-full object-cover", className)}
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className={cn(
        "grid place-items-center rounded-full bg-lime/15 font-medium text-lime-soft ring-1 ring-inset ring-lime/25",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
}

/* ============================ SWITCH ============================ */
/** Botão sólido on/off (sem "pininho" deslizante) — muda cor e ícone no clique. */
export function Switch({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cn(
        "grid h-7 w-12 shrink-0 place-items-center rounded-lg border transition-colors disabled:opacity-40",
        checked
          ? "border-lime/40 bg-lime text-lime-ink"
          : "border-line-2 bg-surface-3 text-dim hover:text-muted",
      )}
    >
      {checked ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <X className="h-3.5 w-3.5" />}
    </button>
  );
}

/* ============================ PROGRESS ============================ */
export function Progress({ value }: { value: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
      <div
        className="h-full rounded-full bg-gradient-to-r from-lime-soft to-lime transition-[width] duration-700"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

/* ============================ CONFIRM DIALOG ============================ */
/** Modal de confirmação genérico — usar dentro de <AnimatePresence>{open && <ConfirmDialog .../>}</AnimatePresence>. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCancel}
      className="fixed inset-0 z-[200] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-line-2 bg-surface p-6 shadow-card"
      >
        <h3 className="display text-lg text-text">{title}</h3>
        <p className="mt-2 text-[0.86rem] leading-relaxed text-muted">{description}</p>
        <div className="mt-5 flex justify-end gap-2.5">
          <Button variant="dark" size="sm" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? "danger" : "lime"} size="sm" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ============================ TAG INPUT ============================ */
/** Chip input reutilizável — Enter ou vírgula adiciona, Backspace no campo vazio remove o último. */
export function TagInput({
  value,
  onChange,
  placeholder,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = React.useState("");

  function commit(raw: string) {
    const v = raw.trim();
    if (v && !value.includes(v)) onChange([...value, v]);
    setDraft("");
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit(draft);
    } else if (e.key === "Backspace" && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 focus-within:border-lime">
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-2 py-1 text-[0.76rem] text-violet-300">
          <Tag className="h-3 w-3" />
          {tag}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== tag))} className="text-violet-300/70 hover:text-violet-200">
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => draft && commit(draft)}
        placeholder={value.length ? "" : placeholder}
        className="min-w-[120px] flex-1 bg-transparent text-[0.85rem] text-text outline-none placeholder:text-dim"
      />
    </div>
  );
}
