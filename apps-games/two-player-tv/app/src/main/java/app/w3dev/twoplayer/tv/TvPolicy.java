package app.w3dev.twoplayer.tv;

import java.net.URI;

final class TvPolicy {
    static boolean allows(String url) {
        if (url == null) return false;
        try {
            URI uri = URI.create(url);
            String host = URI.create(BuildConfig.ORIGIN).getHost();
            return "https".equalsIgnoreCase(uri.getScheme())
                    && (host.equalsIgnoreCase(uri.getRawAuthority())
                    || (host + ":443").equalsIgnoreCase(uri.getRawAuthority()));
        } catch (IllegalArgumentException malformed) {
            return false;
        }
    }

    static boolean supported(String version) {
        if (version == null) return false;
        try {
            return Integer.parseInt(version.split("\\.", 2)[0]) >= 94;
        } catch (NumberFormatException malformed) {
            return false;
        }
    }

    static final String READY = """
            (() => {
                const tv = document.querySelector('#app > main.tv');
                const control = tv?.querySelector('button');
                if (!control || tv.querySelector('.tv-qr b')?.textContent === 'Connecting…') return false;
                control.focus();
                return true;
            })()
            """;

    static final String BACK = """
            (() => {
                const button = document.querySelector('main.tv button');
                if (!button || !['Leave TV', 'Cancel'].includes(button.textContent.trim())) return false;
                button.click();
                return true;
            })()
            """;
}
