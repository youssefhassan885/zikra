# ذكرى — Zikra

تطبيق أذكار إسلامي عربي: المصحف الشريف، السبحة، الأذكار اليومية، مواقيت الصلاة، وبوت تلجرام للتذكير.
An Arabic Islamic adhkar app: Quran, tasbih, daily adhkar, prayer times, and a Telegram reminder bot.

**نسخة الويب | Live web app:** https://youssefhassan885.github.io/zikra/

## صور من التطبيق | Screenshots

| شاشة البداية | الرئيسية | المصحف |
|---|---|---|
| ![البداية](zikra-splash.png) | ![الرئيسية](zikra-home.png) | ![المصحف](zikra-quran.png) |

![الأذكار](zikra-adhkar.png)

---
# ذكرى — كود المشروع الكامل

الزيب فيه نسختين من الكود:

- `zikra/` — تطبيق الأندرويد (واجهة الويب + مشروع Capacitor + مشروع أندرويد).
- `adhkar-bot/` — سيرفر الباك إند (Vercel + بوت تلجرام + لوحة الأدمن).

مفيش أي مفتاح أو توكن أو كلمة سر أو ملف توقيع جوه الزيب. كل الأسرار بتتحدد عند البناء أو عند النشر عن طريق متغيرات البيئة.

---

## 1) بناء ملف APK

### المطلوب على جهازك

- Node.js إصدار 20 أو أحدث
- JDK 21 (Capacitor 7 مش بيشتغل على JDK أقدم)
- Android SDK فيه Platform 35 و Build-Tools
- Gradle مش محتاج تنزّله، فيه wrapper جوه المشروع (Gradle 8.11.1)

### الخطوات

```bash
cd zikra
npm install

# مزامنة الواجهة مع مشروع الأندرويد
npx cap sync android
```

لو ماعندكش مفتاح توقيع، اعمل واحد مرة واحدة واحتفظ بيه (من غيره مش هتقدر تعمل تحديث للتطبيق بعد كده بنفس الهوية):

```bash
keytool -genkeypair -v -keystore zikra.jks -alias zikra \
  -keyalg RSA -keysize 2048 -validity 10000
```

مشروع الأندرويد بيقرأ مسار المفتاح وكلمة السر من متغيرين بيئة:

```bash
export ZK_KS=/absolute/path/to/zikra.jks
export ZK_PW='كلمة-سر-المفتاح'
```

ولو مسار الـ SDK مش متسجل عندك، حدده إما بـ `ANDROID_HOME` أو بملف `android/local.properties` فيه سطر واحد:

```
sdk.dir=/path/to/Android/Sdk
```

(ملف `local.properties` مش موجود جوه الزيب لأنه بيختلف من جهاز لجهاز.)

بعد كده:

```bash
cd android
./gradlew assembleRelease
```

الملف الناتج:

```
android/app/build/outputs/apk/release/app-release.apk
```

للتأكد إن التوقيع سليم:

```bash
apksigner verify --print-certs android/app/build/outputs/apk/release/app-release.apk
```

### قبل كل إصدار جديد

افتح `android/app/build.gradle` وزوّد `versionCode` بواحد وحدّث `versionName`:

```gradle
versionCode 22
versionName "1.12"
```

مهم: لازم `versionCode` يزيد في كل إصدار، لأن شاشة "في تحديث جديد" جوه التطبيق بتقارن رقم الإصدار ده بالرقم اللي متسجل في لوحة الأدمن.

### ملاحظة عن ملفات الأذان

ملفات الأذان موجودة في مكانين وده مقصود:

- `www/audio/` — نسخة قصيرة (أول حوالي 25 ثانية) بتستخدم للمعاينة جوه التطبيق.
- `android/app/src/main/res/raw/` — النسخة الكاملة اللي بتشتغل في تنبيه الأذان.

لو غيّرت صوت أذان، لازم تحدّث الملفين.

---

## 2) إعادة نشر الباك إند

```bash
cd adhkar-bot
npm install
npx vercel --prod
```

أول مرة، `vercel link` بيربط المجلد بمشروعك على Vercel.

### متغيرات البيئة المطلوبة

بتتحدد في Vercel من Settings → Environment Variables (أو `vercel env add`). الأسماء دي هي اللي الكود بيقرأها، والقيم مالهاش أي لازمة تكون في الكود:

| المتغير | وظيفته |
| --- | --- |
| `BOT_TOKEN` | توكن بوت تلجرام من BotFather |
| `WEBHOOK_SECRET` | نص عشوائي طويل، بيتحقق إن الطلبات جاية من تلجرام فعلًا |
| `CRON_SECRET` | حماية مسار `/api/tick` اللي الـ cron بينده عليه |
| `ADMIN_ID` | آيدي تلجرام بتاع المالك (صاحب أعلى صلاحية في لوحة الأدمن) |
| `APP_URL` | رابط النشر، مثل `https://your-project.vercel.app` |
| `TURSO_DATABASE_URL` | رابط قاعدة بيانات Turso (libSQL) |
| `TURSO_AUTH_TOKEN` | توكن الوصول لقاعدة البيانات |
| `GEMINI_API_KEY` | مفتاح Gemini للمساعد الذكي |
| `GEMINI_MODEL` | اسم الموديل الأساسي (اختياري، فيه قيمة افتراضية في الكود) |
| `GEMINI_FALLBACK` | موديل بديل لو الأساسي اتخنق أو فشل (اختياري) |
| `AVATAR` | مسار صورة البروفايل، بيتستخدم مرة واحدة وقت `scripts/setup.mjs` بس |

### بعد النشر

1. سجّل الويبهوك والأوامر وبيانات البوت:

```bash
BOT_TOKEN=... WEBHOOK_SECRET=... APP_URL=https://your-project.vercel.app node scripts/setup.mjs
```

2. الـ cron موجود جوه `vercel.json` وبينده على `/api/tick` كل يوم الساعة 3 الفجر UTC. لو غيّرت التوقيت عدّل الملف وأعد النشر.

3. لوحة الأدمن على `/admin/`. مفيش كلمة سر: المالك بيبعت `/adminweb` للبوت، والبوت بيبعته لينك صالح 15 دقيقة وبيتستخدم مرة واحدة. الصلاحيات تلات مستويات: owner / editor / viewer.

4. تاب "التحديث" في اللوحة هو اللي بتحدد فيه آخر `versionCode` ونص التحديث ورابط تحميل الـ APK. التطبيق بيقرأ من هنا ويطلع البانر.

5. جداول قاعدة البيانات بتتعمل تلقائيًا أول مرة (`lib/db.js`).

---

## 3) إيه اللي مش موجود في الزيب وليه

- `node_modules` في المشروعين — بيتعمل `npm install` وخلاص.
- مخرجات البناء: `android/app/build`, `android/.gradle`, `android/capacitor-cordova-android-plugins/build` — كلها بتتولد من جديد.
- `android/local.properties` — مسار الـ SDK بيختلف من جهاز لجهاز.
- أي `*.jks` / `*.keystore` وملفات `.env*` — دي أسرار، ومكانها مش في كود متداول.
- `.vercel/` — بيربط المجلد بحسابك على Vercel، وبيتعمل من جديد بـ `vercel link`.
- أدوات الاختبار المحلية اللي استخدمتها (سكربتات Chrome headless وصور الشاشات) — مش جزء من التطبيق.
- `assets-avatar.png` (صورة بروفايل كبيرة) — صورة شخصية، سبتها بره عن قصد. لو محتاجها لـ `scripts/setup.mjs` هاتها من جهازك.
- `public/dev.jpg` موجود لأنه صورة التواصل اللي البوت بيبعتها. لو مش عايزها في كود متداول، امسحها وغيّر السطر في `lib/contact.js`.

---

## 4) ملاحظات مهمة

- أصوات الأذان: خمسة أصوات مرخّصة (CC0 / CC BY-SA 4.0) وخمسة مسجّلة من مصادر على الإنترنت بحقوق غير مؤكدة، ومعلّم عليها جوه التطبيق إنها للتجربة الخاصة بس. شوف شاشة "المصادر والتراخيص" جوه التطبيق قبل أي نشر.
- نصوص القرآن والتفسير والأدعية كلها من مصادر مسماة، ومفيش نص ديني مكتوب بالتخمين.
- التطبيق مش منشور على أي متجر، ومفيش أي رابط تحميل مرفوع. رابط تحديث الـ APK لازم تحدده إنت في لوحة الأدمن بعد ما ترفع الملف عندك.
- الإصدارات القديمة (1.1 لحد 1.11) مافهاش شاشة التحديث، فمستخدمين النسخ دي لازم تبلّغهم مرة واحدة بنفسك.
