import test from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_POMODORO_HISTORY,
  getLocalDateString,
  normalizePomodoroHistory,
  archiveDailyStatsToHistory,
  completePomodoroDaySession,
  resetPomodoroDayStats,
  resolveInstalledPomodoroState,
} from '../modules/storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const storageModuleUrl = pathToFileURL(path.resolve(__dirname, '../modules/storage.js')).href;

function runInTimezone(tz, scriptBody) {
  const code = `
    import {
      getLocalDateString,
      completePomodoroDaySession,
      resetPomodoroDayStats,
      resolveInstalledPomodoroState,
      Store,
    } from ${JSON.stringify(storageModuleUrl)};
    ${scriptBody}
  `;
  const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', code], {
    env: { ...process.env, TZ: tz },
    encoding: 'utf8',
  });
  return JSON.parse(stdout.trim());
}

test('pomodoroHistory - completion increments today count', () => {
  const today = '2026-09-25';
  const step1 = completePomodoroDaySession({ date: today, count: 0 }, [], today);
  assert.deepStrictEqual(step1.dailyStats, { date: today, count: 1 });
  assert.deepStrictEqual(step1.pomodoroHistory, []);

  const step2 = completePomodoroDaySession(step1.dailyStats, step1.pomodoroHistory, today);
  assert.deepStrictEqual(step2.dailyStats, { date: today, count: 2 });
  assert.deepStrictEqual(step2.pomodoroHistory, []);
});

test('pomodoroHistory - midnight reset archives yesterday and resets today', () => {
  const yesterdayStats = { date: '2026-09-25', count: 5 };
  const existingHistory = [{ date: '2026-09-24', count: 3 }];
  const result = resetPomodoroDayStats(yesterdayStats, existingHistory, '2026-09-26');

  assert.deepStrictEqual(result.dailyStats, { date: '2026-09-26', count: 0 });
  assert.deepStrictEqual(result.pomodoroHistory, [
    { date: '2026-09-25', count: 5 },
    { date: '2026-09-24', count: 3 },
  ]);
});

test('pomodoroHistory - never exceeds 30 entries and keeps latest 30 days', () => {
  assert.strictEqual(MAX_POMODORO_HISTORY, 30);

  let history = [];
  for (let day = 1; day <= 35; day++) {
    const mm = day <= 30 ? '09' : '10';
    const dd = String(day <= 30 ? day : day - 30).padStart(2, '0');
    const date = `2026-${mm}-${dd}`;
    history = archiveDailyStatsToHistory(history, { date, count: day });
  }

  assert.strictEqual(history.length, 30);
  assert.deepStrictEqual(history[0], { date: '2026-10-05', count: 35 });
  assert.deepStrictEqual(history[29], { date: '2026-09-06', count: 6 });
});

test('pomodoroHistory - repeated reset cannot duplicate a date', () => {
  const yesterdayStats = { date: '2026-09-25', count: 4 };
  const firstReset = resetPomodoroDayStats(yesterdayStats, [], '2026-09-26');
  const secondReset = resetPomodoroDayStats(firstReset.dailyStats, firstReset.pomodoroHistory, '2026-09-26');
  const duplicateInputReset = resetPomodoroDayStats(yesterdayStats, secondReset.pomodoroHistory, '2026-09-26');

  assert.deepStrictEqual(duplicateInputReset.pomodoroHistory, [
    { date: '2026-09-25', count: 4 },
  ]);

  // Higher count on same date updates in place without duplicating
  const updatedSameDay = archiveDailyStatsToHistory(duplicateInputReset.pomodoroHistory, {
    date: '2026-09-25',
    count: 7,
  });
  assert.deepStrictEqual(updatedSameDay, [{ date: '2026-09-25', count: 7 }]);
});

test('pomodoroHistory - extension reload/update preserves today count and active timer', () => {
  const today = '2026-09-25';
  const activeTimer = { mode: 'pomodoro', isRunning: true, timeLeft: 900, endTime: 1700000000000 };
  const todayStats = { date: today, count: 6 };
  const history = [{ date: '2026-09-24', count: 3 }];

  const resolved = resolveInstalledPomodoroState(activeTimer, todayStats, history, today);
  assert.deepStrictEqual(resolved.timerState, activeTimer);
  assert.deepStrictEqual(resolved.dailyStats, { date: today, count: 6 });
  assert.deepStrictEqual(resolved.pomodoroHistory, [{ date: '2026-09-24', count: 3 }]);
});

test('pomodoroHistory - stale dailyStats is archived rather than silently discarded', () => {
  const today = '2026-09-26';
  const staleStats = { date: '2026-09-24', count: 8 };

  // 1. Stale record encountered on session completion
  const onComplete = completePomodoroDaySession(staleStats, [], today);
  assert.deepStrictEqual(onComplete.dailyStats, { date: today, count: 1 });
  assert.deepStrictEqual(onComplete.pomodoroHistory, [{ date: '2026-09-24', count: 8 }]);

  // 2. Stale record encountered on extension update/install
  const onInstall = resolveInstalledPomodoroState(null, staleStats, [], today);
  assert.deepStrictEqual(onInstall.dailyStats, { date: today, count: 0 });
  assert.deepStrictEqual(onInstall.pomodoroHistory, [{ date: '2026-09-24', count: 8 }]);
});

test('pomodoroHistory - Asia/Kolkata (UTC+5:30) midnight rollover preserves prior day history', () => {
  const result = runInTimezone('Asia/Kolkata', `
    const beforeMidnight = getLocalDateString(new Date('2026-09-25T18:29:59.000Z')); // 23:59:59 IST
    const atMidnight = getLocalDateString(new Date('2026-09-25T18:30:00.000Z'));     // 00:00:00 IST (still 2026-09-25 UTC)
    const afterMidnight = getLocalDateString(new Date('2026-09-25T18:35:00.000Z'));  // 00:05:00 IST

    const s1 = completePomodoroDaySession({ date: beforeMidnight, count: 2 }, [], beforeMidnight);
    const rolled = resetPomodoroDayStats(s1.dailyStats, s1.pomodoroHistory, atMidnight);
    const s2 = completePomodoroDaySession(rolled.dailyStats, rolled.pomodoroHistory, afterMidnight);

    console.log(JSON.stringify({ beforeMidnight, atMidnight, afterMidnight, s1, rolled, s2 }));
  `);

  assert.strictEqual(result.beforeMidnight, '2026-09-25');
  assert.strictEqual(result.atMidnight, '2026-09-26');
  assert.strictEqual(result.afterMidnight, '2026-09-26');
  assert.deepStrictEqual(result.s1.dailyStats, { date: '2026-09-25', count: 3 });
  assert.deepStrictEqual(result.rolled.dailyStats, { date: '2026-09-26', count: 0 });
  assert.deepStrictEqual(result.rolled.pomodoroHistory, [{ date: '2026-09-25', count: 3 }]);
  assert.deepStrictEqual(result.s2.dailyStats, { date: '2026-09-26', count: 1 });
  assert.deepStrictEqual(result.s2.pomodoroHistory, [{ date: '2026-09-25', count: 3 }]);
});

test('pomodoroHistory - America/New_York negative UTC offset prevents premature UTC rollover', () => {
  const result = runInTimezone('America/New_York', `
    const lateEvening = getLocalDateString(new Date('2026-09-26T03:59:59.000Z')); // 23:59:59 EDT on 2026-09-25
    const atMidnight = getLocalDateString(new Date('2026-09-26T04:00:00.000Z'));  // 00:00:00 EDT on 2026-09-26

    // Session completing at 23:59 EDT must increment 2026-09-25 without rolling over early
    const sameEvening = completePomodoroDaySession({ date: '2026-09-25', count: 3 }, [{ date: '2026-09-24', count: 2 }], lateEvening);
    // Next session after local midnight must archive 2026-09-25 without overwriting 2026-09-24
    const nextDay = completePomodoroDaySession(sameEvening.dailyStats, sameEvening.pomodoroHistory, atMidnight);

    console.log(JSON.stringify({ lateEvening, atMidnight, sameEvening, nextDay }));
  `);

  assert.strictEqual(result.lateEvening, '2026-09-25');
  assert.strictEqual(result.atMidnight, '2026-09-26');
  assert.deepStrictEqual(result.sameEvening.dailyStats, { date: '2026-09-25', count: 4 });
  assert.deepStrictEqual(result.sameEvening.pomodoroHistory, [{ date: '2026-09-24', count: 2 }]);
  assert.deepStrictEqual(result.nextDay.dailyStats, { date: '2026-09-26', count: 1 });
  assert.deepStrictEqual(result.nextDay.pomodoroHistory, [
    { date: '2026-09-25', count: 4 },
    { date: '2026-09-24', count: 2 },
  ]);
});

test('pomodoroHistory - month and year boundaries format and archive accurately in local time', () => {
  const istBoundaries = runInTimezone('Asia/Kolkata', `
    const janEnd = getLocalDateString(new Date('2026-01-31T18:29:00.000Z'));   // 2026-01-31 23:59 IST
    const febStart = getLocalDateString(new Date('2026-01-31T18:30:00.000Z')); // 2026-02-01 00:00 IST
    const decEnd = getLocalDateString(new Date('2026-12-31T18:29:00.000Z'));   // 2026-12-31 23:59 IST
    const janNewYr = getLocalDateString(new Date('2026-12-31T18:30:00.000Z')); // 2027-01-01 00:00 IST
    const leapDay = getLocalDateString(new Date('2024-02-29T12:00:00.000Z'));
    const yearRoll = completePomodoroDaySession({ date: decEnd, count: 5 }, [{ date: '2026-12-30', count: 2 }], janNewYr);
    console.log(JSON.stringify({ janEnd, febStart, decEnd, janNewYr, leapDay, yearRoll }));
  `);

  assert.strictEqual(istBoundaries.janEnd, '2026-01-31');
  assert.strictEqual(istBoundaries.febStart, '2026-02-01');
  assert.strictEqual(istBoundaries.decEnd, '2026-12-31');
  assert.strictEqual(istBoundaries.janNewYr, '2027-01-01');
  assert.strictEqual(istBoundaries.leapDay, '2024-02-29');
  assert.deepStrictEqual(istBoundaries.yearRoll.dailyStats, { date: '2027-01-01', count: 1 });
  assert.deepStrictEqual(istBoundaries.yearRoll.pomodoroHistory, [
    { date: '2026-12-31', count: 5 },
    { date: '2026-12-30', count: 2 },
  ]);

  const nyYearEnd = runInTimezone('America/New_York', `
    const nyDecEnd = getLocalDateString(new Date('2027-01-01T04:59:59.000Z')); // 2026-12-31 23:59:59 EST
    const nyJanStart = getLocalDateString(new Date('2027-01-01T05:00:00.000Z')); // 2027-01-01 00:00:00 EST
    console.log(JSON.stringify({ nyDecEnd, nyJanStart }));
  `);
  assert.strictEqual(nyYearEnd.nyDecEnd, '2026-12-31');
  assert.strictEqual(nyYearEnd.nyJanStart, '2027-01-01');
});

test('pomodoroHistory - v1.2.4 upgrade without pomodoroHistory and browser restart preserves counts', () => {
  // v1.2.4 user upgrading with undefined pomodoroHistory and today's dailyStats
  const today = getLocalDateString();
  const activeTimer = { mode: 'pomodoro', isRunning: true, timeLeft: 420, endTime: Date.now() + 420000 };
  const sameDayUpgrade = resolveInstalledPomodoroState(activeTimer, { date: today, count: 4 }, undefined, today);
  assert.deepStrictEqual(sameDayUpgrade.dailyStats, { date: today, count: 4 });
  assert.deepStrictEqual(sameDayUpgrade.pomodoroHistory, []);
  assert.deepStrictEqual(sameDayUpgrade.timerState, activeTimer);

  // v1.2.4 user upgrading on a new day with undefined pomodoroHistory and yesterday's dailyStats
  const staleUpgrade = resolveInstalledPomodoroState(undefined, { date: '2026-08-16', count: 7 }, undefined, today);
  assert.deepStrictEqual(staleUpgrade.dailyStats, { date: today, count: 0 });
  assert.deepStrictEqual(staleUpgrade.pomodoroHistory, [{ date: '2026-08-16', count: 7 }]);
  assert.deepStrictEqual(staleUpgrade.timerState, { mode: 'pomodoro', isRunning: false, timeLeft: 1500, endTime: 0 });
});

test('pomodoroHistory - Store.getDailyStats uses local date and remains read-only across timezones', () => {
  const ist = runInTimezone('Asia/Kolkata', `
    let setCalled = false;
    globalThis.chrome = {
      storage: {
        local: {
          async get() { return { dailyStats: { date: '1999-01-01', count: 9 } }; },
          async set() { setCalled = true; },
        },
      },
    };
    const expected = getLocalDateString();
    const actual = await Store.getDailyStats();
    console.log(JSON.stringify({ expected, actual, setCalled }));
  `);
  assert.deepStrictEqual(ist.actual, { date: ist.expected, count: 0 });
  assert.strictEqual(ist.setCalled, false);
});
