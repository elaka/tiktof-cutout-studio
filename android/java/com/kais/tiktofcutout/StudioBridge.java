package com.kais.tiktofcutout;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.Locale;

public class StudioBridge {
    private final Activity activity;
    private TextToSpeech tts;
    private boolean ttsReady = false;

    public StudioBridge(Activity activity) {
        this.activity = activity;
        try {
            this.tts = new TextToSpeech(activity.getApplicationContext(), status -> {
                if (status == TextToSpeech.SUCCESS) {
                    int r = tts.setLanguage(Locale.US);
                    ttsReady = (r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED);
                }
            });
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void vibrate(int ms) {
        try {
            Vibrator v = (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            long dur = Math.max(8, Math.min(200, ms));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                v.vibrate(dur);
            }
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void speak(final String text) {
        if (text == null || text.trim().isEmpty()) return;
        activity.runOnUiThread(() -> {
            try {
                if (tts != null && ttsReady) {
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "tiktof_tts");
                } else {
                    Toast.makeText(activity, "TTS engine warming up...", Toast.LENGTH_SHORT).show();
                }
            } catch (Throwable ignored) {
            }
        });
    }

    @JavascriptInterface
    public String getAppInfo() {
        return "com.kais.tiktofcutout v256.0.0 · Android API " + Build.VERSION.SDK_INT;
    }

    @JavascriptInterface
    public boolean saveBase64File(final String dataUrlOrBase64, final String fileName, final String mimeType) {
        if (dataUrlOrBase64 == null || dataUrlOrBase64.isEmpty()) return false;
        try {
            String raw = dataUrlOrBase64;
            int comma = raw.indexOf(',');
            if (comma >= 0) {
                raw = raw.substring(comma + 1);
            }
            byte[] bytes = Base64.decode(raw, Base64.DEFAULT);
            String safeName = (fileName == null || fileName.isEmpty()) ? ("tiktof-" + System.currentTimeMillis() + ".bin") : fileName;
            String safeMime = (mimeType == null || mimeType.isEmpty()) ? "application/octet-stream" : mimeType;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/TikTofCutOut");
                Uri uri = activity.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri != null) {
                    try (OutputStream os = activity.getContentResolver().openOutputStream(uri)) {
                        if (os != null) {
                            os.write(bytes);
                            os.flush();
                        }
                    }
                    showToast("Saved to Downloads/TikTofCutOut/" + safeName);
                    return true;
                }
            }
            File dir = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (dir != null) {
                if (!dir.exists()) dir.mkdirs();
                File out = new File(dir, safeName);
                try (FileOutputStream fos = new FileOutputStream(out)) {
                    fos.write(bytes);
                    fos.flush();
                }
                showToast("Saved: " + out.getName());
                return true;
            }
        } catch (Throwable err) {
            showToast("Save error: " + err.getMessage());
        }
        return false;
    }

    private void showToast(final String msg) {
        activity.runOnUiThread(() -> Toast.makeText(activity, msg, Toast.LENGTH_LONG).show());
    }

    public void shutdown() {
        try {
            if (tts != null) {
                tts.stop();
                tts.shutdown();
            }
        } catch (Throwable ignored) {
        }
    }
}
