package hr.belot.igra;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.annotation.NonNull;
import androidx.webkit.WebViewAssetLoader;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

/**
 * Omotač: prikazuje igru iz assets/ preko cijelog ekrana.
 * Datoteke se poslužuju s https://appassets.androidplatform.net/assets/ (a ne file://),
 * da bi online igra (Firebase prijava i baza) radila kao na pravoj web stranici.
 */
public class MainActivity extends Activity {
    private static final String START_URL = "https://appassets.androidplatform.net/assets/index.html";
    private WebView web;
    private RewardedAd rewarded;
    private boolean adLoading;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(Color.rgb(10, 79, 51));
        getWindow().setNavigationBarColor(Color.rgb(10, 79, 51));

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(10, 79, 51));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);      // spremanje igre (localStorage) i Firebase prijava
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);                // sistemska veličina slova ne smije razbiti izgled
        // Igra iz User-Agenta čita broj verzije aplikacije (za obavijest o novoj verziji)
        s.setUserAgentString(s.getUserAgentString() + " BelotApp/" + BuildConfig.VERSION_CODE);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                // Vanjske poveznice (npr. preuzimanje nove verzije) otvaraju se u pregledniku
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });
        // reklame s nagradom: igra zove BelotAds.show(), odgovor stiže u window.onAdReward(ok, razlog)
        web.addJavascriptInterface(new AdsBridge(), "BelotAds");
        setContentView(web);
        try { MobileAds.initialize(this, status -> loadAd()); } catch (Exception ignored) { }

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(START_URL);
    }

    private class AdsBridge {
        @JavascriptInterface public boolean available() { return true; }
        @JavascriptInterface public void show() { runOnUiThread(MainActivity.this::showAd); }
    }

    private void loadAd() {
        if (adLoading || rewarded != null) return;
        adLoading = true;
        RewardedAd.load(this, BuildConfig.ADMOB_REWARDED, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override public void onAdLoaded(@NonNull RewardedAd ad) { rewarded = ad; adLoading = false; }
            @Override public void onAdFailedToLoad(@NonNull LoadAdError e) { rewarded = null; adLoading = false; }
        });
    }

    private void showAd() {
        if (rewarded == null) { adResult(false, "noad"); loadAd(); return; }
        final boolean[] earned = {false};
        RewardedAd ad = rewarded;
        rewarded = null;
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override public void onAdDismissedFullScreenContent() { adResult(earned[0], earned[0] ? null : "closed"); loadAd(); }
            @Override public void onAdFailedToShowFullScreenContent(@NonNull AdError e) { adResult(false, "err"); loadAd(); }
        });
        ad.show(this, item -> earned[0] = true);
    }

    private void adResult(boolean ok, String why) {
        web.evaluateJavascript("window.onAdReward&&window.onAdReward(" + ok + "," + (why == null ? "null" : "'" + why + "'") + ")", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // Igra sama odlučuje: zatvori prozor ili traži drugi pritisak za izlaz
        web.evaluateJavascript("window.onAndroidBack ? window.onAndroidBack() : false", value -> {
            if (!"true".equals(value)) finish();
        });
    }
}
