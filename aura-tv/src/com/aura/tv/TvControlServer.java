package com.aura.tv;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

/**
 * Aura Connect HTTP Control Server (runs directly on your TCL TV on port 3848).
 * Lets your laptop Aura Studio or phone discover your TCL TV on the same Wi-Fi,
 * see what's playing on the TV, control TV Glow/Lyrics/Overlay settings live,
 * and control TV playback!
 */
public class TvControlServer {
    public static final int PORT = 3848;
    private static ServerSocket serverSocket;
    private static volatile boolean running = false;

    public static synchronized void start(Context appCtx) {
        if (running) return;
        running = true;
        new Thread(() -> {
            try {
                serverSocket = new ServerSocket(PORT);
                while (running) {
                    Socket client = serverSocket.accept();
                    new Thread(() -> handleClient(appCtx, client)).start();
                }
            } catch (Exception ignored) {
                running = false;
            }
        }, "AuraConnectServer").start();
    }

    private static void handleClient(Context ctx, Socket socket) {
        try {
            socket.setSoTimeout(3000);
            BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            String requestLine = reader.readLine();
            if (requestLine == null) { socket.close(); return; }
            String[] parts = requestLine.split(" ");
            String method = parts.length > 0 ? parts[0] : "GET";
            String path = parts.length > 1 ? parts[1] : "/";

            int contentLength = 0;
            String line;
            while ((line = reader.readLine()) != null && !line.isEmpty()) {
                if (line.toLowerCase().startsWith("content-length:")) {
                    contentLength = Integer.parseInt(line.substring(15).trim());
                }
            }

            String body = "";
            if (contentLength > 0 && contentLength < 65536) {
                char[] buf = new char[contentLength];
                int read = reader.read(buf, 0, contentLength);
                if (read > 0) body = new String(buf, 0, read);
            }

            if ("OPTIONS".equals(method)) {
                sendJson(socket, 200, "{}");
                return;
            }

            if (path.startsWith("/api/tv/status")) {
                JSONObject res = new JSONObject();
                res.put("app", "aura-kpd-tv");
                res.put("version", "4.1.0");
                res.put("deviceName", Build.MANUFACTURER + " " + Build.MODEL);
                res.put("settings", TvSettingsStore.load(ctx));
                JSONObject track = AuraMediaListenerService.pollActiveMedia(ctx);
                if (track != null) res.put("track", track);
                sendJson(socket, 200, res.toString());
                return;
            }

            if (path.startsWith("/api/tv/settings") && "POST".equals(method)) {
                JSONObject patch = new JSONObject(body.isEmpty() ? "{}" : body);
                JSONObject updated = TvSettingsStore.update(ctx, patch);
                // Apply Floating Overlay toggle immediately
                if (patch.has("floatingOverlay")) {
                    AuraOverlayService.sync(ctx, updated.optBoolean("floatingOverlay", false));
                }
                sendJson(socket, 200, updated.toString());
                return;
            }

            if (path.startsWith("/api/tv/command") && "POST".equals(method)) {
                JSONObject cmdObj = new JSONObject(body.isEmpty() ? "{}" : body);
                String type = cmdObj.optString("type", "");
                if ("playPause".equals(type) || "next".equals(type) || "previous".equals(type)) {
                    AuraMediaListenerService.sendCommand(type);
                } else if ("powerOff".equals(type)) {
                    AuraJsBridge.powerOffAll(ctx);
                } else if ("openStage".equals(type)) {
                    Intent i = new Intent(ctx, MainActivity.class);
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                    ctx.startActivity(i);
                }
                sendJson(socket, 200, "{\"ok\":true}");
                return;
            }

            sendJson(socket, 200, "{\"app\":\"aura-kpd-tv\"}");
        } catch (Exception ignored) {
        } finally {
            try { socket.close(); } catch (Exception ignored) {}
        }
    }

    private static void sendJson(Socket socket, int code, String json) throws Exception {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        String headers = "HTTP/1.1 " + code + " OK\r\n"
                + "Content-Type: application/json; charset=utf-8\r\n"
                + "Access-Control-Allow-Origin: *\r\n"
                + "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
                + "Access-Control-Allow-Headers: Content-Type\r\n"
                + "Content-Length: " + bytes.length + "\r\n"
                + "Connection: close\r\n\r\n";
        OutputStream os = socket.getOutputStream();
        os.write(headers.getBytes(StandardCharsets.UTF_8));
        os.write(bytes);
        os.flush();
    }
}
