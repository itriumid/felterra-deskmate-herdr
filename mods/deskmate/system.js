// The top bar's clock, date and meters, worked out from text only: the output of macOS's own
// tools (pmset, vm_stat, iostat, df) and a Date. Nothing here runs a program or touches the
// screen, so tests can run it directly (tests/system.test.mjs). topbar.js runs the tools, and
// only for the meters the person switched on.

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n) => String(n).padStart(2, "0");

/**
 * "1:34 PM" (hours "12") or "13:34" (hours "24"). Herdr's runtime ignores toLocaleTimeString's
 * options, so it's spelled out here.
 */
export function formatClock(d, hours = "12") {
  if (hours === "24") return `${two(d.getHours())}:${two(d.getMinutes())}`;
  const h = d.getHours() % 12 || 12;
  return `${h}:${two(d.getMinutes())} ${d.getHours() < 12 ? "AM" : "PM"}`;
}

/** "Sat 12 Dec" (style "weekday"), "12 Dec" ("short") or "2026-12-12" ("iso"). */
export function formatDate(d, style = "weekday") {
  if (style === "iso") return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const short = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return style === "short" ? short : `${DAYS[d.getDay()]} ${short}`;
}

/** Whole percent of `part` in `whole`, from 0 to 100. */
const percent = (part, whole) => Math.max(0, Math.min(100, Math.round((part / whole) * 100)));

/** "9.8 GB", "212 GB": one decimal under 10. */
export function size(bytes) {
  const gb = bytes / 1e9;
  return `${gb < 10 ? gb.toFixed(1) : Math.round(gb)} GB`;
}

/**
 * `pmset -g batt`: { percent, charging, plugged, left } or null when there's no battery (a
 * desktop Mac). `left` is pmset's "5:39" estimate, or null while it's still working it out.
 */
export function parseBattery(text) {
  const m = /(\d+)%;\s*([^;]+);\s*(?:(\d+:\d+) remaining|\(no estimate\))?/.exec(text ?? "");
  if (!m) return null;
  const state = m[2].trim();
  return {
    percent: Number(m[1]),
    charging: state === "charging",
    plugged: /'AC Power'/.test(text) || state === "charged" || state === "finishing charge",
    left: m[3] && m[3] !== "0:00" ? m[3] : null,
  };
}

/**
 * `vm_stat` and the machine's memory in bytes (`sysctl -n hw.memsize`): { percent, used, total }.
 * Used is what Activity Monitor calls memory used: app memory (anonymous pages less purgeable
 * ones), wired memory, and what the compressor holds.
 */
export function parseMemory(text, total) {
  const page = Number(/page size of (\d+) bytes/.exec(text ?? "")?.[1]);
  const pages = (label) => Number(new RegExp(`${label}:\\s+(\\d+)`).exec(text)?.[1]);
  const parts = [
    pages("Anonymous pages"),
    pages("Pages purgeable"),
    pages("Pages wired down"),
    pages("Pages occupied by compressor"),
  ];
  if (!page || !total || parts.some(Number.isNaN)) return null;
  const [anonymous, purgeable, wired, compressed] = parts;
  const used = (anonymous - purgeable + wired + compressed) * page;
  return { percent: percent(used, total), used, total };
}

/**
 * `iostat -n 0 -c 2 -w 1`: the processors' busy share over the second sample, as a percent. The
 * first sample counts from boot, so the last row is the one that's current. iostat reads the
 * kernel's counters and nothing else, where top walks every process to report the same number.
 */
export function parseCpu(text) {
  const rows = (text ?? "").split("\n").filter((l) => /^\s*\d+\s+\d+\s+\d+\s/.test(l));
  const idle = Number(rows.at(-1)?.trim().split(/\s+/)[2]);
  return Number.isNaN(idle) ? null : { percent: Math.max(0, Math.min(100, 100 - idle)) };
}

/**
 * `df -k <volume>`: { percent, used, total }. On macOS the volumes of one disk share its space,
 * so used is the disk's size less what's free for all of them, as Finder counts it.
 */
export function parseStorage(text) {
  const row = (text ?? "").trim().split("\n").at(-1)?.split(/\s+/) ?? [];
  const [total, , free] = row.slice(1, 4).map((n) => Number(n) * 1024);
  if (!total || Number.isNaN(free)) return null;
  return { percent: percent(total - free, total), used: total - free, total };
}
