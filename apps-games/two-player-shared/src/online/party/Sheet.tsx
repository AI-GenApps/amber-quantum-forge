import type { ComponentChildren } from "preact";
import { useContext, useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { Owner } from "../Owner";
import { partyText } from "./messages/party";
export function Sheet({
  title,
  back,
  children,
  confirming = false,
  description,
}: {
  title: string;
  back: () => void;
  children: ComponentChildren;
  confirming?: boolean;
  description?: ComponentChildren;
}) {
  const ref = useModal();
  return (
    <dialog
      ref={ref}
      class="game-sheet"
      aria-describedby={confirming ? "change-description" : undefined}
      aria-label={confirming ? partyText.changeQuestion : partyText.gameMenu}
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
        {confirming && (
          <div id="change-description" style={{ overflowWrap: "anywhere" }}>
            {description}
          </div>
        )}
        <button class="duo-button duo-button--primary" type="button" onClick={back}>
          {confirming ? partyText.keepPlaying : partyText.backToGame}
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
