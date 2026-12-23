package com.m4roon3d.repwise.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import com.m4roon3d.repwise.MainActivity;
import com.m4roon3d.repwise.R;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONObject;

/** "Today" widget: next session, weekly progress, streak and a Start button. Data comes from the app. */
public class RepwiseWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "repwise_widget";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context));
    }

    /** Redraw every placed widget, e.g. after the app pushed new data. */
    public static void refreshAll(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        int[] ids = m.getAppWidgetIds(new ComponentName(context, RepwiseWidgetProvider.class));
        for (int id : ids) m.updateAppWidget(id, build(context));
    }

    private static PendingIntent link(Context c, String url, int code) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url), c, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static RemoteViews build(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_today);
        String label = "Repwise";
        String title = "Open Repwise";
        String meta = "Tap to see today's session";
        String week = "";
        String streak = "";
        boolean start = false;
        try {
            String raw = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", null);
            if (raw != null) {
                JSONObject d = new JSONObject(raw);
                // After midnight, until the app is opened again, show the precomputed "tomorrow" view.
                String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
                boolean sameDay = today.equals(d.optString("day", ""));
                JSONObject t = sameDay ? d.optJSONObject("today") : d.optJSONObject("tomorrow");
                if (t != null) {
                    label = t.optString("label", label);
                    title = t.optString("title", title);
                    meta = t.optString("meta", "");
                    start = t.optBoolean("start", false);
                }
                week = d.optString("week", "");
                streak = d.optString("streak", "");
            }
        } catch (Exception ignored) {
            // Bad or missing data: show the defaults.
        }
        v.setTextViewText(R.id.w_label, label);
        v.setTextViewText(R.id.w_title, title);
        v.setTextViewText(R.id.w_meta, meta);
        v.setViewVisibility(R.id.w_meta, meta.isEmpty() ? View.GONE : View.VISIBLE);
        String foot = week.isEmpty() ? streak : (streak.isEmpty() ? week : week + "  ·  " + streak);
        v.setTextViewText(R.id.w_foot, foot);
        v.setViewVisibility(R.id.w_foot, foot.isEmpty() ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.w_start, start ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.w_root, link(c, "repwise://today", 10));
        v.setOnClickPendingIntent(R.id.w_start, link(c, "repwise://start", 11));
        return v;
    }
}
