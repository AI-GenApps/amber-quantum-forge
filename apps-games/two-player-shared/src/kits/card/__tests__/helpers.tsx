import { render } from "preact";

export const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

/** Mounts a vnode in a fresh host; `unmount` removes it. */
export const mount = (vnode: Parameters<typeof render>[0]) => {
  const host = document.createElement("div");
  document.body.append(host);
  render(vnode, host);
  return {
    host,
    rerender: (next: Parameters<typeof render>[0]) => render(next, host),
    unmount: () => {
      render(null, host);
      host.remove();
    },
  };
};

export const click = (el: Element | null): void => {
  if (!el) throw new Error("element not found");
  el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
};
