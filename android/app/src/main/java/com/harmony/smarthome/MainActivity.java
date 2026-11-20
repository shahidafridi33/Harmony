package com.harmony.smarthome;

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
