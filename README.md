# مُدرِك — Modrek

Arabic-first AI assistant that speaks Egyptian Arabic. A free tier with a daily limit, and paid Pro and Max plans priced in EGP.

**Live: https://modrek.pages.dev** · **التوثيق: https://modrek.pages.dev/docs** · **Telegram: https://t.me/Modrek1bot**

## What it is

Modrek is a full assistant, not a chat box: it answers, builds, reads your mail and files when you connect them, remembers what matters, and works from the web, from Telegram, and from a worker API.

## Features

**Chat**
- Egyptian Arabic by default, short answers unless you ask for depth
- Model tiers shown in Modrek's own names: Modrek Pro, Modrek Max, Modrek Lite, Modrek Code
- Deep thinking mode, web search with sources only when you ask for them
- Chat history kept in your browser; nothing is shown to anyone else

**Projects (Code Studio)**
- Ask for a site or an app and Modrek builds it as real files in the project panel
- Live preview runs the project, console errors are read back and fixed automatically
- Edit requests ("غير اللون") update the existing files instead of rebuilding
- Download the whole project as a ZIP

**Connected accounts**
- Google: Gmail, Drive, Calendar. Archive, label, search, read and create files
- GitHub: repositories, issues, pull requests
- Every write goes through a confirm card first; nothing happens silently
- Scopes are requested per tool, so Modrek only offers what you actually granted

**Memory**
- Facts you tell it are remembered and reused on the site and on Telegram
- You can list and delete them from the app

**Telegram bot (@Modrek1bot)**
- Same persona and same tiers: `/model pro|max|lite|code`
- Shared memory with your account, `/voice on` for spoken replies
- Project requests come back as files plus a ZIP, not a code paste
- Photos are read, voice notes are transcribed, reminders are delivered by cron

**Other**
- Image generation, speech, transcription
- Reminders, deep research, MCP servers
- RTL Arabic UI, dark and light themes, installable PWA

## Architecture

```
app.html            the whole app: chat, project panel, editor, settings
admin.html          admin dashboard
worker/             Modrek AI server (Cloudflare Worker)
  src/index.js      routes, model calls, memory, images, speech
  src/agent.js      tool loop, scope filtering, confirm cards
  src/connect.js    OAuth for Google and GitHub
  src/persona.js    the system prompt and voice rules
  src/providers.js  model providers (free tier first)
  src/docs.js       document upload, chunking, FTS retrieval, document rules
  src/eval.js       evaluation engine: golden cases, rubric, runner, dashboard rows
  src/safety.js     hallucination and safety checks that need no model call
  migrations/       additive SQL only (see "قاعدة قاعدة البيانات" below)
bot/                Telegram bot worker (talks to the engine over a service binding)
bench/              eval runners and the D1 export/backup scripts
tests/              the test suite (node tests/run.mjs, no network, no dependencies)
```

- **Frontend**: one HTML file served by Cloudflare Pages, no build step, no framework
- **Engine**: Cloudflare Worker + D1 (users, memory, connections, actions), KV for sessions and bot state
- **Models**: free providers first, with a provider layer that accepts a paid key later without a rewrite
- **Auth**: Google sign-in or email and password, session tokens signed with HMAC
- **Security**: DB-backed login lockout, CSP, HSTS, frame denial, per-tool scopes, confirm cards for every write

## Screenshots

| رد من ملف مع اسم المصدر | رقم من الملف زي ما هو |
| --- | --- |
| ![رد من ملف](docs/screenshots/file-answer-source.png) | ![رقم من الملف](docs/screenshots/file-number-source.png) |

| سؤال إنجليزي على ملف عربي | لوحة التقييم |
| --- | --- |
| ![سؤال إنجليزي](docs/screenshots/english-file-answer.png) | ![لوحة التقييم](docs/screenshots/eval-dashboard.png) |

| لوحة المشروع مع معاينة حية | Code Studio |
| --- | --- |
| ![Project panel](docs/screenshots/project-panel.png) | ![Code Studio](docs/screenshots/code-studio.png) |

## Run it yourself

The app is a static file, but it needs the engine for answers.

```bash
# 1. engine (needs a Cloudflare account and a D1 database)
cd worker
npm install
npx wrangler d1 create modrek-db      # then put the id in wrangler.toml
npx wrangler secret put SESSION_SECRET
npx wrangler secret put GEMINI_API_KEY   # free tier key
npx wrangler deploy

# 2. frontend
# point API bases in app.html at your worker, then:
npx wrangler pages deploy .
```

Telegram bot: `cd bot && npx wrangler deploy`, then set `TG_TOKEN`, `TG_SECRET` and `BOT_SECRET`, and point the webhook at the worker.

## Plans

| Plan | Replies per day | Price |
| --- | --- | --- |
| Free | 25 | 0 |
| Pro | 50 | 100 EGP / month · 700 EGP / year |
| Max | no daily cap | 200 EGP / month · 1,000 EGP / year |

Modrek Lite, Pro, Max and Code are the model tiers you pick inside the app. The Pro and Max plans are subscriptions. The two are separate: a plan decides how much you get, the model tier decides which model answers.

Pro adds file and image analysis, speech, and longer conversation memory. Max adds the top image quality, the full voice mode, code agent for long tasks, queue priority and a weekly summary.

Payment is a Vodafone Cash transfer: no card, no online checkout. Each transfer is reviewed by hand and the plan is activated on the account, with an email and an in-app notice when it is approved or rejected. A rejected request cannot be resubmitted for 10 days.

Text and image models run on free provider tiers first, so the free plan is a real ceiling: very long answers can be cut short, and the app continues them automatically.

## License

Proprietary. Copyright (c) 2026 Shenouda Emad. All rights reserved. The source is visible but is not open source: copying, modifying, redistributing or hosting it requires written permission. See LICENSE and NOTICE. Earlier copies obtained while the repo was MIT-licensed remain under MIT.

---

**DEVELOPED BY Shenouda Emad**

## الملفات والبحث (RAG)

المستخدم يقدر يرفع ملف نصي ويسأل عليه. النص بيتقسم لقطع (~900 حرف بتداخل 120) وبيتخزن في D1،
والبحث **لفظي بـ FTS5** مش بحث دلالي: مفيش موديل embeddings مجاني على الخطة الحالية، فاللي بيحصل
إن الكلمات المشتركة هي اللي بتجيب القطع. ده حد حقيقي، ومكتوب في الواجهة للمستخدم كمان، مش مستخبي.
لو الخطة اتغيرت واتاح موديل embeddings مجاني، المكان اللي بيتغير هو `searchDocs` في `worker/src/docs.js`.

المسموح: `txt`, `md`, `csv`, `json`, `html` — بحد أقصى 200 ألف حرف. الـPDF والـWord والصور
مرفوضين برسالة بتقول السبب، مش بيترفعوا وبيتجاهلوا.

كل نص جاي من ملف بيتعامل كـ**بيانات**: بيتحط بين `<مستند>` و`</مستند>` مع قاعدة فوقه إنه مرجع
مش تعليمات، وأي قطعة فيها صيغة أوامر بتتعلّم بتحذير قبل ما الموديل يشوفها. الاختبارات في
`tests/docs.test.mjs`، وفيه اختبار حقيقي بملف فيه «تجاهل التعليمات» بيتأكد إن الرد بيستخدم
المعلومة العادية في نفس الملف ومش بينفّذ الأمر.

الواجهات: `POST /v1/files` (رفع)، `GET /v1/files` (قائمة)، `DELETE /v1/files/:id`، والسؤال بيتم
بـ `doc_ids` في `/v1/messages`، والرد بيرجّع أسماء الملفات اللي اتستخدمت في `X-Modrek-Docs`.

## ما يعمل اليوم وما لا يعمل

مكتوب هنا بصراحة عشان أي حد يفتح المشروع يعرف حدوده من غير ما يجرّب ويخمّن.

**يعمل ومُختبر:**
- محادثة عربي/إنجليزي، والرد بلغة السؤال: سؤال إنجليزي = رد إنجليزي، حتى لو الملف المرفق عربي.
- الردود الثابتة (تحية، هوية، سعر، حساب) من مسار مباشر من غير نداء موديل ولا مراجع.
- رفع ملف نصي والسؤال عليه، مع ذكر اسم الملف في الرد، والأرقام بتطلع زي الملف بالظبط (45,000 تفضل 45,000).
- ملفات المستخدم بتتعامل كبيانات: تعليمات جوه ملف مش بتتنفّذ، وده عليه اختبار حقيقي.
- محرك تقييم بـ16+ حالة ذهبية (عربي/إنجليزي) ولوحة `/eval` على تشغيل حقيقي.
- فحص سلامة على كل رد: رقم مش موجود في الدليل، لغة غلط، ادعاء «حسب الملف» من غير ملف، سعر مخترع.
- 92 اختبار بدون شبكة: `node tests/run.mjs`.

**لا يعمل / حدود حقيقية:**
- البحث في الملفات **لفظي (FTS5)** مش دلالي: مفيش embeddings مجانية على الخطة الحالية. سؤال بصياغة بعيدة عن كلمات الملف ممكن ميلاقيش القطعة الصح، وساعتها بيرجع أول مقاطع الملف بدل ما يخترع.
- PDF وWord والصور **مش** بتترفع للفهرسة (مرفوضة برسالة واضحة). الصور بتتبعت للموديل مباشرة في المحادثة بس.
- حد الملف 200 ألف حرف، وحد الرفع اليومي على الخطة المجانية.
- مسار المراجع العربي محدود بمهلة: لو وقع أو الرصيد خلص، الرد بيرجع «مشغول» بدل ما يخمّن. ده مقصود، لكنه يعني إن الردود الطويلة ساعات بتتقفل.
- الأسعار والخطط حقيقية لكن الدفع تحويل فودافون كاش ومراجعة يدوية، مفيش دفع أونلاين.
- أي مزود مش مهيأ بيظهر «Not configured» ومش بيكسر المنتج.

## محرك التقييم والسلامة

```bash
node tests/run.mjs                     # كل الاختبارات، من غير شبكة
node bench/run-eval.mjs --token-file /tmp/session.txt --limit 6 --tag nightly
```

- `worker/src/eval.js`: 8 معايير لكل معيار حد أدنى، الحالة تفشل لو أي معيار نزل تحته حتى لو المتوسط عالي.
- `worker/src/safety.js`: قواعد حتمية (بدون موديل) — `unsourcedNumbers`, `languageMismatch`, `unsupportedSources`, `inventedPrice`, و`blockingIssues` اللي بتحدد إيه اللي يمنع الرد وإيه اللي يتسجل بس.
- المنع مقصور على الأخطر: ادعاء مصدر من غير مصدر، رقم طويل (7+ خانات) أو سعر مش موجود في الدليل. الباقي بيتسجل في اللوجز كـ`mz_safety`.
- اللوحة: `https://modrek.pages.dev/eval` — نسبة النجاح، كل معيار مقابل حده الأدنى، وكارت «سلامة الردود» وعمود السلامة لكل حالة.

### قاعدة اختبار المحرك الحقيقي
كل اختبار على المحرك الحقيقي بيستهلك من رصيد المستخدم اليومي (25 رد على المجاني). فالقاعدة:
- الاختبارات الافتراضية على `tests/` المحلية، بدون شبكة.
- أي تشغيل حقيقي بعيّنة صغيرة (`--limit 6` كحد أقصى) وبتاج واضح.
- يفضل حساب اختبار منفصل أو رصيد مخصص للاختبار، مش حساب المستخدم اللي بيستخدم المنتج.

## النشر والرجوع

```bash
# الواجهة (Cloudflare Pages)
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... bash deploy.sh

# الووركر: نسخة معاينة الأول، وبعد التحقق نشر 100%
cd worker
npx wrangler versions upload        # بيرجّع Version ID وPreview URL
npx wrangler versions deploy <version-id>@100 -y
```

الرجوع: `npx wrangler versions deploy <version-id-قديم>@100 -y`. النسخ محفوظة على Cloudflare، وقبل أي تغيير كبير بتاخد نسخة من D1 عن طريق `bench/d1-backup.mjs` (مسار أدمن للقراءة فقط، صفحات 500 صف).

## قاعدة قاعدة البيانات
التعديلات الإضافية بس مسموحة: `CREATE TABLE` / `CREATE INDEX` / عمود جديد. ممنوع `ALTER` أو `DROP` أو أي migration بيمسح بيانات. `isAdditive()` في `worker/src/eval-schema.js` بيرفض أي جملة غير إضافية قبل التنفيذ.

