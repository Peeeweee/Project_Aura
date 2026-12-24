package com.aura.tv;

import android.accessibilityservice.AccessibilityService;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.accessibility.AccessibilityEvent;

/**
 * Spatial TV Remote Gesture Service for Floating TV Dynamic Island:
 * - Normal quick taps of UP work 100% normally in Spotify TV, YouTube TV, and TV Settings.
 * - Holding UP (▲) for 450ms reaches up into the top Dynamic Island and expands it!
 * - Pressing DOWN (▼) or BACK drops right back down to your TV app.
 */
public class AuraRemoteKeyService extends AccessibilityService {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean upTriggered = false;
    private Runnable upHoldRunnable = null;

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {}

    @Override
    public void onInterrupt() {}

    @Override
    protected boolean onKeyEvent(KeyEvent event) {
        if (!AuraOverlayService.isRunning()) return false;

        int code = event.getKeyCode();
        int action = event.getAction();

        // While TV Dynamic Island is expanded, route D-Pad keys to it; DOWN/BACK drops back into the TV app
        if (AuraOverlayService.isExpanded()) {
            if (action == KeyEvent.ACTION_DOWN) {
                if (code == KeyEvent.KEYCODE_BACK || code == KeyEvent.KEYCODE_DPAD_DOWN) {
                    AuraOverlayService.setIslandExpanded(false);
                } else if (code == KeyEvent.KEYCODE_DPAD_LEFT) {
                    AuraOverlayService.sendIslandKey("LEFT");
                } else if (code == KeyEvent.KEYCODE_DPAD_RIGHT) {
                    AuraOverlayService.sendIslandKey("RIGHT");
                } else if (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER) {
                    AuraOverlayService.sendIslandKey("OK");
                }
            }
            return true;
        }

        // Hold UP (▲) for 450ms anywhere on the TV to reach up and expand the Dynamic Island!
        if (code == KeyEvent.KEYCODE_DPAD_UP) {
            if (action == KeyEvent.ACTION_DOWN) {
                if (event.getRepeatCount() == 0) {
                    upTriggered = false;
                    if (upHoldRunnable != null) handler.removeCallbacks(upHoldRunnable);
                    upHoldRunnable = () -> {
                        upTriggered = true;
                        AuraOverlayService.setIslandExpanded(true);
                    };
                    handler.postDelayed(upHoldRunnable, 450);
                }
                // Let the initial quick UP tap pass through normally; consume only after hold triggers
                return upTriggered;
            } else if (action == KeyEvent.ACTION_UP) {
                if (upHoldRunnable != null) {
                    handler.removeCallbacks(upHoldRunnable);
                    upHoldRunnable = null;
                }
                boolean consumed = upTriggered;
                upTriggered = false;
                return consumed;
            }
        }

        return false;
    }
}
