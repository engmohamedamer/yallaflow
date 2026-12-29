// Preloaded into every test process by `npm test` (node --import). Tests must never read or
// write the developer's real user-level YallaFlow configuration, above all the console's saved
// project list: a console started by a test would otherwise open those real projects. Each
// test process gets its own temporary config home.
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// PF-0241: tests create their temporary directories with mkdtemp(os.tmpdir()) and never remove
// them, so every run used to leave thousands of folders in the system temp directory. Each test
// process now gets one temporary root, exported as TMPDIR (TMP/TEMP on Windows) so os.tmpdir()
// and child processes create everything under it, and the root is removed when the process exits.
// The `node --test` runner loads this file too, and its test-file processes inherit its TMPDIR,
// so the runner's exit also removes what a crashed test file left behind.
const tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'yf-test-run-'));
process.env.TMPDIR = tmpRoot;
process.env.TMP = tmpRoot;
process.env.TEMP = tmpRoot;
process.on('exit', () => {
  try {
    rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 3 });
  } catch {
    // Best effort: a file still held open (Windows) must not fail the test run.
  }
});

const dir = mkdtempSync(path.join(os.tmpdir(), 'yf-test-config-'));
process.env.XDG_CONFIG_HOME = dir;
if (process.platform === 'win32') process.env.APPDATA = dir;
process.env.YALLAFLOW_TEST_USER_CONFIG = dir;

// PF-0062: test processes start the CLI more than a thousand times. Node's compile cache
// (Node >= 22.1; ignored on older versions) lets those child processes reuse compiled code.
if (!process.env.NODE_COMPILE_CACHE) process.env.NODE_COMPILE_CACHE = path.join(dir, 'compile-cache');
