package com.welllapse.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.ProgressBar;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;

import java.io.File;
import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

import org.json.JSONObject;

public class MainActivity extends AppCompatActivity {

    private static final String LIVE_URL = "https://welllapse08-sigma.vercel.app/";
    private static final String OWN_HOST = "welllapse08-sigma.vercel.app";
    private static final String NATIVE_UA_TAG = "WelllapseNative";

    private WebView webView;
    private ProgressBar progressBar;
    private View offlineOverlay;

    private ValueCallback<Uri[]> filePathCallback;
    private Uri pendingCameraPhotoUri;
    private PermissionRequest pendingWebPermissionRequest;
    private Runnable pendingAfterCameraGrant;
    private boolean pageLoadFailed = false;

    private final ActivityResultLauncher<Intent> fileChooserLauncher =
            registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
                if (filePathCallback == null) return;
                Uri[] results = null;
                if (result.getResultCode() == Activity.RESULT_OK) {
                    Intent data = result.getData();
                    if (data != null && data.getDataString() != null) {
                        results = new Uri[]{Uri.parse(data.getDataString())};
                    } else if (data != null && data.getClipData() != null) {
                        int count = data.getClipData().getItemCount();
                        results = new Uri[count];
                        for (int i = 0; i < count; i++) {
                            results[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    } else if (pendingCameraPhotoUri != null) {
                        results = new Uri[]{pendingCameraPhotoUri};
                    }
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
                pendingCameraPhotoUri = null;
            });

    private final ActivityResultLauncher<String> cameraPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), granted -> {
                if (pendingWebPermissionRequest != null) {
                    if (granted) {
                        pendingWebPermissionRequest.grant(pendingWebPermissionRequest.getResources());
                    } else {
                        pendingWebPermissionRequest.deny();
                    }
                    pendingWebPermissionRequest = null;
                }
                if (pendingAfterCameraGrant != null) {
                    Runnable action = pendingAfterCameraGrant;
                    pendingAfterCameraGrant = null;
                    action.run();
                }
            });

    private final ActivityResultLauncher<String[]> stepPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestMultiplePermissions(), result -> {
                startStepService(StepCounterService.ACTION_START);
                dispatchNativeStepsEvent();
            });

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webView);
        progressBar = findViewById(R.id.progressBar);
        offlineOverlay = findViewById(R.id.offlineOverlay);
        Button retryButton = findViewById(R.id.retryButton);

        configureWebView();
        configureBackNavigation();

        retryButton.setOnClickListener(v -> reloadOrStart());

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            loadInitialUrl();
        }
    }

    private final ActivityResultLauncher<String[]> stepPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestMultiplePermissions(), result -> {
                startStepService(StepCounterService.ACTION_START);
                dispatchNativeStepsEvent();
            });

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setLongClickable(false);
        webView.setOnLongClickListener(v -> true);
        webView.setHapticFeedbackEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setCacheMode(isOnline() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);

        String baseUa = settings.getUserAgentString();
        if (baseUa == null || !baseUa.contains(NATIVE_UA_TAG)) {
            settings.setUserAgentString((baseUa != null ? baseUa + " " : "") + NATIVE_UA_TAG);
        }

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(webView, true);

        webView.addJavascriptInterface(new WelllapseStepBridge(), "WelllapseAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                pageLoadFailed = false;
                offlineOverlay.setVisibility(View.GONE);
                progressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
                if (!pageLoadFailed) {
                    offlineOverlay.setVisibility(View.GONE);
                }
                CookieManager.getInstance().flush();
            }

            @Override
            public void onReceivedError(
                    WebView view,
                    WebResourceRequest request,
                    WebResourceError error
            ) {
                if (request != null && request.isForMainFrame()) {
                    pageLoadFailed = true;
                    progressBar.setVisibility(View.GONE);
                    offlineOverlay.setVisibility(View.VISIBLE);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) return false;
                return handleUriNavigation(request.getUrl());
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progressBar.setProgress(newProgress);
                if (newProgress >= 100) {
                    progressBar.setVisibility(View.GONE);
                }
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> handleWebPermissionRequest(request));
            }

            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> filePathCallback,
                    FileChooserParams fileChooserParams
            ) {
                if (MainActivity.this.filePathCallback != null) {
                    MainActivity.this.filePathCallback.onReceiveValue(null);
                }
                MainActivity.this.filePathCallback = filePathCallback;

                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                        != PackageManager.PERMISSION_GRANTED) {
                    pendingAfterCameraGrant = () -> launchFileChooser(fileChooserParams);
                    cameraPermissionLauncher.launch(Manifest.permission.CAMERA);
                } else {
                    launchFileChooser(fileChooserParams);
                }
                return true;
            }
        });
    }

    private void configureBackNavigation() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });
    }

    private void loadInitialUrl() {
        webView.getSettings().setCacheMode(
                isOnline() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK
        );
        offlineOverlay.setVisibility(View.GONE);
        webView.loadUrl(LIVE_URL);
    }

    private void reloadOrStart() {
        boolean online = isOnline();
        webView.getSettings().setCacheMode(
                online ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK
        );
        if (!online && pageLoadFailed) {
            offlineOverlay.setVisibility(View.VISIBLE);
            return;
        }
        offlineOverlay.setVisibility(View.GONE);
        if (webView.getUrl() == null || webView.getUrl().isEmpty() || "about:blank".equals(webView.getUrl())) {
            webView.loadUrl(LIVE_URL);
        } else {
            webView.reload();
        }
    }

    private boolean isOnline() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return true;
        NetworkCapabilities caps = cm.getNetworkCapabilities(cm.getActiveNetwork());
        return caps != null && (
                caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                        || caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
                        || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
        );
    }

    private boolean handleUriNavigation(@NonNull Uri uri) {
        String rawUrl = uri.toString();
        String lowerUrl = rawUrl.toLowerCase(Locale.ROOT);
        String path = uri.getPath() != null ? uri.getPath().toLowerCase(Locale.ROOT) : "";

        // Google Play Policy: block any APK download links completely
        if (path.endsWith(".apk") || lowerUrl.contains(".apk?") || lowerUrl.endsWith(".apk")) {
            return true;
        }

        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";

        // Open phone, email, UPI, and WhatsApp links in external apps
        if ("tel".equals(scheme)
                || "mailto".equals(scheme)
                || "upi".equals(scheme)
                || "whatsapp".equals(scheme)
                || lowerUrl.startsWith("https://wa.me")) {
            openExternalUri(uri);
            return true;
        }

        // Keep our own HTTPS domain inside the WebView
        String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
        if ("https".equals(scheme) && OWN_HOST.equals(host)) {
            return false;
        }

        // Open any other external HTTPS link in the device browser
        if ("https".equals(scheme)) {
            openExternalUri(uri);
            return true;
        }

        // Block cleartext HTTP or unknown schemes
        return true;
    }

    private void openExternalUri(@NonNull Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (ActivityNotFoundException ignored) {
            // No handler installed on device
        }
    }

    private void handleWebPermissionRequest(@NonNull PermissionRequest request) {
        String[] resources = request.getResources();
        boolean needsCamera = false;
        if (resources != null) {
            for (String res : resources) {
                if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
                    needsCamera = true;
                    break;
                }
            }
        }

        if (!needsCamera) {
            request.deny();
            return;
        }

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        } else {
            if (pendingWebPermissionRequest != null) {
                pendingWebPermissionRequest.deny();
            }
            pendingWebPermissionRequest = request;
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA);
        }
    }

    private void launchFileChooser(WebChromeClient.FileChooserParams params) {
        List<Intent> extraIntents = new ArrayList<>();
        pendingCameraPhotoUri = null;

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED) {
            Intent takePictureIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            if (takePictureIntent.resolveActivity(getPackageManager()) != null) {
                File photoFile = createTempImageFile();
                if (photoFile != null) {
                    pendingCameraPhotoUri = FileProvider.getUriForFile(
                            this,
                            getPackageName() + ".fileprovider",
                            photoFile
                    );
                    takePictureIntent.putExtra(MediaStore.EXTRA_OUTPUT, pendingCameraPhotoUri);
                    takePictureIntent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    extraIntents.add(takePictureIntent);
                }
            }
        }

        Intent contentIntent = new Intent(Intent.ACTION_GET_CONTENT);
        contentIntent.addCategory(Intent.CATEGORY_OPENABLE);
        String[] acceptTypes = params != null ? params.getAcceptTypes() : null;
        if (acceptTypes != null && acceptTypes.length > 0 && acceptTypes[0] != null && !acceptTypes[0].isEmpty()) {
            contentIntent.setType(acceptTypes[0]);
        } else {
            contentIntent.setType("image/*");
        }

        Intent chooser = Intent.createChooser(contentIntent, "Select Image");
        if (!extraIntents.isEmpty()) {
            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, extraIntents.toArray(new Intent[0]));
        }

        try {
            fileChooserLauncher.launch(chooser);
        } catch (ActivityNotFoundException e) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(null);
                filePathCallback = null;
            }
            pendingCameraPhotoUri = null;
        }
    }

    private File createTempImageFile() {
        try {
            String stamp = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date());
            File storageDir = getCacheDir();
            return File.createTempFile("WELLLAPSE_" + stamp + "_", ".jpg", storageDir);
        } catch (IOException e) {
            return null;
        }
    }

    private boolean checkStepPermissions() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACTIVITY_RECOGNITION)
                    != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        return true;
    }

    private void requestStepPermissionsAndStart() {
        List<String> missing = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                && ContextCompat.checkSelfPermission(this, Manifest.permission.ACTIVITY_RECOGNITION)
                != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.ACTIVITY_RECOGNITION);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (missing.isEmpty()) {
            startStepService(StepCounterService.ACTION_START);
            dispatchNativeStepsEvent();
        } else {
            stepPermissionLauncher.launch(missing.toArray(new String[0]));
        }
    }

    private void startStepService(String action) {
        Intent intent = new Intent(this, StepCounterService.class);
        intent.setAction(action);
        if (StepCounterService.ACTION_START.equals(action)) {
            ContextCompat.startForegroundService(this, intent);
        } else {
            startService(intent);
        }
    }

    private void dispatchNativeStepsEvent() {
        if (webView == null) return;
        webView.post(() -> webView.evaluateJavascript(
                "window.dispatchEvent(new Event('welllapse:native-steps'));",
                null
        ));
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            dispatchNativeStepsEvent();
        }
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    private final class WelllapseStepBridge {

        @JavascriptInterface
        public boolean hasStepSensor() {
            SensorManager sm = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
            if (sm == null) return false;
            return sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null
                    || sm.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR) != null;
        }

        @JavascriptInterface
        public boolean hasPermissions() {
            return checkStepPermissions();
        }

        @JavascriptInterface
        public void requestPermissionsAndStart() {
            runOnUiThread(MainActivity.this::requestStepPermissionsAndStart);
        }

        @JavascriptInterface
        public void startTracking() {
            runOnUiThread(() -> {
                if (!checkStepPermissions()) {
                    requestStepPermissionsAndStart();
                } else {
                    startStepService(StepCounterService.ACTION_START);
                    dispatchNativeStepsEvent();
                }
            });
        }

        @JavascriptInterface
        public void pauseTracking() {
            runOnUiThread(() -> {
                startStepService(StepCounterService.ACTION_PAUSE);
                dispatchNativeStepsEvent();
            });
        }

        @JavascriptInterface
        public void resetTracking() {
            runOnUiThread(() -> {
                startStepService(StepCounterService.ACTION_RESET);
                dispatchNativeStepsEvent();
            });
        }

        @JavascriptInterface
        public String getStepSnapshotJson() {
            try {
                SharedPreferences prefs = getSharedPreferences(StepCounterService.PREFS_NAME, MODE_PRIVATE);
                JSONObject obj = new JSONObject();
                obj.put("supported", hasStepSensor());
                obj.put("permitted", checkStepPermissions());
                obj.put("running", prefs.getBoolean(StepCounterService.KEY_RUNNING, false));
                obj.put("steps", prefs.getInt(StepCounterService.KEY_STEPS, 0));
                obj.put("startedAtMs", prefs.getLong(StepCounterService.KEY_STARTED_AT, 0L));
                return obj.toString();
            } catch (Exception e) {
                return "{\"supported\":false,\"permitted\":false,\"running\":false,\"steps\":0,\"startedAtMs\":0}";
            }
        }

        @JavascriptInterface
        public void openPlayStoreBilling(String sku) {
            runOnUiThread(() -> {
                Uri playUri = Uri.parse("https://play.google.com/store/account/subscriptions?sku="
                        + Uri.encode(sku != null ? sku : "") + "&package=" + getPackageName());
                openExternalUri(playUri);
            });
        }
    }
}
