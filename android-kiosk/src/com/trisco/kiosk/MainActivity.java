package com.trisco.kiosk;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.TextView;

/**
 * Kiosk WebView: satu layar penuh untuk halaman antrian, selalu menyala,
 * dengan pengaturan URL server tersembunyi di tombol MENU / BACK 3x.
 */
public class MainActivity extends Activity {
    private static final String PREFS = "kiosk";
    private static final String KEY_URL = "url";
    private static final String DEFAULT_URL = "http://192.168.1.10:8000/ticket-queue";

    private WebView webView;
    private TextView offlineView;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable retry;
    private String currentUrl;
    private boolean hadError;
    private long lastBackPress;
    private int backPresses;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        FrameLayout root = new FrameLayout(this);
        webView = new WebView(this);
        offlineView = new TextView(this);

        offlineView.setTextColor(Color.WHITE);
        offlineView.setTextSize(22);
        offlineView.setGravity(Gravity.CENTER);
        offlineView.setBackgroundColor(Color.parseColor("#003876"));
        offlineView.setPadding(64, 64, 64, 64);
        offlineView.setVisibility(View.GONE);

        FrameLayout.LayoutParams match = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT);
        root.addView(webView, match);
        root.addView(offlineView, match);
        setContentView(root);

        configureWebView();
        hideSystemUi();

        currentUrl = prefs().getString(KEY_URL, "");

        // Provisioning lewat adb: am start ... -e url http://server:8000/ticket-queue
        String provided = getIntent() != null ? getIntent().getStringExtra("url") : null;

        if (provided != null && !provided.isEmpty()) {
            currentUrl = provided;
            prefs().edit().putString(KEY_URL, provided).apply();
        }

        if (currentUrl == null || currentUrl.isEmpty()) {
            currentUrl = DEFAULT_URL;
            showSettings();
        } else {
            load();
        }
    }

    private SharedPreferences prefs() {
        return getSharedPreferences(PREFS, MODE_PRIVATE);
    }

    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setBackgroundColor(Color.parseColor("#003876"));
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                if (!hadError) {
                    hideOffline();
                }
            }

            @Override
            @SuppressWarnings("deprecation")
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                handleError(description);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    handleError(String.valueOf(error.getDescription()));
                }
            }
        });
    }

    private void handleError(String description) {
        hadError = true;
        offlineView.setText(
                "Can't reach the queue display.\n\n"
                        + description
                        + "\n\nRetrying automatically...\n"
                        + "MENU or BACK 3x opens the server settings.");
        offlineView.setVisibility(View.VISIBLE);
        scheduleRetry();
    }

    private void scheduleRetry() {
        if (retry != null) {
            handler.removeCallbacks(retry);
        }

        retry = new Runnable() {
            @Override
            public void run() {
                load();
            }
        };
        handler.postDelayed(retry, 10000);
    }

    private void hideOffline() {
        offlineView.setVisibility(View.GONE);

        if (retry != null) {
            handler.removeCallbacks(retry);
            retry = null;
        }
    }

    private void load() {
        hadError = false;
        hideOffline();

        if (currentUrl != null && !currentUrl.isEmpty()) {
            webView.loadUrl(currentUrl);
        }
    }

    private void showSettings() {
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setText(currentUrl == null ? DEFAULT_URL : currentUrl);
        input.setSelection(input.getText().length());

        new AlertDialog.Builder(this)
                .setTitle("Kiosk server URL")
                .setMessage("Example: http://192.168.1.10:8000/ticket-queue")
                .setView(input)
                .setPositiveButton("Save", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        String url = input.getText().toString().trim();

                        if (url.isEmpty()) {
                            url = DEFAULT_URL;
                        }

                        currentUrl = url;
                        prefs().edit().putString(KEY_URL, url).apply();
                        load();
                    }
                })
                .setNegativeButton("Cancel", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        if (webView.getUrl() == null) {
                            load();
                        }
                    }
                })
                .setCancelable(false)
                .show();
    }

    private void hideSystemUi() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = getWindow().getInsetsController();

            if (controller != null) {
                controller.hide(WindowInsets.Type.systemBars());
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);

        if (hasFocus) {
            hideSystemUi();
        }
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_MENU && event.getRepeatCount() == 0) {
            showSettings();
            return true;
        }

        return super.onKeyDown(keyCode, event);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        long now = System.currentTimeMillis();

        if (now - lastBackPress > 1500) {
            backPresses = 0;
        }

        lastBackPress = now;
        backPresses++;

        if (backPresses >= 3) {
            backPresses = 0;
            showSettings();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
        }

        super.onDestroy();
    }
}
