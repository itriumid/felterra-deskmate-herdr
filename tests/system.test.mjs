// The top bar's clock, date and meters (mods/deskmate/system.js), from recorded tool output.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatClock,
  formatDate,
  dayName,
  parseReduceMotion,
  size,
  parseBattery,
  describeBattery,
  batteryLow,
  HOLD_FROM,
  parseMemory,
  parseCpu,
  parseStorage,
  parseCores,
  parseMemoryPressure,
  parseGpu,
  parseRoute,
  parseTraffic,
  stepNetwork,
  amount,
} from "../mods/deskmate/system.js";

const AFTERNOON = new Date(2026, 11, 12, 13, 4);
const MORNING = new Date(2026, 0, 5, 0, 30);

test("the clock reads 12 or 24 hours", () => {
  assert.equal(formatClock(AFTERNOON), "1:04 PM");
  assert.equal(formatClock(MORNING), "12:30 AM");
  assert.equal(formatClock(AFTERNOON, "24"), "13:04");
  assert.equal(formatClock(MORNING, "24"), "00:30");
});

test("the date reads with the weekday, short, or year first", () => {
  assert.equal(formatDate(AFTERNOON), "Sat 12 Dec");
  assert.equal(formatDate(AFTERNOON, "short"), "12 Dec");
  assert.equal(formatDate(MORNING, "iso"), "2026-01-05");
});

test("a note's day is today, yesterday or a date", () => {
  assert.equal(dayName(new Date(2026, 11, 12, 0, 1), AFTERNOON), "Today");
  assert.equal(dayName(new Date(2026, 11, 11, 23, 59), AFTERNOON), "Yesterday");
  assert.equal(dayName(new Date(2026, 11, 10, 13, 4), AFTERNOON), "Thu 10 Dec");
  assert.equal(dayName(new Date(2026, 11, 31, 22, 0), new Date(2027, 0, 1, 1, 0)), "Yesterday");
  assert.equal(dayName(MORNING, AFTERNOON, "iso"), "2026-01-05");
});

test("reduced motion is on only when macOS says so", () => {
  assert.equal(parseReduceMotion({ code: 0, stdout: "1\n", stderr: "" }), true);
  assert.equal(parseReduceMotion({ code: 0, stdout: "0\n", stderr: "" }), false);
  const missing =
    "Error: Could not find key 'ReduceMotionEnabled' in domain 'com.apple.Accessibility'.";
  assert.equal(parseReduceMotion({ code: 1, stdout: "", stderr: missing }), false);
});

test("a read that settles nothing about reduced motion says so", () => {
  assert.equal(parseReduceMotion({ code: 1, stdout: "", stderr: "Killed: 9" }), null);
  assert.equal(parseReduceMotion({ code: 0, stdout: "", stderr: "" }), null);
});

test("sizes keep one decimal only under 10 GB", () => {
  assert.equal(size(8_400_000_000), "8.4 GB");
  assert.equal(size(212_400_000_000), "212 GB");
});

/** What `pmset -g batt` prints for one battery. */
const battery = (source, state) =>
  `Now drawing from '${source}'\n -InternalBattery-0 (id=1)\t${state} present: true\n`;

test("the battery reads its level, state and estimate", () => {
  const read = (source, state) => parseBattery(battery(source, state));
  assert.deepEqual(read("Battery Power", "68%; discharging; 5:39 remaining"), {
    percent: 68,
    state: "discharging",
    left: "5:39",
  });
  assert.deepEqual(read("AC Power", "87%; charging; 1:02 remaining"), {
    percent: 87,
    state: "charging",
    left: "1:02",
  });
  assert.deepEqual(read("AC Power", "99%; finishing charge; 0:16 remaining"), {
    percent: 99,
    state: "finishing",
    left: "0:16",
  });
  assert.deepEqual(read("AC Power", "100%; charged; 0:00 remaining"), {
    percent: 100,
    state: "charged",
    left: null,
  });
  assert.equal(read("Battery Power", "54%; discharging; (no estimate)").left, null);
});

test("plugged in without charging is a hold near macOS's limits, else a charge that stopped", () => {
  const state = (percent) =>
    parseBattery(battery("AC Power", `${percent}%; AC attached; not charging`)).state;
  assert.equal(state(100), "held");
  assert.equal(state(80), "held");
  assert.equal(state(HOLD_FROM), "held");
  assert.equal(state(HOLD_FROM - 1), "stopped");
  assert.equal(state(9), "stopped");
  // On the charger's power and still going down: it isn't charging, whatever pmset calls it.
  assert.equal(
    parseBattery(battery("AC Power", "43%; discharging; (no estimate)")).state,
    "stopped",
  );
});

test("each battery state has its own words", () => {
  const words = (state, left = null) => describeBattery({ percent: 80, state, left });
  assert.deepEqual(words("discharging", "5:39"), {
    label: "Battery",
    tip: "On battery, 5:39 left",
  });
  assert.deepEqual(words("charging", "1:02"), {
    label: "Charging",
    tip: "Charging, full in 1:02",
  });
  assert.equal(words("charging").tip, "Charging");
  assert.equal(words("finishing", "0:16").label, "Charging");
  assert.equal(words("finishing", "0:16").tip, "Nearly charged, 0:16 to go");
  assert.equal(words("charged").label, "Charged");
  assert.equal(words("held").label, "On hold");
  assert.equal(words("stopped").label, "Not charging");
  const labels = ["discharging", "charging", "charged", "held", "stopped"].map(
    (state) => words(state).label,
  );
  assert.equal(new Set(labels).size, labels.length);
});

test("the battery warns at 20% or less unless it's filling up", () => {
  const low = (percent, state) => batteryLow({ percent, state });
  assert.equal(low(20, "discharging"), true);
  assert.equal(low(21, "discharging"), false);
  assert.equal(low(12, "stopped"), true);
  assert.equal(low(12, "charging"), false);
  assert.equal(low(12, "finishing"), false);
});

test("a Mac without a battery shows none", () => {
  assert.equal(parseBattery("Now drawing from 'AC Power'\n"), null);
  assert.equal(parseBattery(""), null);
});

test("memory used counts app memory, wired memory and the compressor", () => {
  const vmStat = [
    "Mach Virtual Memory Statistics: (page size of 16384 bytes)",
    "Pages free:                                    46213.",
    "Pages wired down:                             127874.",
    "Pages purgeable:                               30233.",
    "Anonymous pages:                              344969.",
    "Pages occupied by compressor:                  69941.",
  ].join("\n");
  const memory = parseMemory(vmStat, 17_179_869_184);
  assert.equal(memory.used, (344969 - 30233 + 127874 + 69941) * 16384);
  assert.equal(memory.percent, 49);
  assert.equal(parseMemory("nonsense", 17_179_869_184), null);
});

test("the processors' load comes from iostat's last sample", () => {
  const iostat =
    "      cpu    load average\n us sy id   1m   5m   15m\n 14  7 78  2.12 4.38 5.33\n  4  4 93  2.12 4.38 5.33\n";
  assert.deepEqual(parseCpu(iostat), { percent: 7 });
  assert.equal(parseCpu(""), null);
});

test("storage counts what's free for every volume on the disk", () => {
  const report =
    "Filesystem 1024-blocks Used Available Capacity iused ifree %iused Mounted on\n/dev/disk3s5 482746452 274339168 182826912 61% 3233962 1828269120 0% /System/Volumes/Data\n";
  const storage = parseStorage(report);
  assert.equal(storage.total, 482746452 * 1024);
  assert.equal(storage.used, (482746452 - 182826912) * 1024);
  assert.equal(storage.percent, 62);
  assert.equal(parseStorage(""), null);
});

test("the cores read by kind on Apple silicon, as a count elsewhere", () => {
  const silicon = [
    "hw.ncpu: 10",
    "hw.perflevel0.name: Super",
    "hw.perflevel0.logicalcpu: 4",
    "hw.perflevel1.name: Efficiency",
    "hw.perflevel1.logicalcpu: 6",
  ].join("\n");
  assert.equal(parseCores(silicon), "4 Super and 6 Efficiency cores");
  assert.equal(parseCores("hw.ncpu: 8\n"), "8 cores");
  assert.equal(parseCores(""), null);
});

test("memory pressure and swap come from sysctl", () => {
  const calm =
    "kern.memorystatus_vm_pressure_level: 1\nvm.swapusage: total = 0.00M  used = 0.00M  free = 0.00M  (encrypted)\n";
  assert.deepEqual(parseMemoryPressure(calm), { pressure: "normal", swap: 0 });
  const tight =
    "kern.memorystatus_vm_pressure_level: 4\nvm.swapusage: total = 2048.00M  used = 1536.00M  free = 512.00M  (encrypted)\n";
  assert.deepEqual(parseMemoryPressure(tight), { pressure: "critical", swap: 1536 * 2 ** 20 });
  assert.deepEqual(parseMemoryPressure(""), { pressure: null, swap: null });
});

test("memory breaks down into apps, wired and compressed", () => {
  const vmStat = [
    "Mach Virtual Memory Statistics: (page size of 16384 bytes)",
    "Pages wired down:                             100.",
    "Pages purgeable:                               10.",
    "Anonymous pages:                              300.",
    "Pages occupied by compressor:                  50.",
  ].join("\n");
  const memory = parseMemory(vmStat, 17_179_869_184);
  assert.equal(memory.apps, 290 * 16384);
  assert.equal(memory.wired, 100 * 16384);
  assert.equal(memory.compressed, 50 * 16384);
});

test("the graphics load is the busiest processor's", () => {
  const ioreg =
    '+-o AGXAcceleratorG14X  <class AGXAcceleratorG14X>\n    "PerformanceStatistics" = {"In use system memory (driver)"=0,"Tiler Utilization %"=16,"Renderer Utilization %"=22,"Device Utilization %"=22,"In use system memory"=534364160}\n' +
    '+-o IntelAccelerator\n    "PerformanceStatistics" = {"Device Utilization %"=7}\n';
  assert.deepEqual(parseGpu(ioreg), { percent: 22, used: 534364160 });
  assert.equal(parseGpu("+-o IOAccelerator\n"), null);
});

test("the network reads its route and the interface's link row", () => {
  const route =
    "   route to: default\ndestination: default\n    gateway: 10.0.0.1\n  interface: en0\n";
  assert.equal(parseRoute(route), "en0");
  assert.equal(parseRoute("route: writing to routing socket: not in table\n"), null);
  const netstat = [
    "Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll",
    "en0        1500  <Link#15>   00:0e:c6:30:f5:e2     6515     0    1233938     1851     0     439877     0",
    "en0        1500  10.17.5/24    10.17.5.117         6515     -    1233938     1851     -     439877     -",
    "utun4      1380  <Link#22>                          900     0      50000      800     0      40000     0",
  ].join("\n");
  assert.deepEqual(parseTraffic(netstat, "en0"), { received: 1233938, sent: 439877 });
  assert.deepEqual(parseTraffic(netstat, "utun4"), { received: 50000, sent: 40000 });
  assert.equal(parseTraffic(netstat, "en9"), null);
});

test("network speeds and totals come from what moved between reads", () => {
  let state = stepNetwork(undefined, "en0", { received: 1000, sent: 500 }, 0);
  assert.equal(state.online, true);
  assert.equal(state.down, 0); // nothing to compare with yet
  state = stepNetwork(state, "en0", { received: 5000, sent: 1500 }, 2000);
  assert.equal(state.down, 2000);
  assert.equal(state.up, 500);
  assert.equal(state.totalDown, 4000);
  // A new network skips one step, and keeps the totals.
  state = stepNetwork(state, "en5", { received: 90, sent: 10 }, 3000);
  assert.equal(state.down, 0);
  assert.equal(state.totalDown, 4000);
  // Offline keeps the totals too.
  state = stepNetwork(state, null, null, 4000);
  assert.equal(state.online, false);
  assert.equal(state.totalUp, 1000);
  // Counters going back (the interface reset) count nothing.
  state = stepNetwork(state, "en5", { received: 100, sent: 20 }, 5000);
  state = stepNetwork(state, "en5", { received: 50, sent: 30 }, 6000);
  assert.equal(state.down, 0);
  assert.equal(state.totalDown, 4000);
});

test("a route with no counters to read is still online", () => {
  let state = stepNetwork(undefined, "en0", { received: 1000, sent: 500 }, 0);
  state = stepNetwork(state, "en0", { received: 3000, sent: 900 }, 1000);
  state = stepNetwork(state, "en0", null, 2000);
  assert.equal(state.online, true);
  assert.equal(state.networkInterface, "en0");
  assert.equal(state.down, 0);
  assert.equal(state.totalDown, 2000);
  // The next good read starts afresh rather than counting across the gap.
  state = stepNetwork(state, "en0", { received: 9000, sent: 1000 }, 3000);
  assert.equal(state.down, 0);
  assert.equal(state.totalDown, 2000);
  state = stepNetwork(state, "en0", { received: 10000, sent: 1100 }, 4000);
  assert.equal(state.down, 1000);
});

test("amounts keep one decimal only under 10", () => {
  assert.equal(amount(820), "820 B");
  assert.equal(amount(340_000), "340 KB");
  assert.equal(amount(1_234_567), "1.2 MB");
  assert.equal(amount(3_400_000_000), "3.4 GB");
});
