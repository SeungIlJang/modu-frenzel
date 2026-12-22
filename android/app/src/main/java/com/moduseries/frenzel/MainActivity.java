package com.moduseries.frenzel;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SessionGuidePlugin.class); // in-app plugin, registered before the bridge starts
        super.onCreate(savedInstanceState);
    }
}
