// The top bar's clock, date and meters, worked out from text only: the output of macOS's own
// tools (pmset, vm_stat, iostat, sysctl, ioreg, netstat, route, df) and a Date. Nothing here runs a program or touches the
// screen, so tests can run it directly (tests/system.test.mjs). topbar.js runs the tools, and
// only for the meters the person switched on.

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (number) => String(number).padStart(2, "0");

/**
 * "1:34 PM" (hours "12") or "13:34" (hours "24"). Herdr's runtime ignores toLocaleTimeString's
 * options, so it's spelled out here.
 */
export function formatClock(date, hours = "12") {
  if (hours === "24") return `${two(date.getHours())}:${two(date.getMinutes())}`;
  const hour = date.getHours() % 12 || 12;
  return `${hour}:${two(date.getMinutes())} ${date.getHours() < 12 ? "AM" : "PM"}`;
}

/** "Sat 12 Dec" (style "weekday"), "12 Dec" ("short") or "2026-12-12" ("iso"). */
export function formatDate(date, style = "weekday") {
  if (style === "iso")
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  const short = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return style === "short" ? short : `${DAYS[date.getDay()]} ${short}`;
}

/** Whole percent of `part` in `whole`, from 0 to 100. */
const percent = (part, whole) => Math.max(0, Math.min(100, Math.round((part / whole) * 100)));

/** "9.8 GB", "212 GB": one decimal under 10. */
export function size(bytes) {
  const gigabytes = bytes / 1e9;
  return `${gigabytes < 10 ? gigabytes.toFixed(1) : Math.round(gigabytes)} GB`;
}

/**
 * `pmset -g batt`: { percent, charging, plugged, left } or null when there's no battery (a
 * desktop Mac). `left` is pmset's "5:39" estimate, or null while it's still working it out.
 */
export function parseBattery(text) {
  const match = /(\d+)%;\s*([^;]+);\s*(?:(\d+:\d+) remaining|\(no estimate\))?/.exec(text ?? "");
  if (!match) return null;
  const state = match[2].trim();
  return {
    percent: Number(match[1]),
    charging: state === "charging",
    plugged: /'AC Power'/.test(text) || state === "charged" || state === "finishing charge",
    left: match[3] && match[3] !== "0:00" ? match[3] : null,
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
  return {
    percent: percent(used, total),
    used,
    total,
    apps: (anonymous - purgeable) * page,
    wired: wired * page,
    compressed: compressed * page,
  };
}

/**
 * `iostat -n 0 -c 2 -w 1`: the processors' busy share over the second sample, as a percent. The
 * first sample counts from boot, so the last row is the one that's current. iostat reads the
 * kernel's counters and nothing else, where top walks every process to report the same number.
 */
export function parseCpu(text) {
  const rows = (text ?? "").split("\n").filter((line) => /^\s*\d+\s+\d+\s+\d+\s/.test(line));
  const idle = Number(rows.at(-1)?.trim().split(/\s+/)[2]);
  return Number.isNaN(idle) ? null : { percent: Math.max(0, Math.min(100, 100 - idle)) };
}

/**
 * `sysctl hw.ncpu hw.perflevel0.name hw.perflevel0.logicalcpu hw.perflevel1.name
 * hw.perflevel1.logicalcpu`: "4 Super and 6 Efficiency cores" on Apple silicon, "8 cores" on a Mac
 * that has one kind, or null.
 */
export function parseCores(text) {
  const values = Object.fromEntries(
    (text ?? "").split("\n").map((line) => line.split(": ").map((part) => part.trim())),
  );
  const value = (key) => values[key];
  const levels = [0, 1]
    .map((level) => ({
      name: value(`hw.perflevel${level}.name`),
      count: Number(value(`hw.perflevel${level}.logicalcpu`)),
    }))
    .filter((kind) => kind.name && kind.count);
  if (levels.length > 1)
    return `${levels.map((kind) => `${kind.count} ${kind.name}`).join(" and ")} cores`;
  const all = Number(value("hw.ncpu"));
  return all ? `${all} cores` : null;
}

const PRESSURE = { 1: "normal", 2: "high", 4: "critical" };

/**
 * `sysctl kern.memorystatus_vm_pressure_level vm.swapusage`: { pressure, swap }. Pressure is how
 * hard macOS is working to find memory ("normal", "high", "critical"), the same as Activity
 * Monitor's graph; swap is how many bytes it has written out to disk.
 */
export function parseMemoryPressure(text) {
  const level = /kern\.memorystatus_vm_pressure_level: (\d+)/.exec(text ?? "")?.[1];
  const swap = /used = ([\d.]+)([KMG])/.exec(text ?? "");
  const unit = { K: 1e3, M: 2 ** 20, G: 2 ** 30 };
  return {
    pressure: PRESSURE[level] ?? null,
    swap: swap ? Math.round(Number(swap[1]) * unit[swap[2]]) : null,
  };
}

/**
 * `ioreg -r -d 1 -w 0 -c IOAccelerator`: { percent, used } for the busiest graphics processor,
 * or null when none reports its load. Used is the memory it has in use, in bytes.
 */
export function parseGpu(text) {
  const gpus = [...(text ?? "").matchAll(/"PerformanceStatistics" = \{([^}]*)\}/g)]
    .map(([, statistics]) => ({
      percent: Number(/"Device Utilization %"=(\d+)/.exec(statistics)?.[1]),
      used: Number(/"In use system memory"=(\d+)/.exec(statistics)?.[1]) || null,
    }))
    .filter((gpu) => !Number.isNaN(gpu.percent));
  if (!gpus.length) return null;
  const busiest = gpus.reduce((most, gpu) => (gpu.percent > most.percent ? gpu : most));
  return { percent: Math.max(0, Math.min(100, busiest.percent)), used: busiest.used };
}

/** `route -n get default`: the interface the Mac reaches the network through, or null if none. */
export function parseRoute(text) {
  return /^\s*interface: (\S+)/m.exec(text ?? "")?.[1] ?? null;
}

/**
 * `netstat -ibn -I <interface>`: { received, sent } in bytes since the Mac started, from the
 * interface's link row. Read from the right, since that row leaves its address out for some
 * interfaces.
 */
export function parseTraffic(text, networkInterface) {
  const row = (text ?? "")
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .find((columns) => columns[0] === networkInterface && /^<Link#/.test(columns[2] ?? ""));
  if (!row || row.length < 10) return null;
  const received = Number(row.at(-5));
  const sent = Number(row.at(-2));
  return Number.isNaN(received) || Number.isNaN(sent) ? null : { received, sent };
}

/**
 * The network meter's next state, from the last one, what the tools said (`networkInterface` from
 * parseRoute, `traffic` from parseTraffic) and when, in milliseconds. Online means there's a route
 * out; speeds come from what moved since the last read, and the totals add it up. Changing
 * networks, counters going back (the interface came back up) or counters that couldn't be read
 * skip a step instead of counting a jump, and the next good read starts afresh.
 */
export function stepNetwork(last, networkInterface, traffic, at) {
  const totals = { down: last?.totalDown ?? 0, up: last?.totalUp ?? 0 };
  const still = { down: 0, up: 0, totalDown: totals.down, totalUp: totals.up };
  if (!networkInterface) return { online: false, networkInterface: null, ...still };
  if (!traffic) return { online: true, networkInterface, ...still };
  const seconds = last?.at == null ? 0 : (at - last.at) / 1000;
  const same =
    last?.received !== undefined && last.networkInterface === networkInterface && seconds > 0;
  const down = same ? traffic.received - last.received : -1;
  const up = same ? traffic.sent - last.sent : -1;
  const counted = down >= 0 && up >= 0;
  return {
    online: true,
    networkInterface,
    received: traffic.received,
    sent: traffic.sent,
    at,
    down: counted ? down / seconds : 0,
    up: counted ? up / seconds : 0,
    totalDown: totals.down + (counted ? down : 0),
    totalUp: totals.up + (counted ? up : 0),
  };
}

/** "820 B", "340 KB", "1.2 MB", "3.4 GB": one decimal under 10, in thousands like size(). */
export function amount(bytes) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return `${unit > 0 && value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

/**
 * `df -k <volume>`: { percent, used, total }. On macOS the volumes of one disk share its space,
 * so used is the disk's size less what's free for all of them, as Finder counts it.
 */
export function parseStorage(text) {
  const row = (text ?? "").trim().split("\n").at(-1)?.split(/\s+/) ?? [];
  const [total, , free] = row.slice(1, 4).map((kilobytes) => Number(kilobytes) * 1024);
  if (!total || Number.isNaN(free)) return null;
  return { percent: percent(total - free, total), used: total - free, total };
}
