export interface FlutterProjectFile {
  path: string;
  language: 'yaml' | 'xml' | 'gradle' | 'kotlin' | 'dart' | 'markdown' | 'properties' | 'svg';
  category:
    | 'Configuration'
    | 'Android Native'
    | 'Services & Engine'
    | 'UI Screens'
    | 'Play Store Release'
    | 'Testing & Guide';
  description: string;
  content: string;
}

export const FLUTTER_CONFIG_FILES: FlutterProjectFile[] = [
  {
    path: 'pubspec.yaml',
    language: 'yaml',
    category: 'Configuration',
    description: 'Production Flutter dependencies for CSV parsing, styled single-sheet Excel OOXML export, A4 PDF generation, preview, and sharing.',
    content: `name: csv_converter_pro
description: Offline CSV to professionally formatted single-sheet Excel (.xlsx) and A4 Landscape PDF (.pdf) converter for Android.
publish_to: 'none'
version: 1.0.0+1

environment:
  sdk: '>=3.4.0 <4.0.0'

dependencies:
  flutter:
    sdk: flutter
  # File picking from Android storage (Storage Access Framework)
  file_picker: ^8.1.4
  # Reliable RFC-4180 CSV parser supporting custom delimiters & large datasets
  csv: ^6.0.0
  # ZIP archive builder for high-speed, styled single-sheet OpenXML (.xlsx) generation
  archive: ^3.6.1
  # PDF generation with A4 Landscape MultiPage tables & repeated headers
  pdf: ^3.11.1
  # Native PDF preview, zoom, and print/save controls
  printing: ^5.13.4
  # Native Android share sheet for .xlsx and .pdf files
  share_plus: ^10.1.2
  # App cache / temp paths
  path_provider: ^2.1.5
  # Internationalization / number & date formatting
  intl: ^0.19.0
  # Legacy runtime storage permission (Android 9 / API <= 28 only)
  permission_handler: ^11.3.1
  # Clean icons
  cupertino_icons: ^1.0.8

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^4.0.0

flutter:
  uses-material-design: true
`,
  },
  {
    path: '.gitignore',
    language: 'properties',
    category: 'Configuration',
    description: 'Protects private signing keystores and key.properties passwords from ever being committed to Git.',
    content: `# Build & tooling
/build/
/.dart_tool/
/.packages
.flutter-plugins
.flutter-plugins-dependencies
.pub-cache/
.pub/

# Android signing secrets — NEVER commit these to Git!
android/key.properties
**/*.jks
**/*.keystore

# IDE files
.idea/
.vscode/
*.iml
`,
  },
  {
    path: 'android/gradle.properties',
    language: 'properties',
    category: 'Configuration',
    description: 'Gradle JVM memory and AndroidX configuration for clean R8 release App Bundle (.aab) builds.',
    content: `org.gradle.jvmargs=-Xmx4G -XX:MaxMetaspaceSize=2G -XX:+HeapDumpOnOutOfMemoryError -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=false
`,
  },
  {
    path: 'android/key.properties.example',
    language: 'properties',
    category: 'Play Store Release',
    description: 'Copy to android/key.properties and enter your upload keystore credentials before running flutter build appbundle --release.',
    content: `# Copy this file to android/key.properties (without .example)
# NEVER commit android/key.properties or your .jks keystore file to Git!
storePassword=REPLACE_WITH_YOUR_STORE_PASSWORD
keyPassword=REPLACE_WITH_YOUR_KEY_PASSWORD
keyAlias=upload
storeFile=/absolute/path/to/csv_converter_pro_upload.jks
`,
  },
  {
    path: 'android/app/proguard-rules.pro',
    language: 'properties',
    category: 'Play Store Release',
    description: 'R8 / ProGuard keep rules ensuring Flutter plugins, FileProvider, and MediaStore MethodChannel work properly in minified Play Store builds.',
    content: `# Flutter Engine wrapper
-keep class io.flutter.app.** { *; }
-keep class io.flutter.plugin.** { *; }
-keep class io.flutter.util.** { *; }
-keep class io.flutter.view.** { *; }
-keep class io.flutter.** { *; }
-keep class io.flutter.plugins.** { *; }

# Keep MainActivity and native MethodChannel handler
-keep class com.csvconverterpro.app.MainActivity { *; }

# Keep AndroidX FileProvider used by share_plus
-keep class androidx.core.content.FileProvider { *; }

# Suppress optional reflection warnings from PDF / file_picker dependencies
-dontwarn java.awt.**
-dontwarn javax.imageio.**
-dontwarn com.google.errorprone.annotations.**
`,
  },
  {
    path: 'android/app/build.gradle',
    language: 'gradle',
    category: 'Configuration',
    description: 'Play Store–ready Gradle config targeting SDK 35 with key.properties release signing, R8 shrinking, and native debug symbols.',
    content: `plugins {
    id "com.android.application"
    id "kotlin-android"
    id "dev.flutter.flutter-gradle-plugin"
}

// Load Play Store release signing credentials from android/key.properties
def keystoreProperties = new Properties()
def keystorePropertiesFile = rootProject.file('key.properties')
def hasReleaseKeystore = keystorePropertiesFile.exists()
if (hasReleaseKeystore) {
    keystorePropertiesFile.withInputStream { keystoreProperties.load(it) }
}

android {
    namespace = "com.csvconverterpro.app"
    compileSdk = 35
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    defaultConfig {
        // Unique Play Store package name — cannot be changed after first publish
        applicationId = "com.csvconverterpro.app"
        minSdk = 23
        targetSdk = 35
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        multiDexEnabled = true
    }

    signingConfigs {
        if (hasReleaseKeystore) {
            release {
                keyAlias = keystoreProperties['keyAlias']
                keyPassword = keystoreProperties['keyPassword']
                storeFile = file(keystoreProperties['storeFile'])
                storePassword = keystoreProperties['storePassword']
            }
        }
    }

    buildTypes {
        release {
            // Uses your production upload keystore when android/key.properties exists.
            // Falls back to debug signing only for local smoke-testing before keystore setup.
            signingConfig = hasReleaseKeystore ? signingConfigs.release : signingConfigs.debug
            minifyEnabled = true
            shrinkResources = true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'

            ndk {
                // Eliminates Google Play Console warning about missing native debug symbols
                debugSymbolLevel = 'SYMBOL_TABLE'
            }
        }
    }

    bundle {
        language {
            enableSplit = true
        }
        density {
            enableSplit = true
        }
        abi {
            enableSplit = true
        }
    }
}

flutter {
    source = "../.."
}
`,
  },
  {
    path: 'android/app/src/main/AndroidManifest.xml',
    language: 'xml',
    category: 'Android Native',
    description: 'Play Policy–compliant AndroidManifest (AGP 8+ clean, API 35 scoped storage, no INTERNET, no MANAGE_EXTERNAL_STORAGE, privacy-safe backup disabled).',
    content: `<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Android 12 (API 32) and lower read access; Android 13+ uses SAF / file_picker without broad storage permission -->
    <uses-permission
        android:name="android.permission.READ_EXTERNAL_STORAGE"
        android:maxSdkVersion="32" />

    <!-- Android 9 (API 28) and lower write access to Downloads; Android 10+ uses MediaStore API -->
    <uses-permission
        android:name="android.permission.WRITE_EXTERNAL_STORAGE"
        android:maxSdkVersion="28" />

    <!-- Explicitly 100% offline: INTERNET permission is intentionally omitted -->
    <!-- No MANAGE_EXTERNAL_STORAGE or READ_MEDIA_* permissions: fully compliant with Google Play policy -->

    <application
        android:label="CSV Converter Pro"
        android:name="\${applicationName}"
        android:icon="@mipmap/ic_launcher"
        android:allowBackup="false"
        android:fullBackupContent="false"
        android:supportsRtl="true"
        android:largeHeap="true"
        android:enableOnBackInvokedCallback="true">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:theme="@style/LaunchTheme"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|smallestScreenSize|locale|layoutDirection|fontScale|screenLayout|density|uiMode"
            android:hardwareAccelerated="true"
            android:windowSoftInputMode="adjustResize">

            <meta-data
                android:name="io.flutter.embedding.android.NormalTheme"
                android:resource="@style/NormalTheme" />

            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- FileProvider for secure sharing of generated .xlsx and .pdf files -->
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>

        <meta-data
            android:name="flutterEmbedding"
            android:value="2" />
    </application>
</manifest>
`,
  },
  {
    path: 'android/app/src/main/res/xml/file_paths.xml',
    language: 'xml',
    category: 'Android Native',
    description: 'FileProvider shared cache paths required by share_plus on Android 7+.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <cache-path name="shared_cache" path="/" />
    <external-cache-path name="external_cache" path="/" />
    <files-path name="internal_files" path="/" />
</paths>
`,
  },
  {
    path: 'android/app/src/main/kotlin/com/csvconverterpro/app/MainActivity.kt',
    language: 'kotlin',
    category: 'Android Native',
    description: 'Native Kotlin MethodChannel saving .xlsx and .pdf directly into Android Downloads using MediaStore (API 29+).',
    content: `package com.csvconverterpro.app

import android.content.ContentValues
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.io.FileOutputStream

class MainActivity : FlutterActivity() {
    private val CHANNEL = "com.csvconverterpro.app/downloads"

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, CHANNEL)
            .setMethodCallHandler { call, result ->
                if (call.method == "saveToDownloads") {
                    val fileName = call.argument<String>("fileName")
                    val mimeType = call.argument<String>("mimeType") ?: "application/octet-stream"
                    val bytes = call.argument<ByteArray>("bytes")

                    if (fileName.isNullOrBlank() || bytes == null) {
                        result.error("INVALID_ARGS", "Missing fileName or bytes.", null)
                        return@setMethodCallHandler
                    }

                    try {
                        val savedLocation = saveFileToDownloads(fileName, mimeType, bytes)
                        result.success(savedLocation)
                    } catch (e: Exception) {
                        result.error("SAVE_FAILED", e.localizedMessage ?: "Failed to save file.", null)
                    }
                } else {
                    result.notImplemented()
                }
            }
    }

    private fun saveFileToDownloads(fileName: String, mimeType: String, bytes: ByteArray): String {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // Android 10–15+ Scoped Storage: MediaStore.Downloads (no WRITE_EXTERNAL_STORAGE required)
            val resolver = contentResolver
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                put(MediaStore.Downloads.MIME_TYPE, mimeType)
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/CSVConverterPro")
                put(MediaStore.Downloads.IS_PENDING, 1)
            }

            val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                ?: throw IllegalStateException("Unable to create MediaStore entry.")

            resolver.openOutputStream(uri)?.use { out ->
                out.write(bytes)
                out.flush()
            } ?: throw IllegalStateException("Unable to open output stream for Downloads.")

            values.clear()
            values.put(MediaStore.Downloads.IS_PENDING, 0)
            resolver.update(uri, values, null, null)

            return "Downloads/CSVConverterPro/$fileName"
        } else {
            // Android 9 (API 28) and lower
            val downloadsDir = File(
                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                "CSVConverterPro"
            )
            if (!downloadsDir.exists()) {
                downloadsDir.mkdirs()
            }
            var target = File(downloadsDir, fileName)
            var counter = 1
            val dot = fileName.lastIndexOf('.')
            val base = if (dot > 0) fileName.substring(0, dot) else fileName
            val ext = if (dot > 0) fileName.substring(dot) else ""
            while (target.exists()) {
                target = File(downloadsDir, "$base ($counter)$ext")
                counter++
            }
            FileOutputStream(target).use { out ->
                out.write(bytes)
                out.flush()
            }
            return target.absolutePath
        }
    }
}
`,
  },
  {
    path: 'assets/icon/app_icon.svg',
    language: 'svg',
    category: 'Play Store Release',
    description: 'Clean 512×512 scalable vector app icon — export as 512×512 PNG for Google Play Console and 1024×1024 PNG for flutter_launcher_icons.',
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="112" fill="#1E40AF"/>
  <rect x="96" y="104" width="320" height="304" rx="28" fill="#FFFFFF"/>
  <rect x="96" y="104" width="320" height="72" rx="28" fill="#1D4ED8"/>
  <rect x="96" y="148" width="320" height="28" fill="#1D4ED8"/>
  <!-- Grid cells -->
  <line x1="202" y1="176" x2="202" y2="408" stroke="#CBD5E1" stroke-width="10"/>
  <line x1="310" y1="176" x2="310" y2="408" stroke="#CBD5E1" stroke-width="10"/>
  <line x1="96" y1="252" x2="416" y2="252" stroke="#CBD5E1" stroke-width="10"/>
  <line x1="96" y1="330" x2="416" y2="330" stroke="#CBD5E1" stroke-width="10"/>
  <!-- Header accent bars -->
  <rect x="120" y="132" width="60" height="16" rx="8" fill="#FFFFFF" opacity="0.9"/>
  <rect x="224" y="132" width="64" height="16" rx="8" fill="#FFFFFF" opacity="0.9"/>
  <rect x="332" y="132" width="60" height="16" rx="8" fill="#FFFFFF" opacity="0.9"/>
  <!-- Highlighted numeric cells -->
  <rect x="120" y="204" width="58" height="20" rx="6" fill="#2563EB" opacity="0.22"/>
  <rect x="226" y="204" width="60" height="20" rx="6" fill="#2563EB" opacity="0.4"/>
  <rect x="334" y="204" width="58" height="20" rx="6" fill="#2563EB" opacity="0.22"/>
  <rect x="120" y="282" width="58" height="20" rx="6" fill="#2563EB" opacity="0.35"/>
  <rect x="226" y="282" width="60" height="20" rx="6" fill="#2563EB" opacity="0.22"/>
  <rect x="334" y="282" width="58" height="20" rx="6" fill="#2563EB" opacity="0.5"/>
  <rect x="120" y="360" width="58" height="20" rx="6" fill="#2563EB" opacity="0.2"/>
  <rect x="226" y="360" width="60" height="20" rx="6" fill="#2563EB" opacity="0.35"/>
  <rect x="334" y="360" width="58" height="20" rx="6" fill="#2563EB" opacity="0.25"/>
</svg>
`,
  },
  {
    path: 'PRIVACY_POLICY.md',
    language: 'markdown',
    category: 'Play Store Release',
    description: 'Google Play–compliant Privacy Policy template — host this URL on GitHub Pages or Google Sites and paste it into Play Console.',
    content: `# Privacy Policy — CSV Converter Pro

**Effective Date:** December 30, 2026
**Developer:** [Replace with your name or company name]
**Contact Email:** [Replace with your support email]

## 1. Overview
CSV Converter Pro ("the App") is an offline utility that converts CSV files stored on your Android device into formatted Excel (\`.xlsx\`) and PDF (\`.pdf\`) files. We respect your privacy and designed the App to operate **100% locally on your device**.

## 2. Data Collection & Transmission
- **No Internet Access:** The App does **not** request the Android \`INTERNET\` permission and cannot transmit your files or personal information to any server.
- **No Personal Data Collected:** We do not collect names, email addresses, location data, device identifiers, advertising IDs, analytics, or crash telemetry.
- **No Third-Party SDK Tracking:** The App does not include ad networks, analytics SDKs, or cloud storage trackers.

## 3. File & Storage Access
- **Reading CSV Files:** When you choose a CSV file, the App uses Android's built-in file picker (Storage Access Framework) to read **only** the file you explicitly select.
- **Saving Converted Files:** Converted \`.xlsx\` and \`.pdf\` files are saved locally into \`Downloads/CSVConverterPro/\` using Android's MediaStore API (or legacy Downloads folder on Android 9 and lower).
- **Sharing Files:** Sharing happens only when you tap **Share**, passing the temporary exported file to the Android app you select via Android's \`FileProvider\`.

## 4. Data Retention & Deletion
All CSV, Excel, and PDF files remain solely on your device under your control. You can delete them at any time via your device's Files app or by uninstalling the App.

## 5. Children's Privacy
Because the App collects no personal information from any user, it does not knowingly collect data from children under 13.

## 6. Changes to This Policy
If future versions introduce any new features affecting privacy, this document and the App's Google Play Data Safety section will be updated prior to release.

## 7. Contact
If you have questions about this Privacy Policy, please contact **[Replace with your support email]**.
`,
  },
  {
    path: 'PLAY_STORE_LISTING.md',
    language: 'markdown',
    category: 'Play Store Release',
    description: 'Ready-to-paste Google Play Console metadata: title, descriptions, Data Safety answers, Content Rating, and asset dimensions.',
    content: `# Google Play Console Listing Kit — CSV Converter Pro

## 1. Store Listing Copy

### App Name (17 / 30 chars)
\`CSV Converter Pro\`

### Short Description (75 / 80 chars)
\`Convert large CSV files offline into styled Excel (.xlsx) & A4 PDF reports.\`

### Full Description
\`\`\`text
CSV Converter Pro converts your CSV files into professionally formatted Excel (.xlsx) spreadsheets and A4 Landscape PDF reports — 100% offline on your Android phone or tablet.

Your private business, claims, financial, and inventory data never leaves your device. No account, no internet connection, and no server uploads required.

KEY FEATURES
• Smart Delimiter Auto-Detection: Automatically detects comma (,), semicolon (;), tab, caret (^), and pipe (|) delimiters with manual override support.
• Large File Performance: Parses 10,000+ rows and 50+ columns smoothly in the background without freezing your screen.
• Accurate Number & Date Formatting: Converts numeric IDs (such as Registration ID), amounts (such as Claim Paid Amount with commas, currency symbols, and negatives), percentages, and dates into genuine Excel numbers and dates.
• Single-Worksheet Excel Export (.xlsx): Always places every row in exactly ONE worksheet — never splits your data across multiple sheets. Includes corporate blue headers, auto-adjusted column widths, AutoFilter, and frozen top row.
• A4 Landscape PDF Export (.pdf): Multi-page landscape tables with repeating column headers on every page, clean alternating row shading, and Page X of Y numbering.
• Built-in Previews: Inspect your formatted spreadsheet and PDF pages before saving or sharing.
• Save & Share: Save directly to Downloads/CSVConverterPro or share via email, WhatsApp, or Drive using Android's native share sheet.
• Offline & Private: No INTERNET permission, no ads, and no tracking.
\`\`\`

### Category & Tags
- **App Category:** Productivity (or Tools)
- **Tags:** CSV, Excel, PDF, Spreadsheet, Converter, Offline Utility

---

## 2. Graphic Assets Checklist (Required by Play Console)
| Asset | Required Size | Format | Notes |
| --- | --- | --- | --- |
| App Icon | **512 × 512 px** | 32-bit PNG (no alpha overflow) | Export from \`assets/icon/app_icon.svg\` |
| Feature Graphic | **1024 × 500 px** | PNG or JPEG | Blue & white banner with app title |
| Phone Screenshots | 2 to 8 images (min 320px, 16:9 or 9:16) | PNG or JPEG | Upload screen, Excel Preview, PDF Preview, Schema |
| 7-inch & 10-inch Tablet Screenshots | Recommended (at least 2) | PNG or JPEG | Capture on Android tablet emulator |

---

## 3. Google Play Data Safety Form Answers
- **Does your app collect or share any of the required user data types?** → **No**
- **Is all of the user data collected by your app encrypted in transit?** → Not applicable (no data collected or sent off-device)
- **Do you provide a way for users to request data deletion?** → Not applicable (all files remain on the user's device only)

---

## 4. App Access, Ads & Permissions Declarations
- **App Access:** All functionality is available without special access / login.
- **Ads:** No, my app does not contain ads.
- **Content Rating (IARC):** Utility/Productivity tool → **Everyone / PEGI 3**.
- **Target Audience:** General utility (18+ / All ages — do not target exclusively children unless completing Families Policy review).
- **Privacy Policy URL:** Host \`PRIVACY_POLICY.md\` publicly (e.g., GitHub Pages or Google Sites) and paste the HTTPS link.
- **Permissions Review:** Zero restricted permissions! Uses Storage Access Framework + MediaStore only (no \`MANAGE_EXTERNAL_STORAGE\`, no \`READ_MEDIA_IMAGES\`).
`,
  },
  {
    path: 'test/csv_converter_test.dart',
    language: 'dart',
    category: 'Testing & Guide',
    description: 'Automated unit test verifying 7,442 caret-delimited records x 22 columns (single Excel worksheet) AND numeric Registration ID / Claim Paid Amount conversion.',
    content: `import 'package:archive/archive.dart';
import 'package:csv_converter_pro/models/csv_dataset.dart';
import 'package:csv_converter_pro/services/csv_parser_service.dart';
import 'package:csv_converter_pro/services/delimiter_detector.dart';
import 'package:csv_converter_pro/services/excel_export_service.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('Parses 7,442 records x 22 columns with caret (^) delimiter into exactly 1 Excel worksheet', () {
    final headers = List<String>.generate(22, (c) => 'Column_\${c + 1}');
    headers[0] = 'Record_ID';
    headers[1] = 'Order_Date';
    headers[13] = 'Unit_Qty';
    headers[14] = 'Unit_Price';
    headers[15] = 'Discount_Pct';
    headers[19] = 'Total_Amount';
    headers[21] = 'Notes';

    final buffer = StringBuffer();
    buffer.writeln(headers.join('^'));

    for (var i = 0; i < 7442; i++) {
      final row = List<String>.generate(22, (c) {
        if (c == 0) return '00\${(i + 1).toString().padLeft(5, '0')}';
        if (c == 1) return '2025-03-\${((i % 28) + 1).toString().padLeft(2, '0')}';
        if (c == 13) return '\${(i % 90) + 1}';
        if (c == 14) return ((i % 200) + 19.95).toStringAsFixed(2);
        if (c == 15) return '\${(i % 5) * 2.5}%';
        if (c == 19) return '\\\$\${(((i % 90) + 1) * 42.5).toStringAsFixed(2)}';
        if (c == 21) return 'Dock B, liftgate required';
        return 'VAL_\${i}_$c';
      });
      buffer.writeln(row.join('^'));
    }

    final csvContent = buffer.toString();
    final detection = DelimiterDetector.detect(csvContent);
    expect(detection.delimiter, equals('^'));

    final dataset = CsvParserService.parseSync(
      rawText: csvContent,
      fileName: 'test_7442x22_caret.csv',
      fileSizeBytes: csvContent.length,
    );
    expect(dataset.delimiter, equals('^'));
    expect(dataset.columnCount, equals(22));
    expect(dataset.rowCount, equals(7442));

    final xlsxBytes = ExcelExportService.buildSingleSheetXlsxSync(
      dataset,
      sheetName: 'Ledger Data',
    );
    final archive = ZipDecoder().decodeBytes(xlsxBytes);
    final worksheetFiles = archive.files
        .where((f) => RegExp(r'^xl/worksheets/sheet\\d+\\.xml\$').hasMatch(f.name))
        .toList();

    expect(worksheetFiles.length, equals(1), reason: 'Excel export MUST contain exactly ONE worksheet.');
    final sheetXml = String.fromCharCodes(worksheetFiles.first.content as List<int>);
    expect(RegExp(r'<row\\b').allMatches(sheetXml).length, equals(7443));
    expect(sheetXml.contains('<autoFilter ref="A1:V7443"/>'), isTrue);
    expect(sheetXml.contains('ySplit="1"'), isTrue);
    expect(sheetXml.contains('state="frozen"'), isTrue);
    expect(sheetXml.contains('s="1"'), isTrue);
  });

  test('Converts Registration ID and Claim Paid Amount to Excel numbers while keeping Phone as text', () {
    const claimsCsv = '''Registration ID^Claim Paid Amount^Phone
00123456^1,25,000.50^09876543210
98765432101^Rs. 45,200^09123456789
1004502^INR 12,500.75^09000111222
2000018^NA^09800123456
3000099^(250.00)^09777888999''';

    final ds = CsvParserService.parseSync(
      rawText: claimsCsv,
      fileName: 'claims.csv',
      fileSizeBytes: claimsCsv.length,
    );

    expect(ds.columns[0].type, equals(ColumnDataType.number));
    expect(ds.columns[1].type, equals(ColumnDataType.currency));
    expect(ds.columns[2].type, equals(ColumnDataType.text));

    final xlsx = ExcelExportService.buildSingleSheetXlsxSync(ds, sheetName: 'Claims');
    final archive = ZipDecoder().decodeBytes(xlsx);
    final xml = String.fromCharCodes(
      archive.files.firstWhere((f) => f.name == 'xl/worksheets/sheet1.xml').content as List<int>,
    );

    expect(xml.contains('<c r="A2" s="14"><v>123456</v></c>'), isTrue);
    expect(xml.contains('<c r="B2" s="8"><v>125000.5</v></c>'), isTrue);
    expect(xml.contains('<c r="B6" s="8"><v>-250.0</v></c>'), isTrue);
    expect(xml.contains('t="inlineStr"><is><t>09876543210</t></is>'), isTrue);
  });
}
`,
  },
  {
    path: 'README_PLAY_STORE_BUILD.md',
    language: 'markdown',
    category: 'Testing & Guide',
    description: 'Complete step-by-step guide to generate the keystore, sign, build the Google Play App Bundle (.aab), and publish to Google Play Store.',
    content: `# CSV Converter Pro — Google Play Store Release & APK Guide

## Step 1: Prerequisites
- **Flutter SDK** 3.24+ (\`flutter --version\`)
- **Java JDK 17** (bundled with Android Studio)
- **Android Studio** with Android SDK Platform **35** (Google Play requires target API 35+)
- Run \`flutter doctor --android-licenses\` and confirm \`flutter doctor\` is green.

## Step 2: Initialize the Flutter Android Wrapper
Extract the downloaded ZIP into a folder named \`csv_converter_pro\`, then run:

\`\`\`bash
cd csv_converter_pro
flutter create --platforms=android --org com.csvconverterpro --project-name csv_converter_pro .
flutter pub get
\`\`\`

> Verify that \`android/app/build.gradle\`, \`android/app/proguard-rules.pro\`, \`android/app/src/main/AndroidManifest.xml\`, and \`android/app/src/main/kotlin/com/csvconverterpro/app/MainActivity.kt\` remain intact.
>
> **Important:** Before your first upload, make sure \`applicationId\` in \`android/app/build.gradle\` is globally unique (for example \`com.yourname.csvconverterpro\`). Once published, it cannot be changed.

## Step 3: Add Launcher Icons
1. Convert \`assets/icon/app_icon.svg\` to a **1024×1024 PNG** (save as \`assets/icon/app_icon.png\`) and a **512×512 PNG** for Play Console.
2. Add temporarily or install:
   \`\`\`bash
   flutter pub add --dev flutter_launcher_icons
   \`\`\`
3. Run:
   \`\`\`bash
   dart run flutter_launcher_icons
   \`\`\`
   (Configure \`flutter_launcher_icons:\` in \`pubspec.yaml\` with \`android: true\`, \`image_path: "assets/icon/app_icon.png"\`.)

## Step 4: Generate Your Release Upload Keystore (Keep Safe Forever!)
\`\`\`bash
keytool -genkey -v -keystore ~/csv_converter_pro_upload.jks \\
  -keyalg RSA -keysize 2048 -validity 10000 -alias upload
\`\`\`
Save a secure backup of \`csv_converter_pro_upload.jks\` and its passwords.

## Step 5: Configure Signing Credentials
Copy \`android/key.properties.example\` to \`android/key.properties\` and fill in your passwords and keystore path:
\`\`\`properties
storePassword=YOUR_STORE_PASSWORD
keyPassword=YOUR_KEY_PASSWORD
keyAlias=upload
storeFile=/absolute/path/to/csv_converter_pro_upload.jks
\`\`\`
\`.gitignore\` already prevents \`key.properties\` and \`*.jks\` from being committed.

## Step 6: Run Automated Tests
\`\`\`bash
flutter test test/csv_converter_test.dart
\`\`\`
Verifies both:
- **7,442 records × 22 columns** caret (\`^\`) CSV → **1 Excel worksheet**, 7,443 total rows, AutoFilter \`A1:V7443\`, frozen row 1.
- **Registration ID** and **Claim Paid Amount** → genuine Excel numeric cells (while keeping Phone as text).

## Step 7: Build the Google Play App Bundle (\`.aab\`)
Google Play requires **\`.aab\`** (not \`.apk\`) for new app uploads:
\`\`\`bash
flutter clean
flutter pub get
flutter build appbundle --release
\`\`\`
Output file to upload to Play Console:
\`build/app/outputs/bundle/release/app-release.aab\`

### Optional: Build a sideloadable APK for device testing
\`\`\`bash
flutter build apk --release
\`\`\`
Output file:
\`build/app/outputs/flutter-apk/app-release.apk\`

## Step 8: Publish on Google Play Console
1. Sign up for a **Google Play Developer account** ($25 one-time fee).
2. Click **Create app** → Name: **CSV Converter Pro** → App → Free/Paid.
3. Host \`PRIVACY_POLICY.md\` publicly (GitHub Pages or Google Sites) and paste the HTTPS URL under **Policy → App content → Privacy Policy**.
4. Complete the checklist using the ready-to-paste answers in \`PLAY_STORE_LISTING.md\`:
   - Data Safety (**No data collected / shared**)
   - Ads (**No**)
   - Content Rating (**Everyone**)
   - App Access (**No login required**)
   - Store listing, 512×512 icon, 1024×500 feature graphic, phone & tablet screenshots.
5. Go to **Testing → Internal testing** → upload \`app-release.aab\` → test on your real Android phone!
6. **Note for new personal developer accounts:** Google Play requires a **Closed testing track with at least 12 opted-in testers for 14 continuous days** before granting access to Production. (Organization accounts can publish directly.)
7. Once approved, promote the release to **Production** and bump \`version: 1.0.1+2\` in \`pubspec.yaml\` for future updates.
`,
  },
];
