import { Toast } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSignal } from "../state/signal";

let counter = 0;

/** Shows a short message at the bottom of the screen. */
export const useToastApi = (): ((message: string) => void) => {
  const { toast } = useApp();
  return (message) => {
    counter += 1;
    toast.set({ id: counter, message });
  };
};

export function ToastHost() {
  const { toast } = useApp();
  const current = useSignal(toast);
  if (!current) return null;
  return <Toast key={current.id} message={current.message} onDismiss={() => toast.set(null)} />;
}
