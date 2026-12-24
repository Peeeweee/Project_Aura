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
                    cachedPalette = extractPalette(scaled);
                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                    scaled.compress(Bitmap.CompressFormat.JPEG, 84, baos);
                    cachedCoverDataUrl = "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                } else {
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

    private static String[] extractPalette(Bitmap bmp) {
        int w = bmp.getWidth(), h = bmp.getHeight();
        int[][] pts = new int[][]{{w / 4, h / 4}, {3 * w / 4, h / 4}, {w / 4, 3 * h / 4}, {3 * w / 4, 3 * h / 4}};
        String[] out = new String[4];
        float[] hsv = new float[3];
        for (int i = 0; i < 4; i++) {
            int px = bmp.getPixel(pts[i][0], pts[i][1]);
            Color.colorToHSV(px, hsv);
            // Boost chroma & brightness so ambient edge glow stays vivid on TV
            if (hsv[1] < 0.25f) {
                hsv[0] = (210f + i * 35f) % 360f;
                hsv[1] = 0.65f;
            } else {
                hsv[1] = Math.min(1f, Math.max(0.55f, hsv[1] * 1.2f));
            }
            hsv[2] = Math.min(1f, Math.max(0.68f, hsv[2] * 1.15f));
            int vivid = Color.HSVToColor(hsv);
            out[i] = String.format("#%06X", (0xFFFFFF & vivid));
        }
        return out;
    }
}
