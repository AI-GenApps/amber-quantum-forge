import type { ComponentChildren } from "preact";
import { useContext, useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { Owner } from "../Owner";
export function Sheet({
  title,
  back,
  children,
}: {
  title: string;
  back: () => void;
  children: ComponentChildren;
}) {
  const ref = useModal();
  return (
    <dialog
      ref={ref}
      class="game-sheet"
      aria-label="Game menu"
      onCancel={(e) => {
        e.preventDefault();
        back();
      }}
      onPointerDown={(e) => {
        if (e.target === ref.current) back();
      }}
    >
      <div class="sheet-content">
        <strong>{title}</strong>
        <button class="duo-button duo-button--primary" type="button" onClick={back}>
          Back to game
        </button>
        {children}
      </div>
    </dialog>
  );
}
export function useModal() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return ref;
}
export function useMenuBack(action: () => void) {
  const owner = useContext(Owner);
  useLayoutEffect(() => {
    if (!owner) return;
    const previous = owner.back;
    owner.back = action;
    return () => {
      if (owner.back === action) owner.back = previous;
    };
  });
}
