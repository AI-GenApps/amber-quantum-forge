package app.w3dev.twoplayer;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(RoomCast.class);
        registerPlugin(PhoneSettings.class);
        super.onCreate(state);
    }

    @CapacitorPlugin(name = "PhoneSettings")
    public static class PhoneSettings extends Plugin {
        @PluginMethod
        public void open(PluginCall call) {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", getContext().getPackageName(), null));
            try {
                getActivity().startActivity(intent);
                call.resolve();
            } catch (RuntimeException error) {
                call.reject("Settings unavailable", error);
            }
        }
    }
}
