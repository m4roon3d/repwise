package com.m4roon3d.repwise;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.m4roon3d.repwise.health.HealthSyncPlugin;
import com.m4roon3d.repwise.rest.RestTimerPlugin;
import com.m4roon3d.repwise.widget.RepwiseWidgetPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RestTimerPlugin.class);
        registerPlugin(RepwiseWidgetPlugin.class);
        registerPlugin(HealthSyncPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
