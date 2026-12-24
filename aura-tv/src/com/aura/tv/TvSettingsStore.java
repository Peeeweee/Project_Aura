package com.aura.tv;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;

public class TvSettingsStore {
    private static final String PREFS = "aura_kpd_tv_settings";

    public static JSONObject load(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONObject o = new JSONObject();
        try {
            o.put("mode", p.getString("mode", "standalone")); // "standalone" | "mirror"
            o.put("laptopIp", p.getString("laptopIp", "192.168.100.6"));
            o.put("glowEnabled", p.getBoolean("glowEnabled", true));
            o.put("glowStyle", p.getString("glowStyle", "plasma-flame"));
            o.put("glowLayout", p.getString("glowLayout", "full-border"));
            o.put("glowThickness", p.getString("glowThickness", "medium"));
            o.put("glowOpacity", p.getFloat("glowOpacity", 0.72f));
            o.put("lyricsEnabled", p.getBoolean("lyricsEnabled", true));
            o.put("lyricTheme", p.getString("lyricTheme", "apple-fluid"));
            o.put("lyricSize", p.getString("lyricSize", "normal"));
            o.put("lyricOffsetMs", p.getInt("lyricOffsetMs", 0));
            o.put("cinemaMode", p.getBoolean("cinemaMode", false));
            o.put("vinylSpin", p.getBoolean("vinylSpin", true));
            o.put("showRomanized", p.getBoolean("showRomanized", true));
            o.put("showTranslation", p.getBoolean("showTranslation", false));
            o.put("translationLang", p.getString("translationLang", "en"));
            o.put("romanizedColor", p.getString("romanizedColor", "#38BDF8"));
            o.put("translationColor", p.getString("translationColor", "#FDE68A"));
            o.put("floatingOverlay", p.getBoolean("floatingOverlay", false));
            o.put("tvIslandEnabled", p.getBoolean("tvIslandEnabled", true));
            o.put("colorMode", p.getString("colorMode", "album-vivid"));
        } catch (Exception ignored) {}
        return o;
    }

    public static JSONObject update(Context ctx, JSONObject patch) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        SharedPreferences.Editor ed = p.edit();
        try {
            if (patch.has("mode")) ed.putString("mode", patch.optString("mode", "standalone"));
            if (patch.has("laptopIp")) ed.putString("laptopIp", patch.optString("laptopIp", "192.168.100.6"));
            if (patch.has("glowEnabled")) ed.putBoolean("glowEnabled", patch.optBoolean("glowEnabled", true));
            if (patch.has("glowStyle")) ed.putString("glowStyle", patch.optString("glowStyle", "plasma-flame"));
            if (patch.has("glowLayout")) ed.putString("glowLayout", patch.optString("glowLayout", "full-border"));
            if (patch.has("glowThickness")) ed.putString("glowThickness", patch.optString("glowThickness", "medium"));
            if (patch.has("glowOpacity")) ed.putFloat("glowOpacity", (float) patch.optDouble("glowOpacity", 0.72));
            if (patch.has("lyricsEnabled")) ed.putBoolean("lyricsEnabled", patch.optBoolean("lyricsEnabled", true));
            if (patch.has("lyricTheme")) ed.putString("lyricTheme", patch.optString("lyricTheme", "apple-fluid"));
            if (patch.has("lyricSize")) ed.putString("lyricSize", patch.optString("lyricSize", "normal"));
            if (patch.has("lyricOffsetMs")) ed.putInt("lyricOffsetMs", patch.optInt("lyricOffsetMs", 0));
            if (patch.has("cinemaMode")) ed.putBoolean("cinemaMode", patch.optBoolean("cinemaMode", false));
            if (patch.has("vinylSpin")) ed.putBoolean("vinylSpin", patch.optBoolean("vinylSpin", true));
            if (patch.has("showRomanized")) ed.putBoolean("showRomanized", patch.optBoolean("showRomanized", true));
            if (patch.has("showTranslation")) ed.putBoolean("showTranslation", patch.optBoolean("showTranslation", false));
            if (patch.has("translationLang")) ed.putString("translationLang", patch.optString("translationLang", "en"));
            if (patch.has("romanizedColor")) ed.putString("romanizedColor", patch.optString("romanizedColor", "#38BDF8"));
            if (patch.has("translationColor")) ed.putString("translationColor", patch.optString("translationColor", "#FDE68A"));
            if (patch.has("floatingOverlay")) ed.putBoolean("floatingOverlay", patch.optBoolean("floatingOverlay", false));
            if (patch.has("tvIslandEnabled")) ed.putBoolean("tvIslandEnabled", patch.optBoolean("tvIslandEnabled", true));
            if (patch.has("colorMode")) ed.putString("colorMode", patch.optString("colorMode", "album-vivid"));
        } catch (Exception ignored) {}
        ed.apply();
        return load(ctx);
    }
}
