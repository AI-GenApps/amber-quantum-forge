package app.w3dev.twoplayer.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.pm.PackageInfo;
import android.net.ConnectivityManager;
import android.net.Network;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;

public final class TvActivity extends Activity {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private FrameLayout screen;
    private View status;
    private TextView message;
    private Button retry;
    private ConnectivityManager connectivity;
    private WebView browser;
    private final Recovery recovery = new Recovery();
    private boolean started;
    private final Runnable offline = () -> {
        if (!online()) fail(R.string.offline);
    };
    private final Runnable timeout = () -> fail(R.string.failed);

    private final ConnectivityManager.NetworkCallback network = new ConnectivityManager.NetworkCallback() {
        @Override public void onAvailable(Network n) {
            refreshNetwork(true);
        }

        @Override public void onLost(Network n) {
            refreshNetwork(false);
        }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.screen);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        screen = findViewById(android.R.id.content);
        status = findViewById(R.id.status);
        message = findViewById(R.id.message);
        retry = findViewById(R.id.retry);
        retry.setOnClickListener(v -> {
            recovery.reset();
            load();
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        connectivity = getSystemService(ConnectivityManager.class);
    }

    @Override protected void onStart() {
        super.onStart();
        started = true;
        connectivity.registerDefaultNetworkCallback(network, handler);
        load();
    }

    private boolean online() {
        return connectivity.getActiveNetwork() != null;
    }

    private void refreshNetwork(boolean available) {
        if (!started || isFinishing()) return;
        handler.removeCallbacks(offline);
        if (available) {
            if (recovery.isOffline()) load();
        } else if (browser != null && status.getVisibility() == View.GONE) {
            handler.postDelayed(offline, 15000);
        } else {
            fail(R.string.offline);
        }
    }

    private void discard() {
        handler.removeCallbacks(offline);
        handler.removeCallbacks(timeout);
        WebView old = browser;
        browser = null;
        if (old != null) {
            screen.removeView(old);
            old.destroy();
        }
    }

    private void fail(int reason) {
        discard();
        if (reason == R.string.offline) recovery.disconnect();
        status.setVisibility(View.VISIBLE);
        message.setText(reason);
        retry.setVisibility(View.VISIBLE);
        retry.requestFocus();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void load() {
        discard();
        if (!online()) {
            fail(R.string.offline);
            return;
        }
        recovery.connected();
        status.setVisibility(View.VISIBLE);
        message.setText(R.string.loading);
        retry.setVisibility(View.GONE);
        try {
            PackageInfo provider = WebView.getCurrentWebViewPackage();
            if (provider == null || !TvPolicy.supported(provider.versionName)) {
                fail(R.string.outdated);
                return;
            }
            WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
            browser = new WebView(this);
        } catch (RuntimeException unavailable) {
            Log.e("Thumbfoolery", "Unable to initialize System WebView", unavailable);
            fail(R.string.outdated);
            return;
        }
        WebSettings settings = browser.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        browser.setWebViewClient(new Client());
        screen.addView(browser, 0);
        handler.postDelayed(timeout, 25000);
        browser.loadUrl(BuildConfig.ORIGIN + "/tv");
    }

    private final class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !TvPolicy.allows(request.getUrl().toString());
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String url = request.getUrl().toString();
            if (TvPolicy.allows(url) || (!request.isForMainFrame() && url.startsWith("data:image/png;"))) {
                return null;
            }
            return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
        }

        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame() && view == browser) fail(R.string.failed);
        }

        @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame() && view == browser) fail(R.string.failed);
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (view != browser) return;
            if (TvPolicy.allows(url)) checkReady(view);
            else fail(R.string.failed);
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view == browser) {
                if (recovery.restartRenderer()) load();
                else fail(R.string.failed);
            }
            return true;
        }
    }

    private void checkReady(WebView view) {
        if (view != browser) return;
        view.evaluateJavascript(TvPolicy.READY, ready -> {
            if (view != browser) return;
            if ("true".equals(ready)) {
                handler.removeCallbacks(timeout);
                status.setVisibility(View.GONE);
                view.requestFocus();
            } else {
                handler.postDelayed(() -> checkReady(view), 300);
            }
        });
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if (Build.VERSION.SDK_INT < 33 && event.getKeyCode() == KeyEvent.KEYCODE_BACK) {
            if (event.getAction() == KeyEvent.ACTION_UP && !event.isCanceled()) back();
            return true;
        }
        if (event.getKeyCode() == KeyEvent.KEYCODE_DPAD_CENTER && browser != null && !status.isShown()) {
            return super.dispatchKeyEvent(new KeyEvent(event.getDownTime(), event.getEventTime(),
                    event.getAction(), KeyEvent.KEYCODE_ENTER, event.getRepeatCount(),
                    event.getMetaState(), event.getDeviceId(), event.getScanCode(),
                    event.getFlags(), event.getSource()));
        }
        return super.dispatchKeyEvent(event);
    }

    private void back() {
        WebView view = browser;
        if (view == null || status.isShown() || !TvPolicy.allows(view.getUrl())) {
            finish();
            return;
        }
        view.evaluateJavascript(TvPolicy.BACK, handled -> {
            if (view == browser && !"true".equals(handled)) finish();
        });
    }

    @Override protected void onStop() {
        started = false;
        connectivity.unregisterNetworkCallback(network);
        discard();
        super.onStop();
    }
}
