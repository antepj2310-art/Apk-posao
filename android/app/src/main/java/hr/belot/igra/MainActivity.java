package hr.belot.igra;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Omotač: prikazuje igru iz assets/index.html preko cijelog ekrana. */
public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(Color.rgb(10, 79, 51));
        getWindow().setNavigationBarColor(Color.rgb(10, 79, 51));

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(10, 79, 51));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);      // spremanje igre (localStorage)
        s.setAllowFileAccess(true);
        s.setTextZoom(100);                // sistemska veličina slova ne smije razbiti izgled
        web.setWebViewClient(new WebViewClient());
        setContentView(web);

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl("file:///android_asset/index.html");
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
