package com.aura.tv;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;

/**
 * Standalone aura kpd TV Activity (TCL Android TV 11+).
 * Works 100% independently using on-TV MediaSession + LRCLIB + Translation,
 * AND runs Aura Connect HTTP Server (:3848) so your laptop can control the TV live!
 */
public class MainActivity extends Activity {
    private static volatile MainActivity activeInstance;
    private WebView webView;

    public static void closeIfRunning() {
        MainActivity inst = activeInstance;
        if (inst != null) {
            inst.runOnUiThread(() -> {
                try {
                    inst.moveTaskToBack(true);
                    inst.finish();
                } catch (Exception ignored) {}
            });
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        activeInstance = this;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemUi();

        // Start Aura Connect control server on port 3848 (for Laptop "Connect to a Device")
        TvControlServer.start(getApplicationContext());

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#050508"));
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccessFromFileURLs(true);
        ws.setAllowUniversalAccessFromFileURLs(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        webView.setWebViewClient(new WebViewClient());
        webView.addJavascriptInterface(new AuraJsBridge(this), "AuraNative");

        setContentView(webView);
        webView.loadUrl("file:///android_asset/stage.html");
        webView.requestFocus();
    }

    @Override
    protected void onResume() {
        super.onResume();
        // NEVER run Floating Overlay and Fullscreen Stage at the same time (prevents Android TV GPU lag!)
        AuraOverlayService.sync(this, false);
    }

    @Override
    protected void onPause() {
        super.onPause();
        JSONObject s = TvSettingsStore.load(this);
        if (s.optBoolean("floatingOverlay", false)) {
            AuraOverlayService.sync(this, true);
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            int code = event.getKeyCode();
            if (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER || code == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE) {
                webView.evaluateJavascript("window.onTvKey && window.onTvKey('OK')", null);
                return true;
            } else if (code == KeyEvent.KEYCODE_DPAD_RIGHT || code == KeyEvent.KEYCODE_MEDIA_NEXT) {
                webView.evaluateJavascript("window.onTvKey && window.onTvKey('RIGHT')", null);
                return true;
            } else if (code == KeyEvent.KEYCODE_DPAD_LEFT || code == KeyEvent.KEYCODE_MEDIA_PREVIOUS) {
                webView.evaluateJavascript("window.onTvKey && window.onTvKey('LEFT')", null);
                return true;
            } else if (code == KeyEvent.KEYCODE_DPAD_UP) {
                webView.evaluateJavascript("window.onTvKey && window.onTvKey('UP')", null);
                return true;
            } else if (code == KeyEvent.KEYCODE_DPAD_DOWN) {
                webView.evaluateJavascript("window.onTvKey && window.onTvKey('DOWN')", null);
                return true;
            } else if (code == KeyEvent.KEYCODE_MENU) {
                webView.evaluateJavascript("window.onTvKey && window.onTvKey('MENU')", null);
                return true;
            } else if (code == KeyEvent.KEYCODE_BACK) {
                webView.evaluateJavascript("window.onTvKey && window.onTvKey('BACK')", val -> {
                    if ("\"exit\"".equals(val)) {
                        runOnUiThread(this::finish);
                    }
                });
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    protected void onDestroy() {
        if (activeInstance == this) activeInstance = null;
        super.onDestroy();
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        );
    }
}
