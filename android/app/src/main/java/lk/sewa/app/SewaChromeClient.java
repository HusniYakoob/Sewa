package lk.sewa.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.provider.MediaStore;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.Logger;
import java.io.File;
import java.util.Arrays;

/**
 * Photo inputs on the site (accept="image/*" without capture) open a chooser
 * with the camera and the gallery, like Chrome on a phone. Inputs that ask
 * for the camera (capture) and every other file input keep Capacitor's own
 * handling. The camera writes to a file in the app's cache, shared through
 * the app's FileProvider; no camera permission is needed for this.
 */
public class SewaChromeClient extends BridgeWebChromeClient {

    private final Bridge bridge;
    private final ActivityResultLauncher<Intent> launcher;
    private ValueCallback<Uri[]> pending;
    private Uri cameraUri;
    private File cameraFile;

    public SewaChromeClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
        this.launcher = bridge.registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), (result) -> {
            ValueCallback<Uri[]> callback = pending;
            pending = null;
            if (callback == null) return;
            Uri[] picked = null;
            if (result.getResultCode() == Activity.RESULT_OK) {
                Intent data = result.getData();
                if (data != null && data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    picked = new Uri[n];
                    for (int i = 0; i < n; i++) picked[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data != null && data.getData() != null) {
                    picked = new Uri[] { data.getData() };
                } else if (cameraFile != null && cameraFile.length() > 0) {
                    picked = new Uri[] { cameraUri };
                }
            }
            callback.onReceiveValue(picked);
        });
    }

    @Override
    public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams params) {
        boolean image = Arrays.asList(params.getAcceptTypes()).contains("image/*");
        if (!image || params.isCaptureEnabled()) {
            return super.onShowFileChooser(webView, filePathCallback, params);
        }
        if (pending != null) pending.onReceiveValue(null);
        pending = filePathCallback;

        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType("image/*");
        if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);

        Intent chooser = Intent.createChooser(pick, null);
        try {
            Activity activity = bridge.getActivity();
            cameraFile = File.createTempFile("sewa-photo-", ".jpg", activity.getCacheDir());
            cameraUri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", cameraFile);
            Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            camera.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
            camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (camera.resolveActivity(activity.getPackageManager()) != null) {
                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { camera });
            }
        } catch (Exception e) {
            Logger.warn("SewaChromeClient", "Camera not offered: " + e.getMessage());
            cameraFile = null;
            cameraUri = null;
        }
        try {
            launcher.launch(chooser);
        } catch (Exception e) {
            pending = null;
            filePathCallback.onReceiveValue(null);
        }
        return true;
    }
}
