# signa-ota-worker

<p align="left">
  <a href="./README.md">English</a> · <a href="./README_ZH.md">简体中文</a> · <strong>العربية</strong>
</p>

<p align="left">
  <img src="https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square" alt="Cloudflare Workers">
  <img src="https://img.shields.io/badge/TypeScript-Zero%20Deps-3178C6?style=flat-square" alt="TypeScript Zero Dependencies">
  <img src="https://img.shields.io/badge/License-MIT-5C6AC4?style=flat-square" alt="License MIT">
</p>

<div dir="rtl">

خدمة Cloudflare Worker عديمة الحالة وبدون أي اعتماديات خارجية، مرخّصة بـ **MIT** لتوليد بيان التثبيت المحلي `itms-services://` لنظام iOS — **بديل مفتوح المصدر لـ `backloop.dev`**، صُممت لـ [Signa](https://github.com/zwsn/Signa) ومتوافقة مع أي أداة توقيع iOS محلية على الجهاز.

تعمل بسلاسة ضمن الباقة المجانية من Cloudflare Workers (100,000 طلب يومياً) دون الحاجة إلى R2 أو KV أو أي مفاتيح سرية.

</div>

<p align="left">
  <a href="https://deploy.workers.cloudflare.com/?url=https://github.com/zwsn/signa-ota-worker"><img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/architecture-dark.svg">
    <img src=".github/assets/architecture-light.svg" alt="معمارية توليد بيان iOS OTA manifest.plist عبر Cloudflare Worker عديم الحالة وخادم الحلقة الداخلية" width="100%">
  </picture>
</p>

<div dir="rtl">

## كيف تعمل

- تُرجع فقط ملف `manifest.plist` صغير (~1 KB) عبر شهادة HTTPS المتجددة تلقائياً من Cloudflare.
- توجّه `software-package` حصرياً إلى الخادم المحلي على الجهاز (`http://127.0.0.1:<port>/app.ipa` أو `http://localhost:<port>/app.ipa` أو `http://[::1]:<port>/app.ipa`، المنافذ `1024–65535`).
- لا يغادر ملف `.ipa` جهاز iPhone أبداً: بدون تخزين R2، وبدون استهلاك رفع، وبدون مفاتيح TLS مشتركة تنتهي صلاحيتها.
- يحدّد المعامل الاختياري `iconUrl` (بحدّ أقصى 1024 محرفًا) رابط الصورتين `display-image` و`full-size-image`. يمكن استخدام HTTPS أو HTTP عبر واجهة الاسترجاع المحلية، مثل `http://127.0.0.1:8787/session/icon.png`. يدرج Worker الرابط في البيان دون تنزيل الصورة.
- تقتصر روابط الأيقونات عبر HTTP على `127.0.0.1` أو `localhost` أو `[::1]`، ويجب تحديد منفذ صراحةً ضمن النطاق `1024–65535` ومسار يبدأ بـ `/`. تُرفض روابط HTTP غير المحلية والمنافذ المفقودة أو المحجوزة وأجزاء الرابط من نوع `#fragment` ومحارف التحكم، بما فيها المحارف غير المسموح بها في XML 1.0. لا يُسمح بتضمين بيانات الاعتماد في روابط الأيقونات سواء عبر HTTPS أو HTTP.

## نقاط النهاية

| الطريقة | المسار | الوصف |
| --- | --- | --- |
| `GET` / `HEAD` | `/` | معلومات الخدمة ونقاط النهاية المتاحة |
| `GET` / `HEAD` | `/health` | فحص الحالة (`ok` و `service` و `mode` و `version`) |
| `GET` / `HEAD` | `/manifest.plist` | توليد ملف XML `manifest.plist` عبر المعاملات: `url` و `bundleId` و `title` واختياريًا `version` و `iconUrl` (HTTPS أو HTTP عبر واجهة الاسترجاع المحلية) |

## الاختبار محلياً

</div>

<div dir="ltr">

```sh
bun test
```

</div>

<div dir="rtl">

## الاستضافة الذاتية والنشر

استخدم زر **Deploy to Cloudflare** أعلاه، أو انشر مباشرة من جذر المستودع (يمكنك تعديل حقل `name` في `wrangler.toml` عند الحاجة):

</div>

<div dir="ltr">

```sh
npx wrangler deploy
```

</div>

<div dir="rtl">

تحقق من عمل الخدمة بعد النشر:

</div>

<div dir="ltr">

```sh
curl https://<your-worker>.workers.dev/health
# {"ok":true,"service":"signa-ota-worker","mode":"manifest-only","version":"0.1.0"}
```

</div>

<div dir="rtl">

بعد ذلك أدخل رابط Worker بصيغة HTTPS في **Signa ← الإعدادات ← خدمة التثبيت**. للاطلاع على شرح مصوّر خطوة بخطوة (باللغة الإنجليزية حالياً)، راجع [شرح استضافة Cloudflare Worker ذاتياً](https://udidsign.com/guides/signa-self-host-cloudflare-worker).

## روابط ذات صلة

- تطبيق iOS الرئيسي (GPL-3.0): [zwsn/Signa](https://github.com/zwsn/Signa)
- شرح الاستضافة الذاتية: [شرح استضافة Cloudflare Worker ذاتياً](https://udidsign.com/guides/signa-self-host-cloudflare-worker)
- دليل الإعداد الكامل: [دليل Signa لتوقيع ملفات iOS IPA](https://udidsign.com/guides/signa-ios-open-source-ipa-signer-guide)

## الترخيص

[MIT](./LICENSE)

</div>
