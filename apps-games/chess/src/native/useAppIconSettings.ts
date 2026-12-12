import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { t } from "../strings";
import { isAppThemeId } from "../theme/appThemes";
import type { AppIconId } from "./appIcon";
import { iconForAppTheme } from "./appIcon";

export interface AppIconSettingsState {
  readonly available: boolean;
  readonly busy: boolean;
  readonly currentIcon: AppIconId | null;
  readonly error: string | null;
  readonly loading: boolean;
  readonly supported: boolean | null;
  pickIcon(icon: AppIconId): Promise<void>;
  pickTheme(id: string): void;
  setMatchAppTheme(value: boolean): Promise<void>;
}

export const useAppIconSettings = (): AppIconSettingsState => {
  const { appIcons, services } = useApp();
  const { settings } = useSave();
  const settingsRef = useRef(settings);
  const [currentIcon, setCurrentIcon] = useState<AppIconId | null>(null);
  const [nativeSupported, setNativeSupported] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  const pending = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const available = appIcons.isAvailable();
  settingsRef.current = settings;

  useLayoutEffect(() => {
    mounted.current = true;
    if (!appIcons.isAvailable()) {
      return () => {
        mounted.current = false;
      };
    }
    setLoading(true);
    void appIcons.getIcon().then(
      (result) => {
        if (!mounted.current) return;
        setNativeSupported(result.supported);
        if (result.supported) {
          setCurrentIcon(result.icon);
          const currentSettings = settingsRef.current;
          if (
            currentSettings.matchAppTheme &&
            result.icon !== iconForAppTheme(currentSettings.appTheme)
          ) {
            services.state.patchSettings({ matchAppTheme: false });
            setError(t("settings.appIconMismatch"));
          }
        } else setError(t("settings.appIconUnsupported"));
        setLoading(false);
      },
      () => {
        if (!mounted.current) return;
        setError(t("settings.appIconReadFailed"));
        setLoading(false);
      },
    );
    return () => {
      mounted.current = false;
    };
  }, [appIcons, services]);

  const applyIcon = (icon: AppIconId): Promise<AppIconId | null> => {
    pending.current += 1;
    setBusy(true);
    const operation = queue.current.then(async () => {
      if (!mounted.current) {
        pending.current -= 1;
        return null;
      }
      setError(null);
      try {
        const result = await appIcons.setIcon({ icon });
        if (!mounted.current) return null;
        setNativeSupported(result.supported);
        if (!result.supported) {
          setError(t("settings.appIconUnsupported"));
          return null;
        }
        setCurrentIcon(result.icon);
        return result.icon;
      } catch {
        if (mounted.current) setError(t("settings.appIconFailed"));
        return null;
      } finally {
        pending.current -= 1;
        if (mounted.current && pending.current === 0) setBusy(false);
      }
    });
    queue.current = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  };

  const pickIcon = async (icon: AppIconId): Promise<void> => {
    if (pending.current > 0) return;
    if (nativeSupported === false || !available) return;
    if (currentIcon === icon) {
      services.state.patchSettings({ matchAppTheme: false });
      setError(null);
      return;
    }
    const actual = await applyIcon(icon);
    if (actual === null) return;
    services.state.patchSettings({ matchAppTheme: false });
    if (actual !== icon) setError(t("settings.appIconMismatch"));
  };

  const setMatchAppTheme = async (value: boolean): Promise<void> => {
    if (pending.current > 0) return;
    if (!value) {
      services.state.patchSettings({ matchAppTheme: false });
      return;
    }
    if (nativeSupported === false || !available) return;
    const expected = iconForAppTheme(settings.appTheme);
    if (currentIcon === expected) {
      services.state.patchSettings({ matchAppTheme: true });
      setError(null);
      return;
    }
    const actual = await applyIcon(expected);
    if (actual === null) return;
    if (actual === expected) services.state.patchSettings({ matchAppTheme: true });
    else setError(t("settings.appIconMismatch"));
  };

  const pickTheme = (id: string): void => {
    if (pending.current > 0) return;
    const shouldMatch = settings.matchAppTheme;
    services.state.setAppTheme(id);
    if (shouldMatch && isAppThemeId(id) && nativeSupported !== false && available) {
      const expected = iconForAppTheme(id);
      if (currentIcon === expected) {
        services.state.patchSettings({ matchAppTheme: true });
        return;
      }
      void applyIcon(expected).then((actual) => {
        if (actual === null || !mounted.current) return;
        if (actual === expected) services.state.patchSettings({ matchAppTheme: true });
        else setError(t("settings.appIconMismatch"));
      });
    }
  };

  return {
    available,
    busy,
    currentIcon,
    error,
    loading,
    supported: nativeSupported,
    pickIcon,
    pickTheme,
    setMatchAppTheme,
  };
};
