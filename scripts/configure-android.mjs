import fs from 'node:fs';
import path from 'node:path';

const androidDir = path.resolve('android');
if (!fs.existsSync(androidDir)) {
  console.error('Android project folder not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1. Ensure required Android permissions exist in AndroidManifest.xml
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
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
    fs.writeFileSync(manifestPath, manifest, 'utf8');
    console.log(`Added ${missingTags.length} permissions to AndroidManifest.xml`);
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

// 3. Configure MainActivity.java to grant WebView microphone & location permissions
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
import android.content.pm.PackageManager;
import android.os.Bundle;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final int PERMISSION_REQUEST_CODE = 1001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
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
}
`;
  fs.writeFileSync(mainActivityPath, enhancedMainActivity, 'utf8');
  console.log('Configured MainActivity.java for Android runtime mic & GPS permissions');
}
