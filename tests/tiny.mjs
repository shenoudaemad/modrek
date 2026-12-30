// A four-function test harness: enough to name a test, assert, and exit non-zero on failure.
let passed = 0;
const failures = [];

export function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failures.push({ name, message: (e && e.message) || String(e) });
    console.log(`  FAIL ${name}`);
    console.log(`       ${(e && e.message) || e}`);
  }
}

export function eq(actual, expected, what = '') {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${what || 'value'}: expected ${b}, got ${a}`);
}

export function ok(cond, what = 'condition') {
  if (!cond) throw new Error(`${what} is false`);
}

export function near(actual, expected, tol = 0.01, what = 'value') {
  if (Math.abs(actual - expected) > tol) throw new Error(`${what}: expected ~${expected}, got ${actual}`);
}

export function run() {
  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) process.exit(1);
}
