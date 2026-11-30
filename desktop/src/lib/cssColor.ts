/**
 * Whether a piece of text is one CSS colour, by the grammar of CSS Color 4:
 * hex, or `rgb()`, `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`
 * and `color()` (with `rgba()` and `hsla()`, which are the same functions).
 *
 * It reads the forms people copy out of design tools, devtools and
 * stylesheets, `hsl(120deg 50% 50%)` and Tailwind's `oklch(0.637 0.237 25.331)`
 * among them. Named colours stay out ("red" is a word first). So, to keep
 * this small, do the forms that work a colour out of other values: `var()`,
 * `calc()`, relative colours (`rgb(from …)`) and `color-mix()`. It also wants
 * whitespace between channels, which CSS does not insist on (`rgb(10%20%30%)`).
 *
 * Plain TypeScript with no imports, so `node --test` can load it as it is.
 */

type Kind = "number" | "percentage" | "angle" | "none";
type Channel = ReadonlySet<Kind>;

const NUMBER = String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?`;
const TOKEN = new RegExp(`^(?:(${NUMBER})(%|deg|grad|rad|turn)?|none)$`, "i");

function kindOf(token: string): Kind | null {
  const m = TOKEN.exec(token);
  if (!m) return null;
  if (m[1] === undefined) return "none";
  if (!m[2]) return "number";
  return m[2] === "%" ? "percentage" : "angle";
}

const AMOUNT: Channel = new Set(["number", "percentage"]);
const HUE: Channel = new Set(["number", "angle"]);
const ALPHA: Channel = AMOUNT;

/** The channels of each function's space-separated form, which also takes `none` anywhere. */
const CHANNELS: ReadonlyMap<string, readonly Channel[]> = new Map([
  ["rgb", [AMOUNT, AMOUNT, AMOUNT]],
  ["rgba", [AMOUNT, AMOUNT, AMOUNT]],
  ["hsl", [HUE, AMOUNT, AMOUNT]],
  ["hsla", [HUE, AMOUNT, AMOUNT]],
  ["hwb", [HUE, AMOUNT, AMOUNT]],
  ["lab", [AMOUNT, AMOUNT, AMOUNT]],
  ["oklab", [AMOUNT, AMOUNT, AMOUNT]],
  ["lch", [AMOUNT, AMOUNT, HUE]],
  ["oklch", [AMOUNT, AMOUNT, HUE]],
]);

/** The colour spaces `color()` names. */
const SPACES: ReadonlySet<string> = new Set([
  "srgb",
  "srgb-linear",
  "display-p3",
  "display-p3-linear",
  "a98-rgb",
  "prophoto-rgb",
  "rec2020",
  "xyz",
  "xyz-d50",
  "xyz-d65",
]);

/** Whitespace that is not CSS whitespace (space, tab, LF, CR, FF), such as a no-break space. */
const OTHER_SPACE = /[^\S \t\n\r\f]/;
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
/** One function call with nothing nested in it and nothing after it. */
const CALL = /^([a-z][a-z0-9-]*)\(([^()]*)\)$/i;

const fits = (channel: Channel, token: string, none: boolean) => {
  const kind = kindOf(token);
  return kind !== null && (channel.has(kind) || (none && kind === "none"));
};

/** `a b c` or `a b c / alpha`, each channel of its kind or `none`. */
function spaceForm(channels: readonly Channel[], body: string): boolean {
  const [values, alpha, ...more] = body.split("/");
  if (more.length > 0) return false;
  if (alpha !== undefined && !fits(ALPHA, alpha.trim(), true)) return false;
  const tokens = values.trim().split(/\s+/);
  return tokens.length === channels.length && tokens.every((token, i) => fits(channels[i], token, true));
}

/**
 * `rgb(r, g, b[, a])` and `hsl(h, s, l[, a])`, the comma form only these two
 * have: no `none`, rgb's channels all numbers or all percentages, and hsl's
 * saturation and lightness percentages.
 */
function commaForm(name: string, body: string): boolean {
  const tokens = body.split(",").map((token) => token.trim());
  if (tokens.length !== 3 && tokens.length !== 4) return false;
  if (tokens.length === 4 && !fits(ALPHA, tokens[3], false)) return false;
  const [a, b, c] = tokens.slice(0, 3).map(kindOf);
  if (name === "rgb" || name === "rgba") return (a === "number" || a === "percentage") && b === a && c === a;
  if (name === "hsl" || name === "hsla") return (a === "number" || a === "angle") && b === "percentage" && c === "percentage";
  return false;
}

export function isCssColor(text: string): boolean {
  const value = text.trim();
  if (HEX.test(value)) return true;
  const call = CALL.exec(value);
  if (!call) return false;
  const name = call[1].toLowerCase();
  const body = call[2];
  if (OTHER_SPACE.test(body)) return false;
  if (name === "color") {
    const space = /^\s*([a-z0-9-]+)\s+(.*)$/is.exec(body);
    return !!space && SPACES.has(space[1].toLowerCase()) && spaceForm([AMOUNT, AMOUNT, AMOUNT], space[2]);
  }
  const channels = CHANNELS.get(name);
  if (!channels) return false;
  return body.includes(",") ? commaForm(name, body) : spaceForm(channels, body);
}

/**
 * Whether this window can paint the colour. The swatch is the colour as a CSS
 * background, which an engine that does not know the syntax drops without a
 * word, leaving an empty square; an older WebKit may not know every form
 * above. Where there is no engine to ask (Node, tests), yes.
 */
export function canPaintColor(text: string): boolean {
  return typeof CSS === "undefined" || CSS.supports("color", text.trim());
}
