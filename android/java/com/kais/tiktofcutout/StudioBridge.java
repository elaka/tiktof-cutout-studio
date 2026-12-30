package com.kais.tiktofcutout;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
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
    private static final String[] TIKTOK_PACKAGES = {
        "com.zhiliaoapp.musically",
        "com.ss.android.ugc.trill",
        "com.zhiliaoapp.musically.go"
    };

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
    public void copyText(final String text) {
        if (text == null) return;
        activity.runOnUiThread(() -> {
            try {
                ClipboardManager cm = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) {
                    cm.setPrimaryClip(ClipData.newPlainText("TikTof Caption", text));
                }
            } catch (Throwable ignored) {
            }
        });
    }

    @JavascriptInterface
    public String getAppInfo() {
        return "com.kais.tiktofcutout v257.0.0 · Android API " + Build.VERSION.SDK_INT;
    }

    private Uri writeMediaBytes(byte[] bytes, String safeName, String safeMime) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                Uri collection;
                String relDir;
                if (safeMime.startsWith("video/")) {
                    collection = MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
                    relDir = Environment.DIRECTORY_MOVIES + "/TikTofCutOut";
                } else if (safeMime.startsWith("image/")) {
                    collection = MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                    relDir = Environment.DIRECTORY_PICTURES + "/TikTofCutOut";
                } else {
                    collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                    relDir = Environment.DIRECTORY_DOWNLOADS + "/TikTofCutOut";
                }
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
                values.put(MediaStore.MediaColumns.MIME_TYPE, safeMime);
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, relDir);
                Uri uri = activity.getContentResolver().insert(collection, values);
                if (uri != null) {
                    try (OutputStream os = activity.getContentResolver().openOutputStream(uri)) {
                        if (os != null) {
                            os.write(bytes);
                            os.flush();
                        }
                    }
                    return uri;
                }
            }
            File dir = activity.getExternalFilesDir(
                safeMime.startsWith("video/") ? Environment.DIRECTORY_MOVIES :
                safeMime.startsWith("image/") ? Environment.DIRECTORY_PICTURES :
                Environment.DIRECTORY_DOWNLOADS
            );
            if (dir != null) {
                if (!dir.exists()) dir.mkdirs();
                File out = new File(dir, safeName);
                try (FileOutputStream fos = new FileOutputStream(out)) {
                    fos.write(bytes);
                    fos.flush();
                }
                return Uri.fromFile(out);
            }
        } catch (Throwable err) {
            showToast("Save error: " + err.getMessage());
        }
        return null;
    }

    private byte[] decodeData(String dataUrlOrBase64) {
        String raw = dataUrlOrBase64;
        int comma = raw.indexOf(',');
        if (comma >= 0) {
            raw = raw.substring(comma + 1);
        }
        return Base64.decode(raw, Base64.DEFAULT);
    }

    private String findInstalledTikTokPackage() {
        PackageManager pm = activity.getPackageManager();
        for (String pkg : TIKTOK_PACKAGES) {
            try {
                pm.getPackageInfo(pkg, 0);
                return pkg;
            } catch (Throwable ignored) {
            }
        }
        return null;
    }

    @JavascriptInterface
    public boolean saveBase64File(final String dataUrlOrBase64, final String fileName, final String mimeType) {
        if (dataUrlOrBase64 == null || dataUrlOrBase64.isEmpty()) return false;
        try {
            byte[] bytes = decodeData(dataUrlOrBase64);
            String safeName = (fileName == null || fileName.isEmpty()) ? ("tiktof-" + System.currentTimeMillis() + ".bin") : fileName;
            String safeMime = (mimeType == null || mimeType.isEmpty()) ? "application/octet-stream" : mimeType;
            Uri uri = writeMediaBytes(bytes, safeName, safeMime);
            if (uri != null) {
                String loc = safeMime.startsWith("video/") ? "Movies/TikTofCutOut/" :
                             safeMime.startsWith("image/") ? "Pictures/TikTofCutOut/" :
                             "Downloads/TikTofCutOut/";
                showToast("Saved to " + loc + safeName);
                return true;
            }
        } catch (Throwable err) {
            showToast("Save error: " + err.getMessage());
        }
        return false;
    }

    @JavascriptInterface
    public boolean shareToTikTok(final String dataUrlOrBase64, final String fileName, final String mimeType, final String captionText) {
        if (dataUrlOrBase64 == null || dataUrlOrBase64.isEmpty()) return false;
        try {
            if (captionText != null && !captionText.trim().isEmpty()) {
                copyText(captionText.trim());
            }
            byte[] bytes = decodeData(dataUrlOrBase64);
            String safeName = (fileName == null || fileName.isEmpty()) ? ("tiktof-" + System.currentTimeMillis() + ".mp4") : fileName;
            String safeMime = (mimeType == null || mimeType.isEmpty()) ? "video/mp4" : mimeType;
            final Uri uri = writeMediaBytes(bytes, safeName, safeMime);
            if (uri == null) return false;

            activity.runOnUiThread(() -> {
                String foundPkg = findInstalledTikTokPackage();
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType(safeMime);
                send.putExtra(Intent.EXTRA_STREAM, uri);
                if (captionText != null && !captionText.trim().isEmpty()) {
                    send.putExtra(Intent.EXTRA_TEXT, captionText.trim());
                }
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                if (foundPkg != null) {
                    try {
                        send.setPackage(foundPkg);
                        activity.startActivity(send);
                        Toast.makeText(activity, "Caption copied! Paste in TikTok", Toast.LENGTH_LONG).show();
                        return;
                    } catch (Throwable ignored) {
                        send.setPackage(null);
                    }
                }
                try {
                    Intent chooser = Intent.createChooser(send, "Share to TikTok / Reels / Shorts");
                    chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    activity.startActivity(chooser);
                    Toast.makeText(activity, "Caption copied! Pick TikTok to post", Toast.LENGTH_LONG).show();
                } catch (Throwable err) {
                    Toast.makeText(activity, "Share failed: " + err.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
            return true;
        } catch (Throwable err) {
            showToast("Share error: " + err.getMessage());
        }
        return false;
    }

    @JavascriptInterface
    public void shareAppLink(final String url, final String message) {
        activity.runOnUiThread(() -> {
            try {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                String body = ((message == null || message.trim().isEmpty()) ? "Try TikTof × CutOut AI Studio v257.0" : message.trim())
                    + "\n" + (url == null ? "" : url.trim());
                send.putExtra(Intent.EXTRA_TEXT, body.trim());
                activity.startActivity(Intent.createChooser(send, "Share TikTof CutOut Studio"));
            } catch (Throwable err) {
                Toast.makeText(activity, "Share link error: " + err.getMessage(), Toast.LENGTH_SHORT).show();
            }
        });
    }

    @JavascriptInterface
    public void openExternalUrl(final String url) {
        if (url == null) return;
        final String trimmed = url.trim();
        if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) return;
        activity.runOnUiThread(() -> {
            try {
                Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse(trimmed));
                activity.startActivity(view);
            } catch (Throwable err) {
                Toast.makeText(activity, "Cannot open URL: " + err.getMessage(), Toast.LENGTH_SHORT).show();
            }
        });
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
