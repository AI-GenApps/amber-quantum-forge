package app.w3dev.twoplayer.tv;

final class Recovery {
    private boolean offline;
    private boolean restarted;

    void disconnect() {
        offline = true;
    }

    boolean isOffline() {
        return offline;
    }

    void connected() {
        offline = false;
    }

    boolean restartRenderer() {
        if (restarted) return false;
        restarted = true;
        return true;
    }

    void reset() {
        restarted = false;
    }
}
