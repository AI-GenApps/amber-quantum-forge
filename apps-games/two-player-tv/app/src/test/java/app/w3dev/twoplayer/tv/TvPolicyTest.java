package app.w3dev.twoplayer.tv;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class TvPolicyTest {
    @Test public void eachFlavorUsesItsOwnOrigin() {
        String production = "https://games.w3dev.app";
        String staging = "https://duo-pilot-staging.apis.workers.dev";
        boolean pilot = BuildConfig.FLAVOR.equals("staging");
        assertEquals(pilot ? staging : production, BuildConfig.ORIGIN);
        assertFalse(TvPolicy.allows((pilot ? production : staging) + "/tv"));
        assertTrue(TvPolicy.allows(BuildConfig.ORIGIN + "/tv"));
        assertTrue(TvPolicy.allows(BuildConfig.ORIGIN + ":443/assets/start.js"));
    }

    @Test public void rejectsForeignAmbiguousAndLocalUrls() {
        String origin = BuildConfig.ORIGIN;
        assertFalse(TvPolicy.allows(null));
        for (String url : new String[] {
                origin + ".example.org/tv", origin + "@example.org", origin + ":8080",
                origin.replace("https:", "http:"), origin + "\\@example.org",
                "https://example.org#" + origin, "data:text/html,test", "javascript:void(0)",
                "file:///android_asset/index.html", "content://test", "intent://tv", "/tv"
        }) assertFalse(url, TvPolicy.allows(url));
    }

    @Test public void requiresAnEs2022Provider() {
        assertFalse(TvPolicy.supported(null));
        assertFalse(TvPolicy.supported("unknown"));
        assertFalse(TvPolicy.supported("93.0.4577.82"));
        assertTrue(TvPolicy.supported("94.0.4606.61"));
        assertTrue(TvPolicy.supported("133.0.6943.49"));
    }

    @Test public void retriesOnlyOnceWhenConnectivityReturns() {
        Recovery recovery = new Recovery();
        assertFalse(recovery.isOffline());
        recovery.disconnect();
        recovery.disconnect();
        assertTrue(recovery.isOffline());
        recovery.connected();
        assertFalse(recovery.isOffline());
    }

    @Test public void repeatedRendererDeathsRequireManualRetry() {
        Recovery recovery = new Recovery();
        assertTrue(recovery.restartRenderer());
        assertFalse(recovery.restartRenderer());
        recovery.reset();
        assertTrue(recovery.restartRenderer());
    }
}
