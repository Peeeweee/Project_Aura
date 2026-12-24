package com.aura.tv;

import android.content.ComponentName;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.SystemClock;
import android.service.notification.NotificationListenerService;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.List;

/**
 * Native On-TV Media Session Listener.
 * Reads Spotify TV, YouTube TV, YouTube Music, Apple Music, and Cast sessions
 * directly on your TCL Android TV without needing a laptop or phone!
 */
public class AuraMediaListenerService extends NotificationListenerService {
    private static volatile JSONObject latestTrack = null;
    private static volatile MediaController activeController = null;
    private static String lastCoverKey = "";
    private static String cachedCoverDataUrl = null;
    private static String[] cachedPalette = new String[]{"#38BDF8", "#818CF8", "#C084FC", "#F472B6"};

    public static JSONObject pollActiveMedia(Context ctx) {
        try {
            MediaSessionManager mgr = (MediaSessionManager) ctx.getSystemService(Context.MEDIA_SESSION_SERVICE);
            if (mgr == null) return latestTrack;
            ComponentName cn = new ComponentName(ctx, AuraMediaListenerService.class);
            List<MediaController> controllers = mgr.getActiveSessions(cn);
            if (controllers == null || controllers.isEmpty()) {
                activeController = null;
                latestTrack = null;
                return null;
            }

            // Prefer whichever session is actively playing; otherwise take the first session with a title
            MediaController chosen = null;
            for (MediaController c : controllers) {
                PlaybackState ps = c.getPlaybackState();
                MediaMetadata mm = c.getMetadata();
                if (mm != null && mm.getString(MediaMetadata.METADATA_KEY_TITLE) != null) {
                    if (ps != null && ps.getState() == PlaybackState.STATE_PLAYING) {
                        chosen = c;
                        break;
                    }
                    if (chosen == null) chosen = c;
                }
            }

            if (chosen == null) {
                activeController = null;
                latestTrack = null;
                return null;
            }

            activeController = chosen;
            MediaMetadata meta = chosen.getMetadata();
            PlaybackState state = chosen.getPlaybackState();
            if (meta == null) return latestTrack;

            String title = safeStr(meta.getString(MediaMetadata.METADATA_KEY_TITLE));
            String artist = safeStr(meta.getString(MediaMetadata.METADATA_KEY_ARTIST));
            if (artist.isEmpty()) artist = safeStr(meta.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST));
            String album = safeStr(meta.getString(MediaMetadata.METADATA_KEY_ALBUM));
            long durationMs = meta.getLong(MediaMetadata.METADATA_KEY_DURATION);

            boolean isPlaying = state != null && state.getState() == PlaybackState.STATE_PLAYING;
            long posMs = state != null ? state.getPosition() : 0;
            if (isPlaying && state != null && state.getLastPositionUpdateTime() > 0) {
                long delta = SystemClock.elapsedRealtime() - state.getLastPositionUpdateTime();
                if (delta > 0 && delta < 300000) {
                    posMs += (long) (delta * Math.max(0.5f, state.getPlaybackSpeed()));
                }
            }
            if (durationMs > 0 && posMs > durationMs) posMs = durationMs;
            if (posMs < 0) posMs = 0;

            String coverKey = title + "::" + artist + "::" + album;
            // Re-check cover if song changed OR if Spotify TV hadn't finished sending artwork on the first tick!
            if (!coverKey.equals(lastCoverKey) || cachedCoverDataUrl == null) {
                if (!coverKey.equals(lastCoverKey)) {
                    lastCoverKey = coverKey;
                    cachedCoverDataUrl = null;
                }
                Bitmap bmp = meta.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
                if (bmp == null) bmp = meta.getBitmap(MediaMetadata.METADATA_KEY_ART);
                if (bmp == null) bmp = meta.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON);

                if (bmp != null) {
                    Bitmap scaled = Bitmap.createScaledBitmap(bmp, 320, 320, true);
                    cachedPalette = extractPalette(scaled, coverKey);
                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                    scaled.compress(Bitmap.CompressFormat.JPEG, 84, baos);
                    cachedCoverDataUrl = "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                } else {
                    cachedPalette = seedJewelPalette(coverKey);
                    String uri = safeStr(meta.getString(MediaMetadata.METADATA_KEY_ALBUM_ART_URI));
                    if (uri.isEmpty()) uri = safeStr(meta.getString(MediaMetadata.METADATA_KEY_ART_URI));
                    if (uri.isEmpty()) uri = safeStr(meta.getString(MediaMetadata.METADATA_KEY_DISPLAY_ICON_URI));
                    if (uri.startsWith("http://") || uri.startsWith("https://")) {
                        cachedCoverDataUrl = uri;
                    }
                }
            }

            JSONObject obj = new JSONObject();
            obj.put("id", coverKey);
            obj.put("title", title);
            obj.put("artist", artist.isEmpty() ? "TCL TV Media" : artist);
            obj.put("album", album);
            obj.put("sourceApp", prettifyPkg(chosen.getPackageName()));
            obj.put("isPlaying", isPlaying);
            obj.put("positionMs", posMs);
            obj.put("durationMs", Math.max(0, durationMs));
            obj.put("lastUpdatedAt", System.currentTimeMillis());
            if (cachedCoverDataUrl != null) obj.put("coverDataUrl", cachedCoverDataUrl);
            JSONArray pal = new JSONArray();
            for (String hex : cachedPalette) pal.put(hex);
            obj.put("palette", pal);

            latestTrack = obj;
            return obj;
        } catch (SecurityException se) {
            return null;
        } catch (Exception e) {
            return latestTrack;
        }
    }

    public static void sendCommand(String cmd) {
        MediaController c = activeController;
        if (c == null) return;
        try {
            MediaController.TransportControls tc = c.getTransportControls();
            if ("playPause".equals(cmd)) {
                PlaybackState ps = c.getPlaybackState();
                if (ps != null && ps.getState() == PlaybackState.STATE_PLAYING) tc.pause();
                else tc.play();
            } else if ("next".equals(cmd)) {
                tc.skipToNext();
            } else if ("previous".equals(cmd)) {
                tc.skipToPrevious();
            }
        } catch (Exception ignored) {}
    }

    private static String safeStr(String s) {
        return s == null ? "" : s.trim();
    }

    private static String prettifyPkg(String pkg) {
        if (pkg == null) return "TV Media";
        String l = pkg.toLowerCase();
        if (l.contains("spotify")) return "Spotify TV";
        if (l.contains("youtube.tvmusic")) return "YouTube Music";
        if (l.contains("youtube")) return "YouTube TV";
        if (l.contains("apple")) return "Apple Music";
        if (l.contains("tidal")) return "TIDAL";
        if (l.contains("plex")) return "Plex";
        return "TV Media";
    }

    /**
     * 24-Hue-Bucket Album Color Extractor: scans a 24x24 grid (576 pixels) across
     * the full album artwork and selects 4 distinct, vivid colors across the full
     * 360-degree spectrum (reds, violets, emeralds, magentas, golds, teals).
     */
    private static String[] extractPalette(Bitmap bmp, String seedKey) {
        int w = bmp.getWidth(), h = bmp.getHeight();
        float[] weight = new float[24];
        float[] hueSum = new float[24];
        float[] satSum = new float[24];
        float[] valSum = new float[24];
        float[] hsv = new float[3];

        int stepX = Math.max(1, w / 24);
        int stepY = Math.max(1, h / 24);
        for (int y = stepY / 2; y < h; y += stepY) {
            for (int x = stepX / 2; x < w; x += stepX) {
                int px = bmp.getPixel(x, y);
                Color.colorToHSV(px, hsv);
                float sat = hsv[1], val = hsv[2];
                // Skip pure black, pure white, and muddy grey pixels
                if (sat < 0.14f || val < 0.12f || (sat < 0.20f && val > 0.88f)) continue;
                int b = ((int) (hsv[0] / 15f)) % 24;
                float wt = sat * sat * (0.45f + val);
                weight[b] += wt;
                hueSum[b] += hsv[0] * wt;
                satSum[b] += sat * wt;
                valSum[b] += val * wt;
            }
        }

        // Rank all 24 hue buckets by visual richness
        Integer[] order = new Integer[24];
        for (int i = 0; i < 24; i++) order[i] = i;
        java.util.Arrays.sort(order, (a, b) -> Float.compare(weight[b], weight[a]));

        float[] chosenHue = new float[4];
        float[] chosenSat = new float[4];
        float[] chosenVal = new float[4];
        int found = 0;

        // First pass: pick distinct hues at least 30 degrees apart
        for (int idx : order) {
            if (found >= 4 || weight[idx] <= 0.01f) break;
            float hue = hueSum[idx] / weight[idx];
            boolean tooClose = false;
            for (int j = 0; j < found; j++) {
                float diff = Math.abs(hue - chosenHue[j]);
                if (diff > 180f) diff = 360f - diff;
                if (diff < 32f) { tooClose = true; break; }
            }
            if (!tooClose) {
                chosenHue[found] = hue;
                chosenSat[found] = Math.min(1f, Math.max(0.62f, (satSum[idx] / weight[idx]) * 1.28f));
                chosenVal[found] = Math.min(1f, Math.max(0.76f, (valSum[idx] / weight[idx]) * 1.15f));
                found++;
            }
        }

        if (found == 0) return seedJewelPalette(seedKey);

        // If album is monochrome-accented (1-3 colors), enrich remaining slots with harmonious triadic/analogous hues
        float[] offsets = new float[]{42f, 145f, 220f, 300f};
        float baseH = chosenHue[0];
        while (found < 4) {
            chosenHue[found] = (baseH + offsets[found - 1]) % 360f;
            chosenSat[found] = 0.78f;
            chosenVal[found] = 0.88f;
            found++;
        }

        String[] out = new String[4];
        for (int i = 0; i < 4; i++) {
            hsv[0] = chosenHue[i];
            hsv[1] = chosenSat[i];
            hsv[2] = chosenVal[i];
            int vivid = Color.HSVToColor(hsv);
            out[i] = String.format("#%06X", (0xFFFFFF & vivid));
        }
        return out;
    }

    private static String[] seedJewelPalette(String key) {
        String[][] presets = new String[][]{
            {"#F43F5E", "#A855F7", "#EC4899", "#FB923C"}, // Crimson Violet Rose
            {"#10B981", "#06B6D4", "#8B5CF6", "#34D399"}, // Emerald Teal Violet
            {"#FF3D71", "#FF9F1C", "#C026D3", "#38BDF8"}, // Neon Sunset Magenta
            {"#8B5CF6", "#EC4899", "#06B6D4", "#F43F5E"}, // Amethyst Prism
            {"#F97316", "#EF4444", "#D946EF", "#FACC15"}, // Ember Orchid Gold
            {"#14B8A6", "#6366F1", "#F472B6", "#22D3EE"}  // Lagoon Indigo Pink
        };
        int h = Math.abs((key == null ? "" : key).hashCode());
        return presets[h % presets.length];
    }
}
