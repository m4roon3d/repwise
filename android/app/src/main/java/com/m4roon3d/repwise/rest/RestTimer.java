package com.m4roon3d.repwise.rest;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.m4roon3d.repwise.MainActivity;
import com.m4roon3d.repwise.R;

/**
 * The rest countdown outside the WebView: a silent ongoing notification that counts down on the
 * lock screen with +15s and Skip buttons, and an alarm that posts "Rest over" when time is up.
 * State lives in SharedPreferences so the buttons work while the app is asleep.
 */
public final class RestTimer {

    static final String PREFS = "repwise_rest_timer";
    static final String CH_COUNTDOWN = "rest-countdown";
    static final String CH_DONE = "rest-timer"; // same id the web layer creates, so settings are shared
    static final int ID_COUNTDOWN = 7002;
    static final int ID_DONE = 7001;
    static final String ACTION_ADD = "com.m4roon3d.repwise.rest.ADD15";
    static final String ACTION_SKIP = "com.m4roon3d.repwise.rest.SKIP";
    static final String ACTION_DONE = "com.m4roon3d.repwise.rest.DONE";

    /** Set by the plugin when the app is on screen: then the app buzzes itself and no "Rest over" is posted. */
    static volatile boolean appVisible = false;

    interface Listener {
        void onChanged(long endsAt);
    }

    static volatile Listener listener;

    private RestTimer() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static long endsAt(Context c) {
        long t = prefs(c).getLong("endsAt", 0L);
        return t > System.currentTimeMillis() ? t : 0L;
    }

    static String label(Context c) {
        return prefs(c).getString("label", "");
    }

    public static void start(Context c, long endsAt, String label) {
        prefs(c).edit().putLong("endsAt", endsAt).putString("label", label == null ? "" : label).apply();
        ensureChannels(c);
        NotificationManagerCompat.from(c).cancel(ID_DONE);
        postCountdown(c);
        scheduleAlarm(c, endsAt);
    }

    public static void stop(Context c) {
        prefs(c).edit().putLong("endsAt", 0L).apply();
        cancelAlarm(c);
        NotificationManagerCompat.from(c).cancel(ID_COUNTDOWN);
    }

    static void add15(Context c) {
        long t = endsAt(c);
        if (t == 0L) return;
        start(c, t + 15_000L, label(c));
        notifyListener(t + 15_000L);
    }

    static void skip(Context c) {
        stop(c);
        notifyListener(0L);
    }

    static void done(Context c) {
        prefs(c).edit().putLong("endsAt", 0L).apply();
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        nm.cancel(ID_COUNTDOWN);
        if (!appVisible && nm.areNotificationsEnabled()) {
            String l = label(c);
            NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_DONE)
                .setSmallIcon(R.drawable.ic_stat_repwise)
                .setColor(0xFF10B981)
                .setContentTitle("Rest over")
                .setContentText(l.isEmpty() ? "Time for your next set" : "Next set: " + l)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setAutoCancel(true)
                .setContentIntent(openApp(c));
            try {
                nm.notify(ID_DONE, b.build());
            } catch (SecurityException ignored) {
                // Notification permission was revoked.
            }
        }
        notifyListener(0L);
    }

    private static void notifyListener(long endsAt) {
        Listener l = listener;
        if (l != null) l.onChanged(endsAt);
    }

    static void ensureChannels(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CH_COUNTDOWN) == null) {
            NotificationChannel ch = new NotificationChannel(CH_COUNTDOWN, "Rest countdown", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Live rest countdown with +15s and Skip");
            ch.setShowBadge(false);
            ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_DONE) == null) {
            NotificationChannel ch = new NotificationChannel(CH_DONE, "Rest timer", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Tells you when rest between sets is over");
            ch.enableVibration(true);
            ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
    }

    private static PendingIntent openApp(Context c) {
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static PendingIntent action(Context c, String action, int code) {
        Intent i = new Intent(c, RestTimerReceiver.class).setAction(action);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static void postCountdown(Context c) {
        long t = endsAt(c);
        if (t == 0L) return;
        String l = label(c);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_COUNTDOWN)
            .setSmallIcon(R.drawable.ic_stat_repwise)
            .setColor(0xFF10B981)
            .setContentTitle("Resting")
            .setContentText(l.isEmpty() ? "Next set coming up" : "Next: " + l)
            .setWhen(t)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setTimeoutAfter(Math.max(1000L, t - System.currentTimeMillis() + 1000L))
            .setContentIntent(openApp(c))
            .addAction(0, "+15s", action(c, ACTION_ADD, 1))
            .addAction(0, "Skip", action(c, ACTION_SKIP, 2));
        try {
            NotificationManagerCompat.from(c).notify(ID_COUNTDOWN, b.build());
        } catch (SecurityException ignored) {
            // No notification permission: the in-app timer still works.
        }
    }

    private static void scheduleAlarm(Context c, long at) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = action(c, ACTION_DONE, 3);
        boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
        try {
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    private static void cancelAlarm(Context c) {
        c.getSystemService(AlarmManager.class).cancel(action(c, ACTION_DONE, 3));
    }
}
