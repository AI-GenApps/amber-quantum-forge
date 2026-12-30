package app.w3dev.twoplayer;

import androidx.mediarouter.app.MediaRouteChooserDialog;
import androidx.mediarouter.media.MediaRouteSelector;
import androidx.mediarouter.media.MediaRouter;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.cast.CastMediaControlIntent;
import com.google.android.gms.cast.framework.CastContext;
import com.google.android.gms.cast.framework.CastSession;
import com.google.android.gms.cast.framework.SessionManager;
import com.google.android.gms.cast.framework.SessionManagerListener;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import java.io.IOException;

@CapacitorPlugin(name = "RoomCast")
public final class RoomCast extends Plugin implements SessionManagerListener<CastSession> {
    private SessionManager sessions;
    private MediaRouter router;
    private MediaRouteSelector selector;
    private PluginCall pending;
    private MediaRouteChooserDialog dialog;
    private String namespace;
    private CastSession bound;

    private final MediaRouter.Callback routes = new MediaRouter.Callback() {
        @Override public void onRouteAdded(MediaRouter router, MediaRouter.RouteInfo route) { changed(); }
        @Override public void onRouteRemoved(MediaRouter router, MediaRouter.RouteInfo route) { changed(); }
        @Override public void onRouteChanged(MediaRouter router, MediaRouter.RouteInfo route) { changed(); }
    };

    private JSObject device() {
        JSObject value = new JSObject();
        int flags = MediaRouter.AVAILABILITY_FLAG_IGNORE_DEFAULT_ROUTE
            | MediaRouter.AVAILABILITY_FLAG_REQUIRE_MATCH;
        value.put("available", router.isRouteAvailable(selector, flags));
        if (bound != null && bound.isConnected() && bound.getCastDevice() != null)
            value.put("name", bound.getCastDevice().getFriendlyName());
        return value;
    }

    private void changed() {
        if (sessions != null) notifyListeners("device", device());
    }

    @PluginMethod public void discover(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                release();
                String id = call.getString("id");
                if (id == null || id.isEmpty() || call.getString("namespace") == null ||
                    GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(getActivity())
                        != ConnectionResult.SUCCESS) {
                    call.reject("Cast unavailable");
                    return;
                }
                RoomOptions.id = id;
                namespace = call.getString("namespace");
                selector = new MediaRouteSelector.Builder()
                    .addControlCategory(CastMediaControlIntent.categoryForCast(RoomOptions.id)).build();
                router = MediaRouter.getInstance(getActivity());
                CastContext context = CastContext.getSharedInstance(getActivity());
                if (!id.equals(context.getCastOptions().getReceiverApplicationId()))
                    context.setReceiverApplicationId(id);
                sessions = context.getSessionManager();
                sessions.addSessionManagerListener(this, CastSession.class);
                router.addCallback(selector, routes, MediaRouter.CALLBACK_FLAG_REQUEST_DISCOVERY);
                CastSession session = sessions.getCurrentCastSession();
                if (session != null && session.isConnected()) bind(session);
                call.resolve(device());
            } catch (RuntimeException error) {
                release();
                call.reject("Cast unavailable", error);
            }
        });
    }

    @PluginMethod public void choose(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                if (sessions == null || pending != null || bound != null) {
                    call.reject("Cast picker unavailable");
                    return;
                }
                pending = call;
                dialog = new MediaRouteChooserDialog(getActivity());
                dialog.setRouteSelector(selector);
                dialog.setOnCancelListener(ignored -> {
                    if (pending == call) fail("cancel");
                });
                dialog.show();
            } catch (RuntimeException error) {
                pending = null;
                call.reject("Cast picker unavailable", error);
            }
        });
    }

    private void fail(String reason) {
        if (pending != null) pending.reject(reason);
        pending = null;
    }

    private void bind(CastSession session) {
        if (sessions == null) return;
        try {
            session.setMessageReceivedCallbacks(namespace, (device, channel, data) -> {
                JSObject event = new JSObject();
                event.put("data", data);
                notifyListeners("message", event);
            });
            bound = session;
            changed();
            if (pending != null) pending.resolve();
            pending = null;
        } catch (IOException | RuntimeException error) {
            fail("Cast channel unavailable");
            sessions.endCurrentSession(true);
        }
    }

    @PluginMethod public void send(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (bound == null) {
                call.reject("No Cast session");
                return;
            }
            try {
                bound.sendMessage(namespace, call.getString("data")).setResultCallback(result -> {
                    if (result.isSuccess()) call.resolve();
                    else call.reject("Cast message failed");
                });
            } catch (RuntimeException error) {
                call.reject("Cast channel unavailable", error);
            }
        });
    }

    @PluginMethod public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                CastContext context = CastContext.getSharedInstance();
                if (context == null) {
                    call.reject("Cast unavailable");
                    return;
                }
                context.getSessionManager().endCurrentSession(true);
                call.resolve();
            } catch (RuntimeException error) {
                call.reject("Could not stop casting", error);
            }
        });
    }

    private void release() {
        fail("cancel");
        if (dialog != null) dialog.dismiss();
        dialog = null;
        if (router != null) router.removeCallback(routes);
        if (sessions != null) sessions.removeSessionManagerListener(this, CastSession.class);
        sessions = null;
        router = null;
        selector = null;
        if (bound != null) {
            try {
                bound.removeMessageReceivedCallbacks(namespace);
            } catch (IOException | RuntimeException error) {
                android.util.Log.w("RoomCast", "Channel already closed", error);
            }
            bound = null;
        }
    }

    @PluginMethod public void close(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            release();
            call.resolve();
        });
    }

    @Override protected void handleOnDestroy() { release(); }

    @Override public void onSessionStarted(CastSession session, String id) { bind(session); }
    @Override public void onSessionResumed(CastSession session, boolean suspended) { bind(session); }
    @Override public void onSessionStartFailed(CastSession session, int error) { fail("Cast failed"); }
    @Override public void onSessionResumeFailed(CastSession session, int error) { onSessionEnded(session, error); }
    @Override public void onSessionEnded(CastSession session, int error) {
        bound = null;
        fail("Cast ended");
        changed();
    }
    @Override public void onSessionStarting(CastSession session) {}
    @Override public void onSessionEnding(CastSession session) {}
    @Override public void onSessionResuming(CastSession session, String id) {}
    @Override public void onSessionSuspended(CastSession session, int reason) {}
}
