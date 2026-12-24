import * as React from "react";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  InfoIcon,
  Loader2Icon,
  PlusIcon,
  TriangleAlertIcon,
  CircleCheckIcon,
  OctagonAlertIcon,
  ImageIcon,
  XIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

/* Charged UI renders inside its own scope so its tokens never leak into Corpus. */
export function CuiScope({
  dark,
  className,
  children,
}: {
  dark?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("cui", className)} data-canvas={dark ? "dark" : "light"}>
      {children}
    </div>
  );
}

export type CButtonProps = {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  label?: string;
  icon?: boolean;
  iconEnd?: boolean;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
};

export function CButton({
  variant = "secondary",
  size = "md",
  label = "Save changes",
  icon,
  iconEnd,
  disabled,
  loading,
  className,
}: CButtonProps) {
  const Icon = iconEnd ? ArrowRightIcon : PlusIcon;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-busy={loading || undefined}
      disabled={disabled}
      className={cn(
        "inline-flex shrink-0 cursor-default items-center justify-center gap-2 rounded-[8px] font-medium whitespace-nowrap transition-colors select-none outline-none",
        size === "sm" && "h-8 px-3 text-[13px]",
        size === "md" && "h-10 px-[14px] text-sm",
        size === "lg" && "h-12 px-5 text-[15px]",
        variant === "primary" && "bg-(--cui-charge) text-white hover:bg-(--cui-charge-deep)",
        variant === "secondary" &&
          "bg-(--cui-surface) text-(--cui-ink) ring-1 ring-(--cui-line) ring-inset hover:bg-(--cui-subtle)",
        variant === "ghost" && "text-(--cui-ink) hover:bg-(--cui-subtle)",
        variant === "danger" && "bg-(--cui-danger) text-white hover:brightness-95",
        disabled && "opacity-45",
        className,
      )}
    >
      {loading ? (
        <Loader2Icon className="size-4 animate-spin" aria-hidden />
      ) : (
        icon && !iconEnd && <Icon className="size-4" aria-hidden />
      )}
      {label}
      {icon && iconEnd && !loading && <Icon className="size-4" aria-hidden />}
    </button>
  );
}

export function CCallout({
  tone = "info",
  title,
  body,
  dismissible,
  className,
}: {
  tone?: "info" | "success" | "warning" | "danger";
  title: string;
  body?: string;
  dismissible?: boolean;
  className?: string;
}) {
  const Icon = {
    info: InfoIcon,
    success: CircleCheckIcon,
    warning: TriangleAlertIcon,
    danger: OctagonAlertIcon,
  }[tone];
  return (
    <div
      className={cn(
        "flex gap-3 rounded-[8px] p-3.5 text-left text-sm",
        tone === "info" && "bg-(--cui-charge-soft)",
        tone === "success" && "bg-(--cui-success-soft)",
        tone === "warning" && "bg-(--cui-warning-soft)",
        tone === "danger" && "bg-(--cui-danger-soft)",
        className,
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "info" && "text-(--cui-charge)",
          tone === "success" && "text-(--cui-success)",
          tone === "warning" && "text-(--cui-warning)",
          tone === "danger" && "text-(--cui-danger)",
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        {body && <p className={cn("text-(--cui-muted)", title && "mt-0.5")}>{body}</p>}
      </div>
      {dismissible && <XIcon className="mt-0.5 size-4 shrink-0 text-(--cui-muted)" aria-hidden />}
    </div>
  );
}

export function CBadge({
  tone = "neutral",
  label,
}: {
  tone?: "neutral" | "info" | "success" | "warning" | "danger";
  label: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium",
        tone === "neutral" &&
          "bg-(--cui-surface) text-(--cui-ink) ring-1 ring-(--cui-line) ring-inset",
        tone === "info" && "bg-(--cui-charge-soft) text-(--cui-charge)",
        tone === "success" && "bg-(--cui-success-soft) text-(--cui-success)",
        tone === "warning" && "bg-(--cui-warning-soft) text-(--cui-warning)",
        tone === "danger" && "bg-(--cui-danger-soft) text-(--cui-danger)",
      )}
    >
      {label}
    </span>
  );
}

export function CCard({
  title,
  body,
  footer,
  variant = "outline",
  link,
  plain,
  small,
  items,
  nested,
}: {
  title: string;
  body?: string;
  footer?: string;
  /** A plain list in the body slot. */
  items?: string[];
  /** Another card in the body slot, which the page says not to do. */
  nested?: boolean;
  variant?: "outline" | "elevated" | "plain";
  /** The whole card is a link, and its title looks like one. */
  link?: boolean;
  /** Without the image above the title. */
  plain?: boolean;
  small?: boolean;
}) {
  return (
    <div
      className={cn(
        "w-full overflow-hidden rounded-[12px] text-left",
        variant !== "plain" && "bg-(--cui-surface)",
        variant === "outline" && "ring-1 ring-(--cui-line)",
        variant === "elevated" && "shadow-[0_10px_30px_-10px_rgb(0_0_0/0.3)]",
      )}
    >
      {!plain && (
        <div
          className={cn(
            "flex items-center justify-center text-(--cui-muted)",
            variant === "outline" ? "bg-(--cui-subtle)" : "bg-(--cui-line)",
            variant === "plain" && "rounded-[12px]",
            small ? "h-10" : "h-20",
          )}
        >
          <ImageIcon className="size-5" aria-hidden />
        </div>
      )}
      <div className={cn(small ? "p-3" : "p-4", variant === "plain" && "px-0")}>
        <p
          className={cn(
            "font-semibold tracking-tight",
            small && "text-sm",
            link && "text-(--cui-charge)",
          )}
        >
          {title}
        </p>
        {body && (
          <p className={cn("mt-1 text-(--cui-muted)", small ? "text-xs" : "text-sm")}>{body}</p>
        )}
        {!!items?.length && (
          <div className="mt-2 grid gap-1 text-sm text-(--cui-muted)">
            {items.map((x) => (
              <span key={x}>{x}</span>
            ))}
          </div>
        )}
        {nested && (
          <div className="mt-3 rounded-[12px] p-3 ring-1 ring-(--cui-line)">
            <p className="text-sm font-semibold">Related program</p>
            <p className="text-xs text-(--cui-muted)">Another card inside</p>
          </div>
        )}
        {footer && (
          <p className="mt-3 border-t border-(--cui-line) pt-2.5 text-xs text-(--cui-muted)">
            {footer}
          </p>
        )}
      </div>
    </div>
  );
}

export function CField({
  label = "Email",
  type = "email",
  help = "We’ll send the receipt here.",
  placeholderOnly,
  error,
  required,
}: {
  label?: string;
  type?: "text" | "email" | "password" | "number";
  help?: string;
  placeholderOnly?: boolean;
  error?: string;
  required?: boolean;
}) {
  const typed = { text: "", email: "name@school.edu", password: "••••••••", number: "0" }[type];
  return (
    <div className="grid w-full max-w-64 gap-1.5 text-left">
      {!placeholderOnly && (
        <span className="text-sm font-medium">
          {label}
          {required && <span className="text-(--cui-danger)"> *</span>}
        </span>
      )}
      <div
        className={cn(
          "flex h-10 items-center rounded-[8px] bg-(--cui-surface) px-3 text-sm text-(--cui-muted) ring-1 ring-(--cui-line) ring-inset",
          error && "ring-(--cui-danger)",
        )}
      >
        {placeholderOnly ? label : typed}
      </div>
      {error ? (
        <span className="text-xs text-(--cui-danger)">{error}</span>
      ) : (
        help && <span className="text-xs text-(--cui-muted)">{help}</span>
      )}
    </div>
  );
}

export function CMenu({
  active = [1],
  vertical,
}: {
  /** Which items are marked as the current page. */
  active?: number[];
  vertical?: boolean;
}) {
  return (
    <nav
      className={cn("flex gap-1 text-sm font-medium", vertical ? "w-44 flex-col" : "items-center")}
    >
      {["Programs", "Admissions", "About"].map((x, i) => (
        <span
          key={x}
          className={cn(
            "rounded-[8px] px-3 py-1.5",
            active.includes(i)
              ? "bg-(--cui-charge-soft) text-(--cui-charge)"
              : "text-(--cui-muted)",
          )}
        >
          {x}
        </span>
      ))}
    </nav>
  );
}

export function CTabs({ selected = 0 }: { selected?: number }) {
  return (
    <div className="w-full max-w-72 text-sm">
      <div className="flex gap-5 border-b border-(--cui-line)">
        {["Overview", "Specs", "Reviews"].map((x, i) => (
          <span
            key={x}
            className={cn(
              "-mb-px border-b-2 pb-2 font-medium",
              i === selected
                ? "border-(--cui-charge) text-(--cui-ink)"
                : "border-transparent text-(--cui-muted)",
            )}
          >
            {x}
          </span>
        ))}
      </div>
      <div
        className={cn("mt-3 h-2 rounded-full bg-(--cui-line)", selected % 2 ? "w-3/5" : "w-4/5")}
      />
      <div
        className={cn("mt-2 h-2 rounded-full bg-(--cui-line)", selected % 2 ? "w-4/5" : "w-3/5")}
      />
    </div>
  );
}

export function CAccordion({ multiple }: { multiple?: boolean }) {
  return (
    <div className="w-full max-w-72 divide-y divide-(--cui-line) rounded-[8px] text-left text-sm ring-1 ring-(--cui-line)">
      {[
        ["How long is the program?", "Two years full time."],
        ["Can I study part time?", "Yes, over four years."],
      ].map(([question, answer], i) => {
        const open = i === 0 || multiple;
        return (
          <div key={question} className="px-3 py-2.5">
            <div className="flex items-center justify-between font-medium">
              {question}
              <ChevronDownIcon
                className={cn("size-4 text-(--cui-muted)", open && "rotate-180")}
                aria-hidden
              />
            </div>
            {open && <p className="mt-1 text-(--cui-muted)">{answer}</p>}
          </div>
        );
      })}
    </div>
  );
}

export function CHero({
  heading = "Build what’s next at State",
  subheading = "Programs for people who make things.",
  cta = "Explore programs",
  centered,
}: {
  heading?: string;
  subheading?: string;
  cta?: string;
  centered?: boolean;
}) {
  return (
    <div className={cn("w-full max-w-80", centered ? "text-center" : "text-left")}>
      <p className="text-xl leading-tight font-bold tracking-[-0.035em]">{heading}</p>
      {subheading && <p className="mt-1.5 text-sm text-(--cui-muted)">{subheading}</p>}
      {cta && <CButton variant="primary" size="sm" label={cta} className="mt-3" />}
    </div>
  );
}

export function CBreadcrumb({
  items = ["Home", "Programs", "Design"],
  hideCurrent,
}: {
  items?: string[];
  hideCurrent?: boolean;
}) {
  return (
    <nav className="flex items-center gap-1.5 text-sm">
      {(hideCurrent ? items.slice(0, -1) : items).map((x, i) => (
        <React.Fragment key={x}>
          {i > 0 && <ChevronRightIcon className="size-3.5 text-(--cui-muted)" aria-hidden />}
          <span className={i === items.length - 1 ? "font-medium" : "text-(--cui-charge)"}>
            {x}
          </span>
        </React.Fragment>
      ))}
    </nav>
  );
}

/** The page numbers worth showing: the first, the last, and the ones around this one. */
function pagesNear(current: number, total: number) {
  const near = [1, current, current + 1, total].filter((n) => n >= 1 && n <= total);
  const out: string[] = [];
  let last = 0;
  for (const n of [...new Set(near)].sort((a, b) => a - b)) {
    if (n === last + 2) out.push(String(n - 1));
    else if (n > last + 1) out.push("…");
    out.push(String(n));
    last = n;
  }
  return out;
}

export function CPagination({
  current = 4,
  total = 12,
  all,
}: {
  current?: number;
  total?: number;
  all?: boolean;
}) {
  const last = Math.min(Math.max(total, 1), 999);
  const now = Math.min(Math.max(current, 1), last);
  const pages = all ? Array.from({ length: last }, (_, i) => String(i + 1)) : pagesNear(now, last);
  return (
    <nav className={cn("flex items-center gap-1 text-sm", all && "flex-wrap")}>
      <span className="flex size-8 items-center justify-center rounded-[8px] text-(--cui-muted)">
        <ChevronLeftIcon className="size-4" aria-hidden />
      </span>
      {pages.map((page, i) => (
        <span
          key={i}
          className={cn(
            "flex h-8 min-w-8 items-center justify-center rounded-[8px] px-1.5 tabular-nums",
            page === String(now) ? "bg-(--cui-charge) text-white" : "text-(--cui-ink)",
          )}
        >
          {page}
        </span>
      ))}
      <span className="flex size-8 items-center justify-center rounded-[8px] text-(--cui-muted)">
        <ChevronRightIcon className="size-4" aria-hidden />
      </span>
    </nav>
  );
}

export function CPager({ previous = true, next = true }: { previous?: boolean; next?: boolean }) {
  return (
    <nav className="flex w-full max-w-64 items-center justify-between gap-8 text-sm font-medium text-(--cui-charge)">
      <span className={cn("flex items-center gap-1", !previous && "invisible")}>
        <ChevronLeftIcon className="size-4" aria-hidden /> Previous
      </span>
      <span className={cn("flex items-center gap-1", !next && "invisible")}>
        Next <ChevronRightIcon className="size-4" aria-hidden />
      </span>
    </nav>
  );
}

/** Small, static preview for each component in the gallery. */
export function ComponentThumb({ id }: { id: string }) {
  switch (id) {
    case "button":
      return (
        <div className="flex gap-2">
          <CButton variant="primary" size="sm" label="Save changes" />
          <CButton size="sm" label="Cancel" />
        </div>
      );
    case "card":
      return (
        <div className="w-40">
          <CCard small title="Industrial design" body="Two-year studio program" />
        </div>
      );
    case "callout":
      return <CCallout tone="warning" title="Applications close Friday" className="w-56" />;
    case "form-field":
      return <CField />;
    case "menu":
      return <CMenu />;
    case "tabs":
      return <CTabs />;
    case "badge":
      return (
        <div className="flex gap-1.5">
          <CBadge tone="success" label="Open" />
          <CBadge tone="info" label="New" />
          <CBadge label="Online" />
        </div>
      );
    case "accordion":
      return <CAccordion />;
    case "hero":
      return <CHero />;
    case "breadcrumb":
      return <CBreadcrumb />;
    case "pagination":
      return <CPagination />;
    case "pager":
      return <CPager />;
    default:
      return null;
  }
}

type Attrs = Record<string, string>;

/**
 * One `<Preview component="…" …props />` line from a page, as the component it names.
 * The attributes are the component's props as text; a bare attribute is a true flag. In this
 * prototype, Charged UI's components are drawn here; Phase 1 renders each platform's own.
 */
export function PreviewOf({ attrs }: { attrs: Attrs }) {
  const flag = (k: string) => attrs[k] !== undefined && attrs[k] !== "false";
  const list = (k: string) =>
    (attrs[k] ?? "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  const number = (k: string) => (/^\d+$/.test(attrs[k] ?? "") ? Number(attrs[k]) : undefined);
  switch (attrs.component) {
    case "button":
      return (
        <CButton
          variant={attrs.variant as CButtonProps["variant"]}
          size={attrs.size as CButtonProps["size"]}
          label={attrs.label}
          icon={flag("icon")}
          iconEnd={attrs.icon_position === "end"}
          loading={flag("loading")}
          disabled={flag("disabled")}
        />
      );
    case "callout":
      return (
        <CCallout
          tone={attrs.tone as "info"}
          title={attrs.title ?? ""}
          body={attrs.body}
          dismissible={flag("dismissible")}
          className="w-64"
        />
      );
    case "badge":
      return <CBadge tone={attrs.tone as "info"} label={attrs.label ?? ""} />;
    case "card":
      return (
        <div className="w-52">
          <CCard
            title={attrs.title ?? ""}
            body={attrs.body}
            footer={attrs.footer}
            variant={attrs.variant as "outline"}
            link={!!attrs.href}
            plain={!attrs.media}
            items={list("items")}
            nested={flag("nested")}
          />
        </div>
      );
    case "form-field":
      // An empty label means the placeholder is doing the label's job.
      return (
        <CField
          label={attrs.label || "Email"}
          placeholderOnly={attrs.label === ""}
          type={(attrs.type as "text") ?? "text"}
          help={attrs.help ?? ""}
          error={attrs.error}
          required={flag("required")}
        />
      );
    case "menu":
      return (
        <CMenu
          vertical={attrs.orientation === "vertical"}
          active={attrs.active_trail === "false" ? [] : list("active").length > 1 ? [0, 1] : [1]}
        />
      );
    case "tabs":
      return <CTabs selected={number("selected")} />;
    case "accordion":
      return <CAccordion multiple={flag("multiple")} />;
    case "hero":
      return (
        <CHero
          heading={attrs.heading}
          subheading={attrs.subheading ?? ""}
          cta={attrs.cta_label ?? ""}
          centered={attrs.align === "center"}
        />
      );
    case "breadcrumb":
      return (
        <CBreadcrumb
          items={list("items").length ? list("items") : undefined}
          hideCurrent={attrs.show_current === "false"}
        />
      );
    case "pagination":
      return (
        <CPagination
          current={number("current")}
          total={number("total")}
          all={attrs.pages === "all"}
        />
      );
    case "pager":
      return <CPager previous={!!attrs.prev_href} next={!!attrs.next_href} />;
    default:
      return <span className="text-sm text-(--cui-muted)">No preview for “{attrs.component}”</span>;
  }
}

/** Components that stack when an example shows several; the rest sit side by side. */
const STACKED = new Set(["callout", "form-field", "card", "hero", "accordion"]);

/** A row or stack of Preview lines on the system's own canvas. */
export function Previews({
  list,
  dark,
  className,
}: {
  list: Attrs[];
  dark: boolean;
  className?: string;
}) {
  const stacked = list.every((a) => STACKED.has(a.component));
  return (
    <CuiScope
      dark={dark}
      className={cn(
        "pointer-events-none flex min-h-36 items-center justify-center gap-2 bg-(--cui-subtle) p-6",
        stacked ? "flex-col" : "flex-wrap",
        className,
      )}
    >
      {list.map((a, i) => (
        <PreviewOf key={i} attrs={a} />
      ))}
    </CuiScope>
  );
}
