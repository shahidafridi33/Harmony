import fs from 'node:fs';
import path from 'node:path';

const androidDir = path.resolve('android');
if (!fs.existsSync(androidDir)) {
  console.error('Android project folder not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1. Ensure required Android permissions & Android 11+ speech/TTS queries exist in AndroidManifest.xml
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  let modified = false;

  const requiredPermissions = [
    'android.permission.INTERNET',
    'android.permission.RECORD_AUDIO',
    'android.permission.MODIFY_AUDIO_SETTINGS',
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.ACCESS_COARSE_LOCATION',
    'android.permission.VIBRATE',
  ];

  const missingTags = requiredPermissions
    .filter((perm) => !manifest.includes(perm))
    .map((perm) => `    <uses-permission android:name="${perm}" />`);

  if (missingTags.length > 0) {
    manifest = manifest.replace(
      '</manifest>',
      `${missingTags.join('\n')}\n</manifest>`
    );
    modified = true;
    console.log(`Added ${missingTags.length} permissions to AndroidManifest.xml`);
  }

  // Android 11+ (API 30+) requires <queries> to bind to system SpeechRecognizer & TTS services
  if (!manifest.includes('android.speech.RecognitionService')) {
    const queriesBlock = `    <queries>
        <intent>
            <action android:name="android.speech.RecognitionService" />
        </intent>
        <intent>
            <action android:name="android.intent.action.TTS_SERVICE" />
        </intent>
    </queries>\n`;
    manifest = manifest.replace('</manifest>', `${queriesBlock}</manifest>`);
    modified = true;
    console.log('Added Android 11+ Speech & TTS <queries> to AndroidManifest.xml');
  }

  if (modified) {
    fs.writeFileSync(manifestPath, manifest, 'utf8');
  }
}

// 2. Copy HARMONY icons into Android mipmap resources
const icon512 = path.resolve('public/pwa-512x512.png');
const icon192 = path.resolve('public/pwa-192x192.png');
const maskable512 = path.resolve('public/pwa-maskable-512x512.png');
const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');

if (fs.existsSync(resDir) && fs.existsSync(icon512)) {
  const mipmapDirs = [
    'mipmap-mdpi',
    'mipmap-hdpi',
    'mipmap-xhdpi',
    'mipmap-xxhdpi',
    'mipmap-xxxhdpi',
  ];

  for (const dir of mipmapDirs) {
    const targetDir = path.join(resDir, dir);
    if (!fs.existsSync(targetDir)) continue;
    const srcRegular = dir === 'mipmap-mdpi' || dir === 'mipmap-hdpi' ? icon192 : icon512;
    const srcForeground = fs.existsSync(maskable512) ? maskable512 : icon512;

    fs.copyFileSync(srcRegular, path.join(targetDir, 'ic_launcher.png'));
    fs.copyFileSync(srcRegular, path.join(targetDir, 'ic_launcher_round.png'));
    fs.copyFileSync(srcForeground, path.join(targetDir, 'ic_launcher_foreground.png'));
  }

  // Update adaptive icon background color to HARMONY primary blue (#2563EB)
  const bgValuesPath = path.join(resDir, 'values', 'ic_launcher_background.xml');
  if (fs.existsSync(bgValuesPath)) {
    fs.writeFileSync(
      bgValuesPath,
      `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#2563EB</color>\n</resources>\n`,
      'utf8'
    );
  }
  console.log('Applied HARMONY launcher icons to Android mipmap directories');
}

// 3. Configure MainActivity.java with runtime permissions + Native Android SpeechRecognizer & TTS bridge
const mainActivityPath = path.join(
  androidDir,
  'app',
  'src',
  'main',
  'java',
  'com',
  'harmony',
  'smarthome',
  'MainActivity.java'
);

if (fs.existsSync(mainActivityPath)) {
  const enhancedMainActivity = `package com.harmony.smarthome;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final int PERMISSION_REQUEST_CODE = 1001;
    private static final int MIC_PERMISSION_REQUEST_CODE = 1002;
    private static final int SPEECH_ACTIVITY_REQUEST_CODE = 1003;

    private SpeechRecognizer speechRecognizer;
    private TextToSpeech textToSpeech;
    private boolean ttsReady = false;
    private boolean pendingVoiceStart = false;
    private boolean intentionallyStopped = false;

    @Override
    protected void load() {
        WebView webView = findViewById(com.getcapacitor.android.R.id.webview);
        if (webView != null) {
            webView.addJavascriptInterface(new HarmonyNativeVoiceBridge(), "HarmonyNativeVoice");
        }
        super.load();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        textToSpeech = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                int langRes = textToSpeech.setLanguage(Locale.US);
                ttsReady = langRes != TextToSpeech.LANG_MISSING_DATA && langRes != TextToSpeech.LANG_NOT_SUPPORTED;
            }
        });

        requestRuntimePermissions();
    }

    private void requestRuntimePermissions() {
        String[] permissions = new String[] {
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION
        };
        List<String> needed = new ArrayList<>();
        for (String perm : permissions) {
            if (ContextCompat.checkSelfPermission(this, perm) != PackageManager.PERMISSION_GRANTED) {
                needed.add(perm);
            }
        }
        if (!needed.isEmpty()) {
            ActivityCompat.requestPermissions(this, needed.toArray(new String[0]), PERMISSION_REQUEST_CODE);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == MIC_PERMISSION_REQUEST_CODE && pendingVoiceStart) {
            pendingVoiceStart = false;
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted) {
                startNativeSpeechRecognizer();
            } else {
                dispatchVoiceEvent("error", "not-allowed");
                dispatchVoiceEvent("end", "");
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == SPEECH_ACTIVITY_REQUEST_CODE) {
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> results = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (results != null && !results.isEmpty() && results.get(0) != null && !results.get(0).trim().isEmpty()) {
                    dispatchVoiceEvent("result", results.get(0).trim());
                } else {
                    dispatchVoiceEvent("error", "no-speech");
                }
            } else {
                dispatchVoiceEvent("error", "no-speech");
            }
            dispatchVoiceEvent("end", "");
        }
    }

    private void dispatchVoiceEvent(String type, String payload) {
        runOnUiThread(() -> {
            if (this.bridge == null || this.bridge.getWebView() == null) return;
            WebView webView = this.bridge.getWebView();
            String safeType = JSONObject.quote(type != null ? type : "");
            String safePayload = JSONObject.quote(payload != null ? payload : "");
            String js = "window.__onHarmonyNativeVoice && window.__onHarmonyNativeVoice(" + safeType + ", " + safePayload + ");";
            webView.evaluateJavascript(js, null);
        });
    }

    private void destroySpeechRecognizer() {
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
                speechRecognizer.destroy();
            } catch (Exception ignored) {
            }
            speechRecognizer = null;
        }
    }

    private void startNativeSpeechRecognizer() {
        runOnUiThread(() -> {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                pendingVoiceStart = true;
                ActivityCompat.requestPermissions(
                    this,
                    new String[] { Manifest.permission.RECORD_AUDIO },
                    MIC_PERMISSION_REQUEST_CODE
                );
                return;
            }

            // Stop any active TTS so the microphone doesn't hear the assistant speaking
            if (textToSpeech != null) {
                try {
                    textToSpeech.stop();
                } catch (Exception ignored) {
                }
            }

            intentionallyStopped = false;
            destroySpeechRecognizer();

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag());
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());

            if (SpeechRecognizer.isRecognitionAvailable(this)) {
                try {
                    speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
                    speechRecognizer.setRecognitionListener(new RecognitionListener() {
                        @Override
                        public void onReadyForSpeech(Bundle params) {
                            dispatchVoiceEvent("start", "");
                        }

                        @Override
                        public void onBeginningOfSpeech() {
                            // Speech input started
                        }

                        @Override
                        public void onRmsChanged(float rmsdB) {
                            int normalized = Math.max(0, Math.min(100, Math.round((rmsdB + 2.0f) * 8.5f)));
                            dispatchVoiceEvent("volume", String.valueOf(normalized));
                        }

                        @Override
                        public void onBufferReceived(byte[] buffer) {
                        }

                        @Override
                        public void onEndOfSpeech() {
                            dispatchVoiceEvent("volume", "0");
                        }

                        @Override
                        public void onError(int error) {
                            if (intentionallyStopped && (error == SpeechRecognizer.ERROR_CLIENT || error == SpeechRecognizer.ERROR_NO_MATCH)) {
                                dispatchVoiceEvent("end", "");
                                return;
                            }
                            String errorCode;
                            switch (error) {
                                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                                    errorCode = "not-allowed";
                                    break;
                                case SpeechRecognizer.ERROR_NO_MATCH:
                                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                                    errorCode = "no-speech";
                                    break;
                                case SpeechRecognizer.ERROR_NETWORK:
                                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                                    errorCode = "network";
                                    break;
                                case SpeechRecognizer.ERROR_AUDIO:
                                    errorCode = "audio-capture";
                                    break;
                                case SpeechRecognizer.ERROR_CLIENT:
                                    errorCode = "aborted";
                                    break;
                                default:
                                    errorCode = "unavailable";
                                    break;
                            }
                            dispatchVoiceEvent("error", errorCode);
                            dispatchVoiceEvent("end", "");
                        }

                        @Override
                        public void onResults(Bundle results) {
                            ArrayList<String> matches = results != null
                                ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                : null;
                            if (matches != null && !matches.isEmpty() && matches.get(0) != null && !matches.get(0).trim().isEmpty()) {
                                dispatchVoiceEvent("result", matches.get(0).trim());
                            } else {
                                dispatchVoiceEvent("error", "no-speech");
                            }
                            dispatchVoiceEvent("end", "");
                        }

                        @Override
                        public void onPartialResults(Bundle partialResults) {
                            ArrayList<String> matches = partialResults != null
                                ? partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                : null;
                            if (matches != null && !matches.isEmpty() && matches.get(0) != null && !matches.get(0).trim().isEmpty()) {
                                dispatchVoiceEvent("partial", matches.get(0).trim());
                            }
                        }

                        @Override
                        public void onEvent(int eventType, Bundle params) {
                        }
                    });
                    speechRecognizer.startListening(intent);
                    dispatchVoiceEvent("start", "");
                    return;
                } catch (Exception ignored) {
                    destroySpeechRecognizer();
                }
            }

            // Fallback to system Speech Recognizer activity dialog if inline service isn't available
            try {
                intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak your HARMONY command");
                dispatchVoiceEvent("start", "");
                startActivityForResult(intent, SPEECH_ACTIVITY_REQUEST_CODE);
            } catch (ActivityNotFoundException ex) {
                dispatchVoiceEvent("error", "unavailable");
                dispatchVoiceEvent("end", "");
            }
        });
    }

    @Override
    public void onDestroy() {
        destroySpeechRecognizer();
        if (textToSpeech != null) {
            try {
                textToSpeech.stop();
                textToSpeech.shutdown();
            } catch (Exception ignored) {
            }
            textToSpeech = null;
        }
        super.onDestroy();
    }

    public class HarmonyNativeVoiceBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public void startListening() {
            startNativeSpeechRecognizer();
        }

        @JavascriptInterface
        public void stopListening() {
            runOnUiThread(() -> {
                if (speechRecognizer != null) {
                    try {
                        speechRecognizer.stopListening();
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void cancelListening() {
            runOnUiThread(() -> {
                intentionallyStopped = true;
                destroySpeechRecognizer();
            });
        }

        @JavascriptInterface
        public void speak(String text, float rate) {
            runOnUiThread(() -> {
                if (ttsReady && textToSpeech != null && text != null && !text.trim().isEmpty()) {
                    try {
                        float clampedRate = Math.max(0.5f, Math.min(1.5f, rate));
                        textToSpeech.setSpeechRate(clampedRate);
                        textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, null, "harmony_tts");
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void stopSpeaking() {
            runOnUiThread(() -> {
                if (textToSpeech != null) {
                    try {
                        textToSpeech.stop();
                    } catch (Exception ignored) {
                    }
                }
            });
        }
    }
}
`;
  fs.writeFileSync(mainActivityPath, enhancedMainActivity, 'utf8');
  console.log('Configured MainActivity.java with native Android SpeechRecognizer & TTS bridge');
}
