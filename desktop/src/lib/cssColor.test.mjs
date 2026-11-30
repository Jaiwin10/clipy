// node --test src/lib/cssColor.test.mjs
// Node 22.18 or newer loads the TypeScript module directly; CI runs Node 24.
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { canPaintColor, isCssColor } from "./cssColor.ts";

const accepts = (list) => {
  for (const text of list) assert.equal(isCssColor(text), true, text);
};
const rejects = (list) => {
  for (const text of list) assert.equal(isCssColor(text), false, text);
};

describe("isCssColor", () => {
  it("reads hex, as before", () => {
    accepts(["#fff", "#FFFA", "#ff8800", "#ff880080", "  #0a0b0c\n"]);
    rejects(["#ff", "#12345", "#ff88000", "#ggg", "#", "ff8800"]);
  });

  it("reads the comma forms, as before", () => {
    accepts([
      "rgb(255, 0, 0)",
      "rgba(255,0,0,0.5)",
      "rgb(100%, 0%, 0%, 50%)",
      "hsl(120, 50%, 50%)",
      "hsla(120deg, 50%, 50%, .5)",
    ]);
  });

  it("reads the space-separated forms of CSS Color 4", () => {
    accepts([
      "rgb(255 0 0)",
      "rgb(255 0 0 / 50%)",
      "rgb(255 0 0/0.5)",
      "rgb(100% 50 none)",
      "hsl(120deg 50% 50%)",
      "hsl(0.25turn 50% 50% / 0.8)",
      "hsl(-1.5rad 50 50)",
      "hwb(194 0% 0%)",
      "lab(52.2345% 40.1645 59.9971)",
      "lch(52.2% 72.2 56.2deg / none)",
      "oklab(0.59 0.1 0.11)",
      "oklch(0.637 0.237 25.331)",
      "oklch(70% 0.1 none)",
      "color(display-p3 1 0.5 0)",
      "color(srgb-linear 0.2 30% 0.4 / 0.5)",
      "color(xyz-d65 0.4 0.2 0.1)",
      "RGB(255 0 0)",
      "Color(Display-P3 1 0 0)",
      "rgb( 1e2 0 0 )",
    ]);
  });

  it("rejects text that is not exactly one colour", () => {
    rejects([
      "rgb(1, 2)",
      "rgb(1 2)",
      "rgb(1 2 3 4)",
      "rgb(1, 2, 3, 4, 5)",
      // The comma forms cannot mix numbers and percentages, take `none`, or
      // drop hsl's percent signs; hwb, lab and the rest have no comma form.
      "rgb(10%, 20, 30)",
      "rgb(1, 2, none)",
      "rgba(1, 2, 3, none)",
      "hsl(120, 50, 50)",
      "hwb(1, 2%, 3%)",
      "lab(1, 2, 3)",
      // Slashes, units and numbers in the wrong place.
      "rgb(1 2 3 / 4 / 5)",
      "rgb(1 2 3 /)",
      "rgb(1, 2, 3 / 4)",
      "rgb(1deg 2 3)",
      "lab(1deg 2 3)",
      "hsl(120 50deg 50%)",
      "rgb(1. 2 3)",
      "rgb(1 2 3px)",
      "color(rec2100 1 0 0)",
      "color(1 0 0)",
      "color(srgb 1 0)",
      // Outside the accepted forms on purpose (see cssColor.ts).
      "red",
      "rgb(calc(1) 2 3)",
      "rgb(from red r g b)",
      "rgb(var(--x))",
      "color-mix(in srgb, red, blue)",
      // Not one value, or not CSS at all.
      "rgb (1 2 3)",
      "rgb(1 2 3) and more",
      "rgb(1 2 3);",
      "constructor(1 2 3)",
      "toString(1)",
      "",
    ]);
  });
});

describe("canPaintColor", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "CSS");
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, "CSS", original);
    else delete globalThis.CSS;
  });

  it("asks the engine, which draws the swatch", () => {
    const asked = [];
    globalThis.CSS = {
      supports: (property, value) => {
        asked.push([property, value]);
        return value.startsWith("rgb");
      },
    };
    assert.equal(canPaintColor(" rgb(1 2 3) "), true);
    assert.equal(canPaintColor("oklch(0.7 0.1 200)"), false);
    assert.deepEqual(asked, [
      ["color", "rgb(1 2 3)"],
      ["color", "oklch(0.7 0.1 200)"],
    ]);
  });

  it("says yes where there is no engine to ask", () => {
    delete globalThis.CSS;
    assert.equal(canPaintColor("oklch(0.7 0.1 200)"), true);
  });
});
