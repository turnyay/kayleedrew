import type { CursorKind, Hotspot } from "./world";

const CURSORS: CursorKind[] = ["inspect", "hand", "talk", "walk", "look", "n", "e", "s", "w"];
const actions: Record<string, string> = {
  KeyI: "bag",
  KeyM: "map",
  KeyN: "book",
  KeyP: "phone",
  KeyT: "clock",
  KeyF: "uv",
};
export function bindControls(
  canvas: HTMLCanvasElement,
  world: {
    pointerDown(event: PointerEvent): void;
    pointerMove(event: PointerEvent): void;
    pointerUp(event: PointerEvent): { id?: string; immediate?: boolean } | null;
    wheel(event: WheelEvent): void;
    hover: { kind: CursorKind; label: string } | null;
    halt(): void;
    key(down: boolean, code: string): void;
    resize(): void;
    nearest(): Hotspot | null;
  },
  ui: { modal: HTMLElement; setTip(text: string): void },
  hooks: {
    phase(): string;
    testing(): boolean;
    save(): void;
    toggleTest(): void;
    stopTest(): void;
    interact(id: string): void;
    hudAct(action: string): void;
    closePanel(): void;
  },
) {
  canvas.addEventListener("pointerdown", (event) => {
    hooks.stopTest();
    world.pointerDown(event);
  });
  ui.modal.addEventListener("pointerdown", () => hooks.stopTest());
  ui.modal.addEventListener("input", () => hooks.stopTest());
  ui.modal.addEventListener(
    "click",
    (event) => {
      if (event.isTrusted) hooks.stopTest();
    },
    true,
  );
  canvas.addEventListener("pointermove", (event) => {
    world.pointerMove(event);
    paintCursor();
    ui.setTip(hooks.phase() === "play" ? world.hover?.label || "" : "");
  });
  canvas.addEventListener("pointerup", (event) => {
    const tap = world.pointerUp(event);
    if (hooks.phase() !== "play") {
      world.halt();
      return;
    }
    if (tap?.immediate && tap.id) hooks.interact(tap.id);
  });
  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      world.wheel(event);
    },
    { passive: false },
  );
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  window.addEventListener("resize", () => world.resize());
  window.addEventListener("blur", () => {
    if (!hooks.testing()) world.halt();
  });
  window.addEventListener("pagehide", () => {
    hooks.save();
  });
  window.addEventListener("keydown", (event) => onKey(event, true));
  window.addEventListener("keyup", (event) => onKey(event, false));

  function paintCursor() {
    for (const kind of CURSORS) canvas.classList.remove(`cur-${kind}`);
    const kind = hooks.phase() === "play" ? world.hover?.kind : "look";
    if (kind) canvas.classList.add(`cur-${kind}`);
  }

  function onKey(event: KeyboardEvent, down: boolean) {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
    if (!down) {
      world.key(false, event.code);
      return;
    }
    if (hooks.testing() && event.code === "Escape") {
      hooks.toggleTest();
      return;
    }
    if (
      hooks.testing() &&
      (event.code.startsWith("Key") ||
        event.code.startsWith("Arrow") ||
        event.code === "Enter" ||
        event.code === "Space")
    ) {
      if (target?.closest?.("[data-act=auto]") && (event.code === "Enter" || event.code === "Space")) return;
      hooks.stopTest();
    }
    if (event.code === "Escape") {
      if (hooks.phase() !== "title" && hooks.phase() !== "fatal") hooks.closePanel();
      return;
    }
    if (hooks.phase() !== "play") return;
    if (event.code === "KeyV" && !event.repeat) {
      hooks.hudAct("view");
      return;
    }
    if (event.code === "KeyE") {
      const near = world.nearest();
      if (near) hooks.interact(near.id);
      return;
    }
    const action = actions[event.code];
    if (action) {
      event.preventDefault();
      hooks.hudAct(action);
    } else world.key(true, event.code);
  }
}
