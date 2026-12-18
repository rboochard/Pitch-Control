const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const cache = new Map();
function loadTypeScript(file) {
  const requested = path.resolve(__dirname, '..', file);
  const candidates = path.extname(requested) === '.ts'
    ? [requested, requested.slice(0, -3) + '.tsx']
    : path.extname(requested)
      ? [requested]
      : [`${requested}.ts`, `${requested}.tsx`];
  const absolute = candidates.find((candidate) => fs.existsSync(candidate));
  if (!absolute) throw new Error(`Could not find TypeScript module: ${file}`);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const module = { exports: {} };
  cache.set(absolute, module);
  const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    require: (name) => {
      if (name.startsWith('.')) {
        const next = path.resolve(path.dirname(absolute), `${name}.ts`);
        return loadTypeScript(path.relative(path.resolve(__dirname, '..'), next));
      }
      return require(name);
    },
  }, { filename: absolute });
  return module.exports;
}

const {
  BACKUP_REMINDER_INTERVAL_DAYS,
  BACKUP_REMINDER_SNOOZE_DAYS,
  emptyBackupReminderState,
  hasBackupData,
  isBackupReminderDue,
  markBackupCompletedState,
  parseBackupReminderState,
  snoozeBackupReminderState,
} = loadTypeScript('data/backupReminder.ts');

const DAY_MS = 24 * 60 * 60 * 1000;
const t0 = new Date('2026-01-01T12:00:00.000Z');
const at = (days) => new Date(t0.getTime() + days * DAY_MS);

assert.equal(BACKUP_REMINDER_INTERVAL_DAYS, 30, 'the reminder interval is 30 days');
assert.equal(BACKUP_REMINDER_SNOOZE_DAYS, 7, 'the snooze period is 7 days');

// 30-day due rule: a full backup clears the reminder for 30 days.
const fresh = emptyBackupReminderState();
assert.equal(isBackupReminderDue(fresh, t0), true, 'a device with no backup history is due');
const afterBackup = markBackupCompletedState(t0);
assert.equal(afterBackup.lastBackupAt, t0.toISOString());
assert.equal(afterBackup.snoozedUntil, null);
assert.equal(isBackupReminderDue(afterBackup, t0), false, 'not due right after a full backup');
assert.equal(isBackupReminderDue(afterBackup, at(29.999)), false, 'not due before 30 days');
assert.equal(isBackupReminderDue(afterBackup, at(30)), true, 'due at exactly 30 days');
assert.equal(isBackupReminderDue(afterBackup, at(45)), true, 'still due after 30 days');

// 7-day snooze: closing the reminder hides it for 7 days, even without a backup.
const snoozed = snoozeBackupReminderState(fresh, t0);
assert.equal(snoozed.snoozedUntil, at(7).toISOString());
assert.equal(isBackupReminderDue(snoozed, t0), false, 'snooze hides the reminder at once');
assert.equal(isBackupReminderDue(snoozed, at(6.999)), false, 'snooze hides it before 7 days');
assert.equal(isBackupReminderDue(snoozed, at(7)), true, 'the reminder returns at exactly 7 days');
assert.equal(isBackupReminderDue(snoozed, at(8)), true, 'the reminder stays after 7 days');

// Snooze keeps the last backup date, and a full backup clears an active snooze.
const snoozedAfterBackup = snoozeBackupReminderState(afterBackup, at(31));
assert.equal(snoozedAfterBackup.lastBackupAt, afterBackup.lastBackupAt, 'snooze keeps the last backup date');
assert.equal(isBackupReminderDue(snoozedAfterBackup, at(31)), false, 'snooze hides the reminder');
const backupDuringSnooze = markBackupCompletedState(at(31));
assert.equal(backupDuringSnooze.snoozedUntil, null, 'a full backup clears the snooze');
assert.equal(isBackupReminderDue(backupDuringSnooze, at(31)), false, 'a full backup hides the reminder');
assert.equal(isBackupReminderDue(backupDuringSnooze, at(61)), true, 'the 30-day count restarts at the new backup');

// Saved data is only due for a reminder when there is team data to lose.
const emptyData = {
  players: [], savedTeams: [], matches: [], practiceSessions: [], savedLineups: [],
  customFormations: [], clubs: [], teams: [], seasons: [], opponents: [],
};
assert.equal(hasBackupData(emptyData), false, 'empty data needs no reminder');
assert.equal(hasBackupData({ ...emptyData, players: [{ id: 'p1' }] }), true, 'player data needs a reminder');

// Bad saved values fall back to a clean state instead of breaking the reminder.
assert.deepEqual(parseBackupReminderState('{not json'), fresh);
assert.deepEqual(
  parseBackupReminderState(JSON.stringify({ lastBackupAt: 'not-a-date', snoozedUntil: 5 })),
  fresh,
);

// Only full backups clear the reminder. A redacted copy must not clear it.
const transferSource = fs.readFileSync(path.join(__dirname, '..', 'app', 'data-transfer.tsx'), 'utf8');
function arrowBlock(name) {
  const start = transferSource.indexOf(`const ${name} =`);
  assert.notEqual(start, -1, `could not find ${name} in data-transfer.tsx`);
  const rest = transferSource.slice(start);
  const next = rest.slice(1).search(/\n  const \w+ = /);
  return next === -1 ? rest : rest.slice(0, next + 1);
}
for (const full of ['exportBackup', 'saveBackupToFolder', 'backupAndLoadDemo']) {
  assert.ok(arrowBlock(full).includes('recordBackupCompleted('), `${full} clears the reminder after a full backup`);
}
assert.ok(!arrowBlock('exportRedactedBackup').includes('recordBackupCompleted('),
  'a redacted backup does not clear the reminder');

console.log('PASS: backup reminder due after 30 days, snooze for 7 days, and only full backups clear it.');
