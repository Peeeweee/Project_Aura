package com.aura.tv;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;

/**
 * Floating Click-Through System Overlay Service for TCL Android TV.
 * Renders Edge Glow + Bottom Synced Lyrics + Expandable TV Dynamic Island
 * directly over Spotify TV, YouTube TV, or the TCL Home Screen!
 */
public class AuraOverlayService extends Service {
    private static volatile AuraOverlayService instance;
    private static volatile boolean expanded = false;
    private static final Handler mainHandler = new Handler(Looper.getMainLooper());
    private static Runnable autoCollapseTask;

    private WindowManager wm;
    private WebView overlayWeb;

    public static boolean isRunning() {
        return instance != null;
    }

    public static boolean isExpanded() {
        return instance != null && expanded;
    }

    public static void toggleIslandExpanded() {
        setIslandExpanded(!expanded);
    }

    public static void setIslandExpanded(boolean next) {
        expanded = next;
        AuraOverlayService inst = instance;
        if (inst == null || inst.overlayWeb == null) return;
        mainHandler.post(() -> {
            if (autoCollapseTask != null) mainHandler.removeCallbacks(autoCollapseTask);
            if (inst.overlayWeb != null) {
                inst.overlayWeb.evaluateJavascript("window.setTvIslandExpanded && window.setTvIslandExpanded(" + next + ")", null);
            }
            if (next) {
                autoCollapseTask = () -> setIslandExpanded(false);
                mainHandler.postDelayed(autoCollapseTask, 7000);
            }
        });
    }

    public static void sendIslandKey(String key) {
        AuraOverlayService inst = instance;
        if (inst == null || inst.overlayWeb == null) return;
        mainHandler.post(() -> {
            if (autoCollapseTask != null) {
                mainHandler.removeCallbacks(autoCollapseTask);
                mainHandler.postDelayed(autoCollapseTask, 7000);
            }
            if (inst.overlayWeb != null) {
                inst.overlayWeb.evaluateJavascript("window.onIslandKey && window.onIslandKey('" + key + "')", null);
            }
        });
    }

    public static void sync(Context ctx, boolean enabled) {
        Intent i = new Intent(ctx, AuraOverlayService.class);
        if (enabled) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(ctx)) {
                return;
            }
            ctx.startService(i);
        } else {
            expanded = false;
            ctx.stopService(i);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
            stopSelf();
            return;
        }
        instance = this;
        expanded = false;
        TvControlServer.start(getApplicationContext());
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        overlayWeb = new WebView(this);
        overlayWeb.setBackgroundColor(Color.TRANSPARENT);
        overlayWeb.setLayerType(WebView.LAYER_TYPE_HARDWARE, null);
        WebSettings ws = overlayWeb.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccessFromFileURLs(true);
        ws.setAllowUniversalAccessFromFileURLs(true);
        overlayWeb.addJavascriptInterface(new AuraJsBridge(this), "AuraNative");

        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT
        );
        lp.gravity = Gravity.TOP | Gravity.START;
        wm.addView(overlayWeb, lp);
        overlayWeb.loadUrl("file:///android_asset/stage.html?overlay=1");
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        instance = null;
        expanded = false;
        if (wm != null && overlayWeb != null) {
            try {
                wm.removeView(overlayWeb);
                overlayWeb.destroy();
            } catch (Exception ignored) {}
            overlayWeb = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
