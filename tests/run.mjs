// Test runner: no dependencies, no network. `node tests/run.mjs` prints one line per test and exits
// non-zero on the first failing file's total. Every test here runs the real module, not a copy.
import { test, run } from './tiny.mjs';
import './eval.test.mjs';
import './chat-format.test.mjs';
import './engine-facts.test.mjs';
import './eval-schema.test.mjs';
import './greeting.test.mjs';
import './docs.test.mjs';
import './doc-numbers.test.mjs';
import './safety.test.mjs';
run();
