package com.m4roon3d.repwise.widget;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** JS bridge: RepwiseWidget.update({ data }) stores the widget's JSON and redraws it. */
@CapacitorPlugin(name = "RepwiseWidget")
public class RepwiseWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String data = call.getString("data");
        if (data == null) {
            call.reject("data is required");
            return;
        }
        getContext().getSharedPreferences(RepwiseWidgetProvider.PREFS, android.content.Context.MODE_PRIVATE)
            .edit().putString("data", data).apply();
        RepwiseWidgetProvider.refreshAll(getContext());
        call.resolve();
    }
}
