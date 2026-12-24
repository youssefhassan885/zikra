package app.zikra.adhkar;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ZikraWidget")
public class ZikraWidgetPlugin extends Plugin {
    @PluginMethod
    public void set(PluginCall call) {
        String json = call.getString("json", "");
        Context c = getContext();
        c.getSharedPreferences("zikra_widget", Context.MODE_PRIVATE).edit().putString("data", json).apply();
        Intent i = new Intent(c, PrayerWidget.class);
        i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        int[] ids = AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, PrayerWidget.class));
        i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        c.sendBroadcast(i);
        call.resolve();
    }
}
