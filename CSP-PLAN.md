# CSP: dropping unsafe-inline (in progress)
Measured on app.html today:
- 42 inline <script> blocks, 296,431 chars total
- 180 inline on* handler attributes (onclick= etc.)
- 229 style="..." attributes, 3 javascript: URLs

Plan:
1. Extract each inline block to /js/app-<n>.js in document order, replace with <script src="/js/app-<n>.js"> (defer not allowed: order matters; keep them as-is).
2. Inline handlers: convert to delegated listeners. 180 is the real work; do it per feature (menu, model picker, project panel, cards) and test after each batch.
3. javascript: URLs -> real links + delegated handler.
4. Then set CSP script-src 'self' (drop unsafe-inline), keep style-src unsafe-inline until style attributes are gone.
5. Verify: page loads, real message gets a real reply, project panel opens, console clean.

## Progress
- Done: all 42 inline <script> blocks extracted to /js/app-01.js .. app-42.js, referenced by <script src> in document order, deployed. Verified: 0 inline script blocks left, every file parses, production serves 44 external scripts, app loads with 0 console errors, and a real message got a real reply ("تمام بس.") while signed in.
- Remaining: the 180 inline on* handler attributes (and 3 javascript: URLs). CSP does not accept hashes for handler attributes in a way that works across browsers, so each has to become a delegated listener with a named action before unsafe-inline can be removed.
