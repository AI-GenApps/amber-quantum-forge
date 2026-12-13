package app.w3dev.solitaire;

import android.content.pm.ActivityInfo;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

/**
 * Portrait-first: phones (smallest width under 600 dp) are locked to portrait here, while tablets
 * keep the manifest default so landscape works. The manifest holds no screenOrientation on purpose.
 */
public class MainActivity extends BridgeActivity {
    private static final int TABLET_MIN_SMALLEST_WIDTH_DP = 600;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        if (getResources().getConfiguration().smallestScreenWidthDp < TABLET_MIN_SMALLEST_WIDTH_DP) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        }
        super.onCreate(savedInstanceState);
    }
}
