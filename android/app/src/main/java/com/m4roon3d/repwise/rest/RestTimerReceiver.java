package com.m4roon3d.repwise.rest;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Handles +15s, Skip and the end-of-rest alarm, even while the app is asleep. */
public class RestTimerReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        String a = intent.getAction();
        if (a == null) return;
        switch (a) {
            case RestTimer.ACTION_ADD:
                RestTimer.add15(context);
                break;
            case RestTimer.ACTION_SKIP:
                RestTimer.skip(context);
                break;
            case RestTimer.ACTION_DONE:
                RestTimer.done(context);
                break;
            default:
                break;
        }
    }
}
