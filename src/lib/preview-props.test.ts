import { describe, expect, it } from "vite-plus/test";

import { components, guidelineFiles } from "@/data/workspace";
import {
  componentOf,
  controlFor,
  includeSnippet,
  propText,
  readLine,
  sampleLine,
  settable,
  toWrite,
  twigFor,
  twigForLines,
  valueOf,
  withAttr,
  writeLine,
} from "./preview-props";
import { SAMPLE_FILES } from "./store";

const prop = (id: string, name: string) => componentOf(id)!.props.find((p) => p.name === name)!;

/** Every Preview line in the sample pages. */
const lines = [...Object.values(SAMPLE_FILES), ...Object.values(guidelineFiles).map((g) => g.body)]
  .join("\n")
  .split("\n")
  .filter((line) => line.startsWith("<Preview"));

describe("setting a preview's props", () => {
  it("reads and writes every sample line without changing it", () => {
    expect(lines.length).toBeGreaterThan(15);
    for (const line of lines) {
      const read = readLine(line)!;
      expect(writeLine(read.component.id, read.attrs)).toBe(line);
    }
  });

  it("knows what each prop takes from its type", () => {
    expect(controlFor(prop("button", "variant"))).toEqual({
      kind: "choice",
      options: ["primary", "secondary", "ghost", "danger"],
    });
    expect(controlFor(prop("button", "loading"))).toEqual({ kind: "flag", on: "true" });
    expect(controlFor(prop("button", "icon"))).toEqual({ kind: "flag", on: "plus" });
    expect(controlFor(prop("pagination", "current"))).toEqual({ kind: "number" });
    expect(controlFor(prop("button", "href"))).toEqual({ kind: "text" });
    expect(controlFor(prop("tabs", "items"))).toBeNull();
    // A slot takes words too.
    expect(settable(componentOf("callout")!).map((p) => p.name)).toContain("body");
    // Every component has something to set.
    for (const c of components) expect(settable(c), c.id).not.toHaveLength(0);
  });

  it("leaves a default out of the line, and keeps what a component can't do without", () => {
    expect(toWrite(prop("button", "size"), "md")).toBeUndefined();
    expect(toWrite(prop("button", "size"), "lg")).toBe("lg");
    expect(toWrite(prop("button", "loading"), "false")).toBeUndefined();
    expect(toWrite(prop("menu", "active_trail"), "false")).toBe("false");
    expect(toWrite(prop("callout", "title"), "")).toBeUndefined();
    expect(toWrite(prop("form-field", "label"), "")).toBe("");
    expect(valueOf(prop("button", "size"), {})).toBe("md");
  });

  it("changes one prop where it stands, and leaves the rest alone", () => {
    const { component, attrs } = readLine(
      '<Preview component="button" size="sm" loading label="a > b" data-x="kept" />',
    )!;
    expect(writeLine(component.id, withAttr(attrs, "size", "lg"))).toBe(
      '<Preview component="button" size="lg" loading label="a > b" data-x="kept" />',
    );
    expect(writeLine(component.id, withAttr(attrs, "loading", undefined))).toBe(
      '<Preview component="button" size="sm" label="a > b" data-x="kept" />',
    );
  });

  it("doesn't read a line that isn't whole, or a component it doesn't know", () => {
    expect(readLine('<Preview component="badge" tone="dan')).toBeNull();
    expect(readLine('<Preview component="carousel" />')).toBeNull();
    expect(readLine("<Preview />")).toBeNull();
  });

  it("keeps a straight quote from ending the value early", () => {
    expect(propText('Say "hi"  now ')).toBe("Say “hi” now");
  });

  it("writes Twig with each value as its type", () => {
    expect(
      twigForLines(
        '<Preview component="button" label="Save" loading />\n<Preview component="pagination" current="4" total="12" />',
      ),
    ).toBe(
      "{{ include('charged_ui:button', { label: 'Save', loading: true }) }}\n" +
        "{{ include('charged_ui:pagination', { current: 4, total: 12 }) }}",
    );
    expect(includeSnippet("x:y", { label: "Don't" })).toBe(
      String.raw`{{ include('x:y', { label: 'Don\'t' }) }}`,
    );
    expect(includeSnippet("x:y", {})).toBe("{{ include('x:y') }}");
  });

  it("writes a component's Twig in the schema's order, with what the site passes by name", () => {
    expect(twigFor(componentOf("tabs")!, { selected: "1" })).toBe(
      "{{ include('charged_ui:tabs', { items: items, selected: 1 }) }}",
    );
    expect(
      twigFor(componentOf("callout")!, { body: "Soon.", title: "Closing", tone: "info" }),
    ).toBe(
      "{{ include('charged_ui:callout', { tone: 'info', title: 'Closing', body: 'Soon.' }) }}",
    );
  });

  it("has a sample line for every component", () => {
    for (const c of components) expect(readLine(sampleLine(c.id))?.component, c.id).toBe(c);
    expect(sampleLine("nothing")).toBe("");
  });
});
