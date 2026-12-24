// Controls for a component's props, read from its schema: a list for a choice, a switch for
// something that's on or off, a field for words.
import * as React from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ComponentDoc, PropDef } from "@/data/workspace";
import {
  controlFor,
  propText,
  settable,
  toWrite,
  valueOf,
  withAttr,
  type Attrs,
} from "@/lib/preview-props";
import { cn } from "@/lib/utils";

/** Prop names are literal code, so their controls are labeled in mono. */
export const PROP_NAME = "font-mono text-xs font-normal text-muted-foreground";

/** A name and what it's set with: one above the other, or side by side where there's room. */
export const PROP_ROW =
  "grid gap-1.5 @xs/props:grid-cols-[6.5rem_minmax(0,1fr)] @xs/props:items-center";

const isOn = (value: string) => value !== "" && value !== "false";

/** Keeps what's typed as typed, while the value it hands on is tidied. */
function TextControl({
  value,
  digits,
  onChange,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string;
  digits?: boolean;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = React.useState({ typed: value, value });
  if (draft.value !== value) setDraft({ typed: value, value });
  return (
    <Input
      {...props}
      inputMode={digits ? "numeric" : undefined}
      autoComplete="off"
      value={draft.typed}
      onChange={(e) => {
        const typed = digits ? e.target.value.replace(/\D/g, "").slice(0, 4) : e.target.value;
        const next = propText(typed);
        setDraft({ typed, value: next });
        if (next !== value) onChange(next);
      }}
    />
  );
}

function ChoiceControl({
  id,
  name,
  options,
  value,
  onChange,
}: {
  id: string;
  name: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  // Two or three short words fit side by side, where one click picks any of them.
  if (options.length <= 3 && options.join("").length <= 18)
    return (
      <ToggleGroup
        variant="outline"
        size="sm"
        spacing={0}
        value={[value]}
        onValueChange={(next: string[]) => next[0] && onChange(next[0])}
        aria-label={name}
        className="w-full"
      >
        {options.map((option) => (
          <ToggleGroupItem key={option} value={option} className="flex-1 font-mono text-xs">
            {option}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    );
  return (
    <Select
      items={options.map((option) => ({ value: option, label: option }))}
      value={value}
      onValueChange={(next) => next && onChange(next)}
    >
      <SelectTrigger id={id} aria-label={name} className="w-full font-mono text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option} className="font-mono text-xs">
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PropControls({
  component,
  attrs,
  onChange,
  check,
}: {
  component: ComponentDoc;
  attrs: Attrs;
  onChange: (attrs: Attrs) => void;
  /** What's wrong with a prop's words, said under its field. */
  check?: (name: string, value: string) => string | undefined;
}) {
  const id = React.useId();
  const props = settable(component);
  const set = (prop: PropDef, value: string) =>
    onChange(withAttr(attrs, prop.name, toWrite(prop, value)));
  /** One prop refining another, like `icon_position`, waits until there's something to refine. */
  const waits = (prop: PropDef) =>
    props.some((other) => prop.name.startsWith(`${other.name}_`) && !isOn(valueOf(other, attrs)));
  const flags = props.filter((prop) => controlFor(prop)?.kind === "flag");
  return (
    <div className="grid gap-4 @xs/props:gap-2.5">
      {props.map((prop) => {
        const control = controlFor(prop);
        if (!control || control.kind === "flag" || waits(prop)) return null;
        const problem = check?.(prop.name, attrs[prop.name] ?? "");
        const field = `${id}-${prop.name}`;
        return (
          <div key={prop.name} className={PROP_ROW}>
            <Label htmlFor={field} className={PROP_NAME} title={prop.description}>
              {prop.name}
            </Label>
            {control.kind === "choice" ? (
              <ChoiceControl
                id={field}
                name={prop.name}
                options={control.options}
                value={valueOf(prop, attrs)}
                onChange={(value) => set(prop, value)}
              />
            ) : (
              <TextControl
                id={field}
                value={attrs[prop.name] ?? ""}
                placeholder={prop.default}
                digits={control.kind === "number"}
                onChange={(value) => set(prop, value)}
                aria-invalid={problem ? true : undefined}
                aria-describedby={problem ? `${field}-problem` : undefined}
              />
            )}
            {problem && (
              <p id={`${field}-problem`} className="text-xs text-bad @xs/props:col-start-2">
                {problem}
              </p>
            )}
          </div>
        );
      })}
      {flags.length > 0 && (
        <div className="grid gap-2.5 @xs/props:mt-1 @xs/props:flex @xs/props:flex-wrap @xs/props:gap-x-6">
          {flags.map((prop) => {
            const control = controlFor(prop);
            const field = `${id}-${prop.name}`;
            return (
              <div
                key={prop.name}
                className="flex items-center justify-between gap-2 @xs/props:flex-row-reverse"
              >
                <Label htmlFor={field} className={PROP_NAME} title={prop.description}>
                  {prop.name}
                </Label>
                <Switch
                  id={field}
                  size="sm"
                  checked={isOn(valueOf(prop, attrs))}
                  onCheckedChange={(on: boolean) =>
                    set(prop, on && control?.kind === "flag" ? control.on : offFor(prop))
                  }
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Off is `false` for a yes or no, and nothing at all for an icon or an image. */
const offFor = (prop: PropDef) => (prop.type === "boolean" ? "false" : "");

/** The room the rows measure, so they sit side by side in a card and stacked in a narrow panel. */
export function PropPanel({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("@container/props", className)} {...props} />;
}
