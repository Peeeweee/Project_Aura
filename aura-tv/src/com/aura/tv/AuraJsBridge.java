package com.aura.tv;

import android.content.Context;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;

public class AuraJsBridge {
    private final Context ctx;

    public AuraJsBridge(Context ctx) {
        this.ctx = ctx.getApplicationContext();
    }

    @JavascriptInterface
    public String getStateJson() {
        try {
            JSONObject res = new JSONObject();
            res.put("settings", TvSettingsStore.load(ctx));
            JSONObject track = AuraMediaListenerService.pollActiveMedia(ctx);
            if (track != null) res.put("track", track);
            return res.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    @JavascriptInterface
    public String updateSettings(String patchJson) {
        try {
            JSONObject patch = new JSONObject(patchJson);
            JSONObject updated = TvSettingsStore.update(ctx, patch);
            if (patch.has("floatingOverlay")) {
                boolean want = updated.optBoolean("floatingOverlay", false);
                if (!want) AuraOverlayService.sync(ctx, false);
            }
            return updated.toString();
        } catch (Exception e) {
            return TvSettingsStore.load(ctx).toString();
        }
    }

    @JavascriptInterface
    public void sendCommand(String cmd) {
        if ("powerOff".equals(cmd)) {
            powerOffAll(ctx);
            return;
        }
        if ("collapseIsland".equals(cmd)) {
            AuraOverlayService.setIslandExpanded(false);
            return;
        }
        if ("openStage".equals(cmd)) {
            AuraOverlayService.setIslandExpanded(false);
            android.content.Intent i = new android.content.Intent(ctx, MainActivity.class);
            i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK | android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP);
            ctx.startActivity(i);
            return;
        }
        AuraMediaListenerService.sendCommand(cmd);
    }

    public static void powerOffAll(Context ctx) {
        try {
            JSONObject off = new JSONObject();
            off.put("floatingOverlay", false);
            TvSettingsStore.update(ctx, off);
        } catch (Exception ignored) {}
        AuraOverlayService.sync(ctx, false);
        MainActivity.closeIfRunning();
    }
}
