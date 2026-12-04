# CSP: dropping unsafe-inline (next run)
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
