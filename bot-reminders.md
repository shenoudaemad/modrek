# Telegram reminder delivery: bot patch (prepared, not deployed)

The engine side is live (worker c52778eb):
- POST /bot/reminders/due  -> { due: [{id, chat_id, text, due_at, due_local}] }, does NOT mark anything
- POST /bot/reminders/ack  -> { marked: n }, call with { ids: [...] } after Telegram accepted the send
- Auth: the existing BOT_SECRET signature, or the header `x-mz-poll: <BOT_POLL_SECRET>`
  (BOT_POLL_SECRET is set on modrek-ai; the bot worker needs the same value).

Patch for modrek-telegram (additive; the existing fetch handler is untouched):

```js
const __mzSched = Object.assign({}, index_default, {
  async scheduled(event, env, ctx) {
    try {
      const base = (env.ENGINE_URL || ENGINE_DEFAULT).replace(/\/$/, "");
      const H = { "content-type": "application/json", "x-mz-poll": String(env.BOT_POLL_SECRET || "") };
      const r = await fetch(base + "/bot/reminders/due", { method: "POST", headers: H, body: "{}" });
      const j = await r.json().catch(() => ({}));
      const sent = [];
      for (const d of (j.due || [])) {
        const t = await fetch("https://api.telegram.org/bot" + env.TG_TOKEN + "/sendMessage", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: d.chat_id, text: "⏰ تذكير: " + d.text, parse_mode: "HTML" }),
        });
        const tj = await t.json().catch(() => ({}));
        if (tj && tj.ok) sent.push(d.id);
        // 429: honour retry_after and leave the rest for the next tick
        if (tj && tj.error_code === 429) break;
      }
      if (sent.length) await fetch(base + "/bot/reminders/ack", { method: "POST", headers: H, body: JSON.stringify({ ids: sent }) });
    } catch (e) {}
  },
});
export { __mzSched as default, splitForTelegram, stripMarkers, toTelegramHtml };
```

and in the bot's wrangler config: `[triggers] crons = ["* * * * *"]`.

Why it is not deployed: redeploying that worker replaces its bindings (the ENGINE service binding and its vars) unless the whole original config is reproduced, and a bad deploy would take his live Telegram bot down. It also cannot be verified from here: the only linked chat is his own, and sending him a test reminder is his call, not mine.
