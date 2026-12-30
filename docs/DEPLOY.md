# النشر والرجوع

## الواجهة (Cloudflare Pages)
```bash
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... bash deploy.sh
```
`deploy.sh` بيجمع الملفات الثابتة في مجلد مؤقت ويرفعها بـ`wrangler pages deploy`، وبيرجّع رابط النشر.

## الووركر (المحرك)
```bash
cd worker
npx wrangler versions upload     # نسخة معاينة: Version ID + Preview URL، مش بتلمس اللايف
npx wrangler versions deploy <version-id>@100 -y
```
قبل النشر على 100% جرّب على رابط المعاينة. الرجوع:
```bash
npx wrangler versions deploy <version-id-قديم>@100 -y
```

## النسخة الاحتياطية قبل أي تغيير كبير
```bash
node bench/d1-backup.mjs    # بيستخدم GET /admin/export، أدمن بس، قراءة فقط، 500 صف في الصفحة
```
بيكتب `schema.sql` + ملفات الجداول + `report.json` بعدد الصفوف لكل جدول.

## قاعدة البيانات
إضافي فقط: `CREATE TABLE`, `CREATE INDEX`, عمود جديد. ممنوع `ALTER`/`DROP`/`DELETE` على جداول موجودة، وممنوع migration بيمسح بيانات. `isAdditive()` بيرفض غير كده قبل التنفيذ.

## الاختبارات
```bash
node tests/run.mjs                                  # محلي، بدون شبكة
node bench/run-eval.mjs --token-file /tmp/t.txt --limit 6 --tag nightly   # على المحرك الحقيقي
```
أي تشغيل حقيقي بيستهلك من رصيد المستخدم اليومي: عيّنة صغيرة دايماً.
