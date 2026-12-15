// The top bar's clock, date and meters (mods/deskmate/system.js), from recorded tool output.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatClock,
  formatDate,
  size,
  parseBattery,
  parseMemory,
  parseCpu,
  parseStorage,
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

test("sizes keep one decimal only under 10 GB", () => {
  assert.equal(size(8_400_000_000), "8.4 GB");
  assert.equal(size(212_400_000_000), "212 GB");
});

test("the battery reads its level, charge and estimate", () => {
  const on =
    "Now drawing from 'Battery Power'\n -InternalBattery-0 (id=1)\t68%; discharging; 5:39 remaining present: true\n";
  assert.deepEqual(parseBattery(on), {
    percent: 68,
    charging: false,
    plugged: false,
    left: "5:39",
  });
  const charging =
    "Now drawing from 'AC Power'\n -InternalBattery-0 (id=1)\t87%; charging; 1:02 remaining present: true\n";
  assert.deepEqual(parseBattery(charging), {
    percent: 87,
    charging: true,
    plugged: true,
    left: "1:02",
  });
  const full =
    "Now drawing from 'AC Power'\n -InternalBattery-0 (id=1)\t100%; charged; 0:00 remaining present: true\n";
  assert.deepEqual(parseBattery(full), {
    percent: 100,
    charging: false,
    plugged: true,
    left: null,
  });
  const guessing =
    "Now drawing from 'Battery Power'\n -InternalBattery-0 (id=1)\t54%; discharging; (no estimate) present: true\n";
  assert.equal(parseBattery(guessing).left, null);
});

test("a Mac without a battery shows none", () => {
  assert.equal(parseBattery("Now drawing from 'AC Power'\n"), null);
  assert.equal(parseBattery(""), null);
});

test("memory used counts app memory, wired memory and the compressor", () => {
  const vm = [
    "Mach Virtual Memory Statistics: (page size of 16384 bytes)",
    "Pages free:                                    46213.",
    "Pages wired down:                             127874.",
    "Pages purgeable:                               30233.",
    "Anonymous pages:                              344969.",
    "Pages occupied by compressor:                  69941.",
  ].join("\n");
  const m = parseMemory(vm, 17_179_869_184);
  assert.equal(m.used, (344969 - 30233 + 127874 + 69941) * 16384);
  assert.equal(m.percent, 49);
  assert.equal(parseMemory("nonsense", 17_179_869_184), null);
});

test("the processors' load comes from iostat's last sample", () => {
  const iostat =
    "      cpu    load average\n us sy id   1m   5m   15m\n 14  7 78  2.12 4.38 5.33\n  4  4 93  2.12 4.38 5.33\n";
  assert.deepEqual(parseCpu(iostat), { percent: 7 });
  assert.equal(parseCpu(""), null);
});

test("storage counts what's free for every volume on the disk", () => {
  const df =
    "Filesystem 1024-blocks Used Available Capacity iused ifree %iused Mounted on\n/dev/disk3s5 482746452 274339168 182826912 61% 3233962 1828269120 0% /System/Volumes/Data\n";
  const s = parseStorage(df);
  assert.equal(s.total, 482746452 * 1024);
  assert.equal(s.used, (482746452 - 182826912) * 1024);
  assert.equal(s.percent, 62);
  assert.equal(parseStorage(""), null);
});
