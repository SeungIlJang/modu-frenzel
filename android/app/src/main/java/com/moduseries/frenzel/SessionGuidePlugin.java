package com.moduseries.frenzel;

import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** In-app plugin "SessionGuide". JS contract: src/plugins/sessionGuide.js and docs/GUIDE_AUDIO.md. */
@CapacitorPlugin(name = "SessionGuide")
public class SessionGuidePlugin extends Plugin {
    private SessionGuideCore core;

    @Override
    public void load() {
        core = SessionGuideCore.get(getContext());
        core.setListener((reason, at, breathePlayed) -> {
            JSObject e = new JSObject();
            e.put("reason", reason);
            e.put("at", at);
            e.put("breathePlayed", breathePlayed);
            notifyListeners("interruption", e);
        });
    }

    private static SessionGuideCore.Cue cue(JSONObject o) {
        if (o == null) return null;
        long[] vib = null;
        JSONArray v = o.optJSONArray("vibrate");
        if (v != null) {
            vib = new long[v.length()];
            for (int i = 0; i < v.length(); i++) vib[i] = v.optLong(i);
        }
        return new SessionGuideCore.Cue(o.optLong("at"), o.optString("cue"), o.isNull("file") ? null : o.optString("file", null),
            o.isNull("fallback") ? null : o.optString("fallback", null), vib);
    }

    private static List<SessionGuideCore.Cue> cues(PluginCall call) {
        List<SessionGuideCore.Cue> out = new ArrayList<>();
        JSArray arr = call.getArray("cues", new JSArray());
        for (int i = 0; i < arr.length(); i++) {
            SessionGuideCore.Cue c = cue(arr.optJSONObject(i));
            if (c != null) out.add(c);
        }
        return out;
    }

    @PluginMethod
    public void start(PluginCall call) {
        List<SessionGuideCore.Cue> list = cues(call);
        String ambient = call.getString("ambient");
        boolean keep = Boolean.TRUE.equals(call.getBoolean("keepGoingInBackground", true));
        String title = call.getString("title", "안내 중");
        getActivity().runOnUiThread(() -> {
            core.start(list, ambient == null ? null : "audio/" + ambient, keep, title);
            call.resolve();
        });
    }

    @PluginMethod
    public void update(PluginCall call) {
        List<SessionGuideCore.Cue> list = cues(call);
        getActivity().runOnUiThread(() -> { core.update(list); call.resolve(); });
    }

    @PluginMethod
    public void cueNow(PluginCall call) {
        SessionGuideCore.Cue c = cue(call.getData());
        getActivity().runOnUiThread(() -> { if (c != null) core.play(c); call.resolve(); });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> { core.stop(); call.resolve(); });
    }

    @PluginMethod
    public void getState(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            JSArray list = new JSArray();
            for (SessionGuideCore.Interruption i : core.interruptions()) {
                JSObject e = new JSObject();
                e.put("reason", i.reason);
                e.put("at", i.at);
                e.put("breathePlayed", i.breathePlayed);
                list.put(e);
            }
            JSObject r = new JSObject();
            r.put("running", core.isRunning());
            r.put("interruptions", list);
            call.resolve(r);
        });
    }

    /** Opens the system list where the user can exempt the app from battery optimization (no special permission). */
    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        Intent i = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
            : new Intent(Settings.ACTION_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }
}
