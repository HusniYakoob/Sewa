package lk.sewa.app;

import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

/**
 * The Sewa app opens the live site (capacitor.config.ts). Two changes from
 * Capacitor's defaults:
 *
 * 1. When the site cannot be reached at all (no connection, DNS failure), the
 *    bundled offline page is shown. HTTP errors such as "page not found" are
 *    left alone, so the site's own pages for them still show.
 * 2. Photo inputs that do not ask for the camera offer the camera as well as
 *    the gallery, as Chrome does (SewaChromeClient).
 */
public class MainActivity extends BridgeActivity {

    @Override
    protected void load() {
        super.load();
        if (bridge == null) return;
        final Bridge b = bridge;
        b.setWebViewClient(
            new BridgeWebViewClient(b) {
                @Override
                public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                    super.onReceivedError(view, request, error);
                    if (request.isForMainFrame()) {
                        view.loadUrl(b.getScheme() + "://" + b.getHost() + "/offline.html");
                    }
                }
            }
        );
        b.getWebView().setWebChromeClient(new SewaChromeClient(b));
    }
}
