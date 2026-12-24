package app.zikra.adhkar;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

public class PrayerWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        String title = "ذكرى", line = "افتح التطبيق لتفعيل المواقيت", sub = "";
        try {
            String raw = ctx.getSharedPreferences("zikra_widget", Context.MODE_PRIVATE).getString("data", "");
            if (!raw.isEmpty()) {
                JSONObject o = new JSONObject(raw);
                JSONArray a = o.getJSONArray("items");
                long now = System.currentTimeMillis();
                SimpleDateFormat f = new SimpleDateFormat("h:mm a", new Locale(o.optString("lang", "ar")));
                f.setTimeZone(TimeZone.getTimeZone(o.optString("tz", "UTC")));
                String next = null;
                for (int i = 0; i < a.length(); i++) {
                    JSONObject it = a.getJSONObject(i);
                    long at = it.getLong("at");
                    if (at > now) {
                        long mins = (at - now) / 60000;
                        line = it.getString("n") + "  " + f.format(new Date(at));
                        sub = o.optString("in", "بعد") + " " + (mins / 60) + ":" + String.format("%02d", mins % 60) + "  " + o.optString("city", "");
                        next = "ok";
                        break;
                    }
                }
                if (next == null) line = "افتح التطبيق لتحديث المواقيت";
            }
        } catch (Exception e) { }
        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_prayer);
            v.setTextViewText(R.id.w_title, title);
            v.setTextViewText(R.id.w_line, line);
            v.setTextViewText(R.id.w_sub, sub);
            Intent open = new Intent(ctx, MainActivity.class);
            v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            mgr.updateAppWidget(id, v);
        }
    }
}
