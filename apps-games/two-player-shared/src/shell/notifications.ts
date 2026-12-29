export type NotificationTone = "info" | "success" | "warning" | "error";

export interface NotificationAction {
  readonly label: string;
  readonly primary?: boolean;
  readonly onClick: () => void;
}

export interface NotificationItem {
  readonly id: string;
  readonly text: string;
  readonly detail?: string;
  readonly tone?: NotificationTone;
  readonly persistent?: boolean;
  readonly actions?: readonly NotificationAction[];
}

export type NotificationInput = Omit<NotificationItem, "id"> & {
  readonly id?: string;
  readonly duration?: number;
};

let items: NotificationItem[] = [];
let sequence = 0;
const timers = new Map<string, number>();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getNotifications(): readonly NotificationItem[] {
  return items;
}

export function subscribeNotifications(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function dismissNotification(id: string): void {
  const timer = timers.get(id);
  if (timer !== undefined) {
    clearTimeout(timer);
    timers.delete(id);
  }
  const next = items.filter((item) => item.id !== id);
  if (next.length === items.length) return;
  items = next;
  emit();
}

export function clearNotifications(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  if (!items.length) return;
  items = [];
  emit();
}

export function notify(input: NotificationInput): string {
  const id = input.id ?? `duo-note-${++sequence}`;
  const prev = timers.get(id);
  if (prev !== undefined) {
    clearTimeout(prev);
    timers.delete(id);
  }
  const entry: NotificationItem = {
    id,
    text: input.text,
    ...(input.detail ? { detail: input.detail } : {}),
    tone: input.tone ?? "info",
    ...(input.persistent ? { persistent: true } : {}),
    ...(input.actions?.length ? { actions: input.actions } : {}),
  };
  const index = items.findIndex((item) => item.id === id);
  items =
    index >= 0
      ? [...items.slice(0, index), entry, ...items.slice(index + 1)]
      : [entry, ...items].filter((item, i) => item.persistent || i < 4);
  emit();
  if (!entry.persistent && typeof window !== "undefined") {
    const duration = input.duration ?? 3500;
    const handle = window.setTimeout(() => dismissNotification(id), duration);
    timers.set(id, handle);
  }
  return id;
}
