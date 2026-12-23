package com.m4roon3d.repwise.rest;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** JS bridge: RestTimer.start({ endsAt, label }), stop(), getState(), and a "restChanged" event. */
@CapacitorPlugin(name = "RestTimer")
public class RestTimerPlugin extends Plugin {

    @Override
    public void load() {
        RestTimer.appVisible = true;
        RestTimer.listener = (endsAt) -> {
            JSObject o = new JSObject();
            o.put("endsAt", endsAt);
            notifyListeners("restChanged", o, false);
        };
    }

    @Override
    protected void handleOnResume() {
        RestTimer.appVisible = true;
    }

    @Override
    protected void handleOnPause() {
        RestTimer.appVisible = false;
    }

    @Override
    protected void handleOnDestroy() {
        RestTimer.appVisible = false;
        RestTimer.listener = null;
    }

    @PluginMethod
    public void start(PluginCall call) {
        Long endsAt = call.getLong("endsAt");
        if (endsAt == null || endsAt <= System.currentTimeMillis()) {
            call.reject("endsAt must be in the future");
            return;
        }
        RestTimer.start(getContext(), endsAt, call.getString("label", ""));
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        RestTimer.stop(getContext());
        call.resolve();
    }

    @PluginMethod
    public void getState(PluginCall call) {
        JSObject o = new JSObject();
        o.put("endsAt", RestTimer.endsAt(getContext()));
        call.resolve(o);
    }
}
