import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { components, type PropDef } from "@/data/workspace";
import { controlFor, sampleAttrs, settable, withAttr, type Attrs } from "@/lib/preview-props";
import { PreviewOf } from "./charged-ui";

const draw = (component: string, attrs: Attrs) =>
  renderToStaticMarkup(<PreviewOf attrs={{ ...attrs, component }} />);

// A link looks the same as the button it's styled as.
const LOOKS_THE_SAME = ["button.href"];

const props = components.flatMap((c) =>
  settable(c)
    .filter((prop) => !LOOKS_THE_SAME.includes(`${c.id}.${prop.name}`))
    .map((prop) => [`${c.id}.${prop.name}`, c.id, prop] as const),
);

/** Values unlike the one a prop has now. An undefined one takes the prop away. */
function others(prop: PropDef, now: string | undefined): (string | undefined)[] {
  const control = controlFor(prop)!;
  const value = now ?? prop.default ?? "";
  if (control.kind === "choice") return control.options.filter((option) => option !== value);
  if (control.kind === "number") return ["2"];
  // What matters about a link is whether there is one.
  if (control.kind === "text") return [prop.type === "uri" && now ? undefined : "Something else"];
  if (value === "" || value === "false") return [control.on];
  return [prop.type === "boolean" ? "false" : undefined];
}

describe("the sample components", () => {
  it.each(props)("%s changes what's drawn", (_, id, prop) => {
    // An icon has to be there before it can move.
    const extra: Attrs = prop.name === "icon_position" ? { icon: "plus" } : {};
    const start = { ...sampleAttrs(id), ...extra };
    for (const value of others(prop, start[prop.name]))
      expect(draw(id, withAttr(start, prop.name, value)), value).not.toBe(draw(id, start));
  });
});
