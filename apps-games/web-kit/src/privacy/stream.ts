export type Fields = Record<string, string | number>;
export interface Stream {
  enable(): void;
  disable(): void;
  send(event: string, fields: Fields): void;
}

export function webStream(id: string): Stream {
  const scope: Window & { dataLayer?: IArguments[] } = window;
  const flag = `ga-disable-${id}`;
  function tag(..._args: unknown[]) {
    scope.dataLayer?.push(arguments);
  }

  let script: HTMLScriptElement | undefined;
  let active = false;
  let loaded = false;
  function start() {
    if (!active) return;
    tag("js", new Date());
    tag("config", id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: location.origin + location.pathname,
    });
  }
  return {
    enable() {
      active = true;
      Reflect.set(scope, flag, false);
      if (loaded) return start();
      if (script) return;
      scope.dataLayer ??= [];
      script = document.createElement("script");
      script.async = true;
      script.onload = () => {
        loaded = true;
        start();
      };
      script.onerror = () => {
        script?.remove();
        script = undefined;
        console.warn("Gameplay statistics unavailable");
      };
      script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
      document.head.appendChild(script);
    },
    disable() {
      active = false;
      Reflect.set(scope, flag, true);
    },
    send(event, fields) {
      if (active && loaded) tag("event", event, { ...fields, send_to: id });
    },
  };
}
