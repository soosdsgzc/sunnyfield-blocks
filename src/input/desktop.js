import { DESKTOP_LABELS } from "./actions.js";
import { TEXT } from "../ui/text.js";
// Device adapters feed intents. A future touch adapter can implement the same shape.
export class DesktopInput {
  constructor(canvas, handlers) {
    this.labels = DESKTOP_LABELS;
    this.canvas = canvas;
    this.handlers = handlers;
    this.keys = new Set();
    this.primary = false;
    this.primaryPressed = false;
    this.secondary = false;
    this.jump = false;
    this.look = { x: 0, y: 0 };
    this.pointer = null;
    this.locked = false;
    this.active = false;
    window.addEventListener("keydown", (e) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.code === "Escape") {
        handlers.pause("escape");
        return;
      }
      if (e.target.matches("input,textarea,select")) return;
      if (
        !e.repeat &&
        !e.metaKey &&
        !e.ctrlKey &&
        (e.key === "?" || e.key === "？" || e.code === "Slash")
      ) {
        e.preventDefault();
        handlers.help?.();
        return;
      }
      if (
        this.active &&
        (((e.ctrlKey || e.metaKey) && ["KeyZ", "KeyY"].includes(e.code)) ||
          (e.code === "KeyT" && !e.ctrlKey && !e.metaKey))
      ) {
        e.preventDefault();
        if (!e.repeat) handlers.buildKey?.(e.code);
        return;
      }
      if ((e.code === "KeyJ" || e.code === "Tab") && !e.repeat) {
        e.preventDefault();
        handlers.journal?.();
        return;
      }
      if (e.code === "KeyB" && !e.repeat && !e.metaKey && !e.ctrlKey) {
        handlers.plans?.();
        return;
      }
      if (e.code === "KeyP" && !e.repeat && !e.metaKey && !e.ctrlKey) {
        handlers.pets?.();
        return;
      }
      if (e.code === "KeyK" && !e.repeat && !e.ctrlKey && !e.metaKey) {
        handlers.album?.();
        return;
      }
      if (e.code === "KeyH" && !e.repeat && !e.metaKey && !e.ctrlKey) {
        if (e.shiftKey) handlers.story?.();
        else handlers.home?.();
        return;
      }
      if (e.code === "KeyG" && !e.repeat && !e.metaKey && !e.ctrlKey) {
        handlers.atlas?.();
        return;
      }
      if (e.code === "KeyE" && !e.repeat) {
        handlers.inventory();
        return;
      }
      if (!this.active) return;
      // With pointer lock the cursor can't reach the task card. Leave browser zoom intact.
      if (
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        ["Minus", "Equal", "NumpadSubtract", "NumpadAdd"].includes(e.code)
      ) {
        if (!e.repeat)
          handlers.foldTask?.(
            e.code === "Minus" || e.code === "NumpadSubtract",
          );
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyW") {
        e.preventDefault();
        if (e.metaKey) return;
      }
      if (
        [
          "Space",
          "Tab",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ].includes(e.code)
      )
        e.preventDefault();
      if (!e.repeat) {
        if (e.code === "Space") {
          this.jump = true;
          handlers.space?.();
        }
        if (/^Digit[1-9]$/.test(e.code)) handlers.select(+e.code.slice(-1) - 1);
        if (e.code === "KeyV" || e.code === "F5") {
          e.preventDefault();
          handlers.view?.();
        }
        if (e.code === "KeyF") handlers.eat?.();
        if (e.code === "KeyM") handlers.mute();
        if (e.code === "F3") {
          e.preventDefault();
          handlers.debug();
        }
      }
      this.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.clear();
      handlers.pause("blur");
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.clear();
        handlers.pause("blur");
      }
    });
    document.addEventListener("pointerlockchange", () => {
      const was = this.locked;
      // A pending browser request may complete after the user opens a panel.
      const captured = document.pointerLockElement === canvas;
      this.locked = this.active && captured;
      if (!this.active && captured) document.exitPointerLock();
      if (was && !this.locked && this.active) handlers.pause("blur");
    });
    document.addEventListener("pointerlockerror", (e) => {
      e.preventDefault();
      handlers.lockError?.();
    });
    canvas.addEventListener("mousemove", (e) => {
      this.pointer = {
        x: (e.clientX / innerWidth) * 2 - 1,
        y: 1 - (e.clientY / innerHeight) * 2,
      };
      if (this.active && (this.locked || e.buttons === 4)) {
        this.look.x += e.movementX;
        this.look.y += e.movementY;
      }
    });
    canvas.addEventListener("mousedown", (e) => {
      if (!this.active) return;
      e.preventDefault();
      if (!this.locked) {
        this.lock();
        if (e.button === 0) handlers.focusTap?.();
        return;
      }
      if (e.button === 0) {
        this.primary = true;
        this.primaryPressed = true;
      }
      if (e.button === 1) handlers.pick?.();
      if (e.button === 2) {
        this.secondary = true;
        handlers.use();
      }
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.primary = false;
      if (e.button === 2) this.secondary = false;
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener(
      "wheel",
      (e) => {
        if (this.active) {
          e.preventDefault();
          handlers.wheel(Math.sign(e.deltaY));
        }
      },
      { passive: false },
    );
  }
  lock() {
    try {
      const r = this.canvas.requestPointerLock();
      r?.catch(() => this.handlers.lockError?.());
    } catch {
      this.handlers.lockError?.();
    }
  }
  clear() {
    this.keys.clear();
    this.primary = this.primaryPressed = this.secondary = this.jump = false;
    this.look.x = this.look.y = 0;
  }
  setActive(active, lock = true) {
    this.active = active;
    this.clear();
    if (active && lock) this.lock();
    if (!active) {
      // Clear our local flag synchronously: the release event may arrive after
      // a fast close/re-open and must not be treated as an unexpected Escape.
      this.locked = false;
      if (document.pointerLockElement === this.canvas)
        document.exitPointerLock();
    }
  }
  sample(ctrlSneak = false) {
    const k = this.keys;
    const value = {
      pointer: this.locked ? null : this.pointer,
      block: k.has("KeyR"),
      forward:
        +(k.has("KeyW") || k.has("ArrowUp")) -
        +(k.has("KeyS") || k.has("ArrowDown")),
      side:
        +(k.has("KeyD") || k.has("ArrowRight")) -
        +(k.has("KeyA") || k.has("ArrowLeft")),
      jump: this.jump,
      up: k.has("Space"),
      run: k.has("ShiftLeft") || k.has("ShiftRight"),
      sneak:
        k.has("KeyC") ||
        (ctrlSneak && (k.has("ControlLeft") || k.has("ControlRight"))),
      lookX: this.look.x,
      lookY: this.look.y,
      placeHeld: this.secondary,
      primary: this.primary,
      primaryPressed: this.primaryPressed,
    };
    this.primaryPressed = false;
    this.jump = false;
    this.look.x = this.look.y = 0;
    return value;
  }
}
