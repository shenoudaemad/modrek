# واجهة المحرك

كل المسارات تحت `https://modrek-ai.shenoudaemadofficialpage.workers.dev`.

| المسار | الوصف |
| --- | --- |
| `POST /v1/messages` | المحادثة. بياخد `messages`, `model`, `tier`, `stream`, و`doc_ids` اختياري. بيرجّع الرد، وفي الهيدر `X-Modrek-Docs` بأسماء الملفات اللي اتستخدمت. |
| `POST /v1/files` | رفع ملف نصي: `{ name, mime, text }`. بيرجّع `{ id, chunks }`. |
| `GET /v1/files` | قايمة ملفات المستخدم. |
| `DELETE /v1/files/:id` | حذف ملف وقطعه وفهرسه. |
| `GET /v1/models` | الباقات والموديلات المتاحة مع التسميات. |
| `POST /v1/images` | توليد صور. |
| `GET /admin/export?table=&cursor=` | تصدير صفحة من جدول (أدمن بس، قراءة فقط، 500 صف). |
| `POST /admin/migrate-eval` | تنفيذ DDL إضافي بس. |
| `POST /admin/eval` | إدخال نتائج تشغيل تقييم في `eval_runs` و`eval_results`. |
| `POST /admin/page-key` | مفتاح صفحة قصير العمر لمسارات الأدمن. |

## الهيدرات المهمة
- `X-Modrek-Model`: اسم الباقة اللي ردت.
- `X-Modrek-Docs`: أسماء الملفات اللي اتستخدمت في الرد (JSON مُرمّز).
- `X-Modrek-Sources`: المصادر لما المستخدم يطلبها.

## الأخطاء
`400` طلب ناقص، `401` مش مسجل، `413` أكبر من المسموح، `429` تجاوز الحد، `5xx` الخدمة مشغولة. الردود دايمًا بلغة المستخدم من غير أسماء مزودين أو تفاصيل داخلية.
