# Adhkar bot (prayer times, adhkar, Mushaf, tafsir, learning)
Stack: Vercel functions (api/webhook.js, api/tick.js) + Turso (libSQL) + Telegram webhook.
Env: BOT_TOKEN, WEBHOOK_SECRET, CRON_SECRET, ADMIN_ID, TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, GEMINI_API_KEY.
Scheduler: Vercel Hobby cron is daily only, so an external pinger (cron-job.org, free, every 1 min) calls
GET https://<app>/api/tick with header `Authorization: Bearer $CRON_SECRET`. Reminders older than 20 min are skipped (no spam after downtime).
Local tests: node test.mjs / test2.mjs (live public APIs) / test5.mjs (all screens).
Sources: AlQuran Cloud + Quran.com API (text, tafsir, search), islamic.network/everyayah/mp3quran (audio), Aladhan (times, names),
Hisn al-Muslim dataset (adhkar), Waqar144 mutashabihat (CC0), fawazahmed0 hadith-api, Open-Meteo geocoding.
