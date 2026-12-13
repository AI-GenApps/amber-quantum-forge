import { type ComponentChild, render } from "preact";
import { act } from "preact/test-utils";

export interface View {
  readonly container: HTMLElement;
  unmount(): void;
}

export const show = async (vnode: ComponentChild): Promise<View> => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  await act(() => render(vnode, container));
  return {
    container,
    unmount: () => {
      render(null, container);
      container.remove();
    },
  };
};

/** Lets pending promises and effects settle. */
export const settle = async (): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

export const click = async (element: Element | null | undefined): Promise<void> => {
  if (!element) throw new Error("nothing to click");
  await act(() => (element as HTMLElement).click());
  await settle();
};

/** The button whose text is exactly `text`, else the first one that contains it. */
export const byText = (root: ParentNode, text: string): HTMLElement | null => {
  const buttons = [...root.querySelectorAll<HTMLElement>("button")];
  return (
    buttons.find((el) => el.textContent?.trim() === text) ??
    buttons.find((el) => el.textContent?.includes(text)) ??
    null
  );
};
