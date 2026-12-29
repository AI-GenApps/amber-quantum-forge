import type { ComponentProps } from "preact";
import { useEffect, useState } from "preact/hooks";

type Module = typeof import("./SearchResults");
let retryUrl: URL | undefined;
let loaded: Module | undefined;
let attempt = 0;

async function load(): Promise<Module> {
  if (loaded) return loaded;
  try {
    if (retryUrl) {
      retryUrl.searchParams.set("retry", String(++attempt));
      const url = retryUrl.href;
      loaded = (await import(url)) as Module;
    } else loaded = await import("./SearchResults");
    return loaded;
  } catch (error) {
    const resources = performance.getEntriesByType("resource");
    for (const resource of resources.reverse()) {
      const url = new URL(resource.name);
      if (
        url.origin === location.origin &&
        /^\/assets\/SearchResults-[\w-]+\.js$/.test(url.pathname)
      ) {
        retryUrl = url;
        break;
      }
    }
    throw error;
  }
}

export function Results(props: ComponentProps<Module["SearchResults"]> & { room: boolean }) {
  const [results, setResults] = useState(loaded);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const retry = () => {
    setFailed(false);
    setTries((count) => count + 1);
  };
  useEffect(() => {
    let live = true;
    void load().then(
      (module) => {
        if (live) setResults(module);
      },
      () => {
        if (live) {
          setFailed(true);
          window.addEventListener("online", retry, { once: true });
        }
      },
    );
    return () => {
      live = false;
      window.removeEventListener("online", retry);
    };
  }, [tries]);
  if (results) return <results.SearchResults {...props} />;
  if (!failed) return <p role="status">Finding games…</p>;
  return (
    <div class="search-error">
      <p role="alert">Couldn’t load search. Check your connection and try again.</p>
      <button class="duo-button" type="button" onClick={retry}>
        Retry
      </button>
      {tries > 0 && (
        <>
          <p>
            A new version may be available. Reload to update.
            {props.room ? " You may need to rejoin the room." : ""}
          </p>
          <button class="duo-button" type="button" onClick={() => location.reload()}>
            Reload
          </button>
        </>
      )}
    </div>
  );
}
