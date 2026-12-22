// Who the pointer, the wheel and the keys are for: the interface sees them
// before the game. Each finger has its own element. Only scenes that are
// running answer.
import { Keybord } from '../core/input';
import { Pointer, PointerRouter, PointerState } from '../core/pointer';
import { Affine } from '../core/quads/affine';
import type { SceneEntity } from '../entities/entity';
import type { UiCanvas } from './ui-canvas';
import { UiControl, UiDirectionKey } from './ui-control';
import { UiElement } from './ui-element';
import { UiNavigation } from './ui-navigation';
import type { UiNode } from './ui-node';
import type { UiPoint } from './ui-rect';
import { UiScroll } from './ui-scroll';

/** A finger moves this far (CSS px) before a list slides and lets go of the button under it. */
const SLIDE_AFTER = 8;

/**
 * @interface Hit
 * @description Represents a successful hit detection result on a canvas.
 */
interface Hit { canvas: UiCanvas; node: UiNode | null }

/**
 * @interface Session
 * @description Holds the state for an active input session (e.g., a finger press or mouse drag).
 */
interface Session {
  canvas: UiCanvas;
  control: UiControl | null;
  scroll: UiScroll | null;
  sliding: boolean;
  /** Where the pointer was on the canvas, and when. */
  last: UiPoint;
  time: number;
  speed: UiPoint;
}
/**
 * @type {Record<string, UiDirectionKey>}
 * @description Maps keyboard arrow key strings to their corresponding UiDirectionKey enum values.
 */
const KEYS: Record<string, UiDirectionKey> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

/**
 * @class UiInteraction
 * @description Manages all user interface interactions across multiple canvases, handling input routing for pointers, keyboard, and mouse events.
 */
export class UiInteraction {
  /** @static @readonly @type {UiCanvas[]} */
  static readonly canvases: UiCanvas[] = [];
  /** @static @type {{ parent: SceneEntity; end(): void } | null} @description The currently active text field being edited. */
  static editing: { parent: SceneEntity; end(): void } | null = null;

  /** @static @private @type {Map<number, Session>} @description Map storing active input sessions keyed by pointer ID. */
  private static readonly sessions = new Map<number, Session>();
  /** @static @private @type {UiPoint | null} @description The current position of the mouse pointer. */
  private static mouse: UiPoint | null = null;
  /** @static @private @type {UiControl | null} @description The currently hovered UI control. */
  private static hovered: UiControl | null = null;
  /** @static @private @type {UiControl | null} @description The currently focused UI control (for keyboard navigation). */
  private static _focused: UiControl | null = null;

  /**
   * @static
   * @param {UiCanvas} canvas - The canvas to add to the interaction system.
   * @description Registers a canvas with the interaction system, setting up the necessary input routers.
   */
  static add(canvas: UiCanvas): void {
    if (!UiInteraction.canvases.includes(canvas)) UiInteraction.canvases.push(canvas);
    Pointer.router = UiInteraction.router;
    Keybord.router = UiInteraction.key;
  }

  /**
   * @static
   * @param {UiCanvas} canvas - The canvas to remove from the interaction system.
   * @description Unregisters a canvas and cleans up associated input handlers and state.
   */
  static remove(canvas: UiCanvas): void {
    const i = UiInteraction.canvases.indexOf(canvas);
    if (i >= 0) UiInteraction.canvases.splice(i, 1);
    // Its elements go with it.
    if (UiInteraction._focused && canvas.nodeOf(UiInteraction._focused.parent)) UiInteraction.focus(null);
    if (UiInteraction.hovered && canvas.nodeOf(UiInteraction.hovered.parent)) UiInteraction.setHovered(null);
    for (const [id, s] of UiInteraction.sessions) if (s.canvas === canvas) UiInteraction.sessions.delete(id);
    if (UiInteraction.canvases.length) return;
    UiInteraction.focus(null);
    UiInteraction.setHovered(null);
    Pointer.router = null;
    Keybord.router = null;
  }

  /**
   * @static
   * @returns {UiControl | null} The currently focused UI control.
   * @description Getter for the currently focused control, used for keyboard input targeting.
   */
  static get focused(): UiControl | null {
    return UiInteraction._focused;
  }

  /**
   * @static
   * @param {UiControl | null} control - The control to focus, or null to un-focus.
   * @description Sets the currently focused UI control, enabling or disabling focus state and revealing the element.
   */
  static focus(control: UiControl | null): void {
    if (UiInteraction._focused) UiInteraction._focused.focused = false;
    UiInteraction._focused = control;
    if (!control) return;
    control.focused = true;
    UiInteraction.reveal(control);
  }

  /**
   * @static
   * @param {UiCanvas} canvas - The canvas to update.
   * @param {number} elapsed - The time elapsed since the last frame in milliseconds.
   * @description Called by every canvas every frame to process UI updates, navigation, and input checks.
   */
  static update(canvas: UiCanvas, elapsed: number): void {
    if (canvas !== UiInteraction.answering()[0]) return;
    const control = UiInteraction._focused;
    if (control && (!control.enabled || !control.interactable)) UiInteraction.focus(null);
    // What is under a still mouse changes when a menu opens.
    if (UiInteraction.mouse && !UiInteraction.sessions.size) UiInteraction.hover(UiInteraction.mouse);
    UiNavigation.update(elapsed, (key) => UiInteraction.arrow(key), () => UiInteraction.submit());
  }

  /**
   * @static
   * @returns {UiCanvas | null} The modal canvas, if one exists.
   * @description Returns the topmost canvas that is currently modal.
   */
  static get modal(): UiCanvas | null {
    return UiInteraction.answering().find((c) => c.modal) ?? null;
  }

  // ---- The pointer ----

  /**
   * @static @private @type {PointerRouter} @description The router implementation for pointer events.
   */
  private static readonly router: PointerRouter = {
    down: (pointer) => UiInteraction.down(pointer),
    move: (pointer) => UiInteraction.move(pointer),
    up: (pointer, cancelled) => UiInteraction.up(pointer, cancelled),
    hover: (position) => UiInteraction.hover(position),
    wheel: (x, y, dx, dy) => UiInteraction.wheel(x, y, dx, dy),
  };

  /**
   * @static
   * @param {PointerState} pointer - The state of the pointer event (down).
   * @returns {boolean} True if the event was consumed by the UI system.
   * @description Handles pointer down events, initiating a new interaction session if a valid target is found.
   */
  private static down(pointer: PointerState): boolean {
    UiInteraction.mouse = pointer.type === 'mouse' ? { x: pointer.x, y: pointer.y } : null;
    const hit = UiInteraction.hit(pointer.x, pointer.y), control = UiInteraction.controlOf(hit?.node);
    if (UiInteraction.editing && UiInteraction.editing.parent !== control?.parent) UiInteraction.editing.end();
    UiInteraction.focus(null);
    if (!hit) return false;
    const at = hit.canvas.pointAt(pointer.x, pointer.y) ?? { x: 0, y: 0 };
    const usable = control?.interactable ? control : null, scroll = UiInteraction.scrollOf(hit.node);
    scroll?.throw(0, 0);
    UiInteraction.sessions.set(pointer.id, {
      canvas: hit.canvas, control: usable, scroll: usable?.drags ? null : scroll, sliding: false, last: { x: at.x, y: at.y }, time: pointer.startTime, speed: { x: 0, y: 0 },
    });
    if (usable) {
      usable.pressed = true;
      UiInteraction.send(hit.canvas, usable, at, (node, x, y) => usable.pointerDown(node, x, y));
    }
    return true;
  }

  /**
   * @static
   * @param {PointerState} pointer - The state of the pointer event (move).
   * @description Handles pointer move events, updating control states or managing scroll/slide interactions.
   */
  private static move(pointer: PointerState): void {
    const s = UiInteraction.sessions.get(pointer.id), at = s?.canvas.pointAt(pointer.x, pointer.y);
    if (!s || !at) return;
    if (s.scroll && !s.sliding && Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) > SLIDE_AFTER) {
      const { x, y } = s.scroll.limit;
      s.sliding = x > 0 || y > 0;
      if (s.sliding && s.control) {
        UiInteraction.release(s, false);
        s.control = null;
      }
    }
    if (s.sliding && s.scroll) {
      const node = s.canvas.nodeOf(s.scroll.parent), inverse = node && Affine.invert(node.matrix);
      if (inverse) {
        const [x0, y0] = Affine.apply(inverse, s.last.x, s.last.y), [x1, y1] = Affine.apply(inverse, at.x, at.y);
        s.scroll.scrollBy(x0 - x1, y0 - y1);
        const now = pointer.history[pointer.history.length - 1].time, dt = (now - s.time) / 1000;
        // The speed it is let go at: an average of the last moves.
        if (dt > 0) s.speed = { x: s.speed.x * 0.6 + ((x0 - x1) / dt) * 0.4, y: s.speed.y * 0.6 + ((y0 - y1) / dt) * 0.4 };
        s.time = now;
      }
    } else if (s.control) {
      const control = s.control;
      UiInteraction.send(s.canvas, control, at, (node, x, y) => control.pointerMove(node, x, y));
    }
    s.last = { x: at.x, y: at.y };
  }

  /**
   * @static
   * @param {PointerState} pointer - The state of the pointer event (up).
   * @param {boolean} cancelled - Whether the event was cancelled.
   * @description Handles pointer up events, releasing controls or triggering scroll throws based on movement.
   */
  private static up(pointer: PointerState, cancelled: boolean): void {
    const s = UiInteraction.sessions.get(pointer.id);
    if (!s) return;
    UiInteraction.sessions.delete(pointer.id);
    if (s.sliding) {
      // Held still before letting go: it stays there.
      const still = pointer.history.length < 2 || Pointer.velocity(pointer, 60).x === 0 && Pointer.velocity(pointer, 60).y === 0;
      if (!cancelled && !still) s.scroll?.throw(s.speed.x, s.speed.y);
      return;
    }
    const over = !cancelled && UiInteraction.controlOf(UiInteraction.hit(pointer.x, pointer.y)?.node) === s.control;
    UiInteraction.release(s, over);
  }

  /**
   * @static
   * @param {Session} s - The session to release.
   * @param {boolean} inside - True if the pointer is still over the control upon release.
   * @description Releases a pressed control, setting its state to false and calling the pointer up handler.
   */
  private static release(s: Session, inside: boolean): void {
    const { control, canvas } = s;
    if (!control) return;
    control.pressed = false;
    const node = canvas.nodeOf(control.parent);
    if (node) control.pointerUp(node, inside && control.enabled);
  }

  /**
   * @static
   * @param {UiPoint | null} position - The current pointer position, or null if no pointer is active.
   * @description Updates the hovered control based on the current pointer position.
   */
  private static hover(position: UiPoint | null): void {
    UiInteraction.mouse = position && { ...position };
    const control = position ? UiInteraction.controlOf(UiInteraction.hit(position.x, position.y)?.node) : null;
    UiInteraction.setHovered(control?.interactable ? control : null);
  }

  /**
   * @static
   * @param {UiControl | null} control - The control to set as hovered, or null to clear hover state.
   * @description Manages the visual state of hovered controls and updates the cursor style accordingly.
   */
  private static setHovered(control: UiControl | null): void {
    const before = UiInteraction.hovered;
    if (before === control) return;
    if (before) before.hovered = false;
    if (control) control.hovered = true;
    UiInteraction.hovered = control;
    const canvas = UiInteraction.canvases[0]?._gl?.canvas as HTMLCanvasElement | undefined;
    if (canvas?.style && !before !== !control) canvas.style.cursor = control ? 'pointer' : '';
  }

  /**
   * @static
   * @param {number} x - The X coordinate of the wheel event.
   * @param {number} y - The Y coordinate of the wheel event.
   * @param {number} dx - The horizontal scroll delta.
   * @param {number} dy - The vertical scroll delta.
   * @returns {boolean} True if the wheel event was consumed by any scrollable element.
   * @description Handles mouse wheel events, propagating scroll commands up the node hierarchy.
   */
  private static wheel(x: number, y: number, dx: number, dy: number): boolean {
    const hit = UiInteraction.hit(x, y);
    if (!hit) return false;
    for (let node = hit.node; node; node = node.parent) {
      const scroll = node.entity.getBehaviour(UiScroll);
      if (!scroll?.enabled) continue;
      const sideways = scroll.horizontal && !scroll.vertical;
      scroll.throw(0, 0);
      if (scroll.scrollBy(sideways ? dx || dy : dx, sideways ? 0 : dy)) return true;
    }
    // A list at its end, or a plain panel: the game's camera does not zoom behind it.
    return true;
  }

  // ---- Keys and gamepad ----

  /**
   * @static
   * @param {KeyboardEvent} event - The keyboard event that occurred.
   * @returns {boolean} True if the event was consumed by the UI system.
   * @description Routes keyboard events, handling arrow keys, Tab navigation, and Enter/Space submission.
   */
  private static readonly key = (event: KeyboardEvent): boolean => {
    const modal = UiInteraction.modal;
    if (!modal && !UiInteraction._focused) return false;
    const key = KEYS[event.key];
    if (key) return UiInteraction.arrow(key);
    if (event.key === 'Tab') return UiInteraction.tab(event.shiftKey);
    if ((event.key === 'Enter' || event.key === ' ') && UiInteraction._focused) {
      if (!event.repeat) UiInteraction.submit();
      return true;
    }
    return false;
  };

  /**
   * @static
   * @description Submits the currently focused control if it is enabled and interactable.
   */
  private static submit(): void {
    const control = UiInteraction._focused;
    if (control?.enabled && control.interactable) control.submit();
  }

  /**
   * @static
   * @param {UiDirectionKey} key - The direction key pressed (e.g., 'up', 'down').
   * @returns {boolean} True if focus was successfully moved.
   * @description Attempts to move focus to the next or previous control in the navigation order.
   */
  private static arrow(key: UiDirectionKey): boolean {
    const focused = UiInteraction._focused;
    if (focused?.arrow(key)) return true;
    const controls = UiInteraction.controls();
    if (!controls.length) return false;
    const from = controls.find((c) => c.control === focused);
    const next = from ? UiNavigation.next(from.node, controls.map((c) => c.node), key) : controls[0].node;
    if (next) UiInteraction.focus(controls.find((c) => c.node === next)!.control);
    return true;
  }

  /**
   * @static
   * @param {boolean} back - If true, navigates backward; otherwise, navigates forward.
   * @returns {boolean} True if focus was successfully moved.
   * @description Handles Tab key navigation between interactive controls.
   */
  private static tab(back: boolean): boolean {
    const controls = UiInteraction.controls();
    if (!controls.length) return false;
    const i = controls.findIndex((c) => c.control === UiInteraction._focused), n = controls.length;
    UiInteraction.focus(controls[i < 0 ? (back ? n - 1 : 0) : (i + (back ? -1 : 1) + n) % n].control);
    return true;
  }

  /**
   * @static
   * @returns {{ control: UiControl; node: UiNode }[]} An array of all currently visible and interactable UI controls within the active canvas context.
   * @description Gathers all relevant UI controls for navigation purposes.
   */
  private static controls(): { control: UiControl; node: UiNode }[] {
    const canvas = UiInteraction.modal ?? UiInteraction.canvasOf(UiInteraction._focused);
    const out: { control: UiControl; node: UiNode }[] = [];
    for (const node of canvas?.nodes ?? []) {
      const control = node.entity.getBehaviour(UiControl);
      if (control?.enabled && control.interactable && node.opacity > 0) out.push({ control, node });
    }
    return out;
  }

  /**
   * @static
   * @param {UiControl} control - The control whose elements need to be revealed.
   * @description Iterates up the node hierarchy, calling the reveal method on any ancestor that implements UiScroll to ensure the control is visible.
   */
  private static reveal(control: UiControl): void {
    const node = UiInteraction.canvasOf(control)?.nodeOf(control.parent);
    if (!node) return;
    let { x, y } = node;
    for (let up = node.parent; up; up = up.parent) {
      up.entity.getBehaviour(UiScroll)?.reveal({ x, y, width: node.width, height: node.height });
      x += up.x;
      y += up.y;
    }
  }

  // ---- What is where ----

  /**
   * @static
   * @returns {UiCanvas[]} An array of canvases that are currently active and ready to receive input, ordered from top to bottom.
   * @description Determines the correct order of canvases to process input against, respecting modal states and drawing order.
   */
  private static answering(): UiCanvas[] {
    const running = UiInteraction.canvases.filter((c) => c.shown && c.parent.scene?.isRunning);
    const rank = (c: UiCanvas) => (c.mode === 'screen' ? c.order : -Infinity);
    // Of two with the same order, the one drawn last is on top.
    return running.reverse().sort((a, b) => (rank(b) === rank(a) ? 0 : rank(b) - rank(a)));
  }

  /**
   * @static
   * @param {number} x - The X coordinate of the input point.
   * @param {number} y - The Y coordinate of the input point.
   * @returns {Hit | null} The hit result, prioritizing screen canvases, then checking world canvases for nearest hit.
   * @description Determines which canvas and node is under the given coordinates, respecting layering and modal states.
   */
  private static hit(x: number, y: number): Hit | null {
    const canvases = UiInteraction.answering();
    for (const canvas of canvases) {
      if (canvas.mode !== 'screen') continue;
      const at = canvas.pointAt(x, y), node = at && UiInteraction.nodeAt(canvas, at);
      if (node) return { canvas, node };
      if (canvas.modal) return { canvas, node: null };
    }
    let nearest: (Hit & { distance: number }) | null = null;
    for (const canvas of canvases) {
      const at = canvas.mode === 'world' ? canvas.pointAt(x, y) : null, node = at && UiInteraction.nodeAt(canvas, at);
      if (node && (!nearest || at!.distance < nearest.distance)) nearest = { canvas, node, distance: at!.distance };
    }
    return nearest;
  }

  /**
   * @static
   * @param {UiCanvas} canvas - The canvas to check against.
   * @param {UiPoint} at - The point in canvas coordinates.
   * @returns {UiNode | null} The topmost node at the given point that blocks pointer events.
   * @description Performs a raycast check on the canvas nodes, respecting clipping, opacity, and pointer blocking elements.
   */
  static nodeAt(canvas: UiCanvas, at: UiPoint): UiNode | null {
    for (let i = canvas.nodes.length - 1; i >= 0; i--) {
      const node = canvas.nodes[i], [left, top, right, bottom] = node.clip;
      if (node.opacity <= 0 || at.x < left || at.x > right || at.y < top || at.y > bottom) continue;
      if (!node.entity.behaviours.some((b) => b instanceof UiElement && b.active && b.blocksPointer)) continue;
      const inverse = Affine.invert(node.matrix);
      if (!inverse) continue;
      const [x, y] = Affine.apply(inverse, at.x, at.y);
      if (x >= 0 && y >= 0 && x <= node.width && y <= node.height) return node;
    }
    return null;
  }

  /**
   * @static
   * @param {UiNode | null | undefined} node - The node to start traversal from.
   * @returns {UiControl | null} The highest active UiControl found by traversing up the parent chain.
   * @description Finds the UI control associated with the node or any of its ancestors.
   */
  private static controlOf(node: UiNode | null | undefined): UiControl | null {
    for (let n = node; n; n = n.parent) {
      const control = n.entity.getBehaviour(UiControl);
      if (control?.active) return control;
    }
    return null;
  }

  /**
   * @static
   * @param {UiNode | null} node - The node to start traversal from.
   * @returns {UiScroll | null} The highest active UiScroll behaviour found by traversing up the parent chain.
   * @description Finds the scroll behaviour associated with the node or any of its ancestors.
   */
  private static scrollOf(node: UiNode | null): UiScroll | null {
    for (let n = node; n; n = n.parent) {
      const scroll = n.entity.getBehaviour(UiScroll);
      if (scroll?.active) return scroll;
    }
    return null;
  }

  /**
   * @static
   * @param {UiControl | null} control - The control whose canvas is needed.
   * @returns {UiCanvas | null} The canvas associated with the control's parent node.
   * @description Retrieves the canvas hosting the parent of the given control.
   */
  private static canvasOf(control: UiControl | null): UiCanvas | null {
    return (control && UiInteraction.canvases.find((c) => c.nodeOf(control.parent))) ?? null;
  }

  /**
   * @static
   * @param {UiCanvas} canvas - The canvas context.
   * @param {UiControl} control - The control being interacted with.
   * @param {UiPoint} at - The point in canvas coordinates.
   * @param {(node: UiNode, x: number, y: number) => void} call - The function to execute, which receives coordinates transformed into the control's local space.
   * @description Sends an event (like pointerMove or pointerDown) to a control, transforming the global coordinates into the control's local coordinate system.
   */
  private static send(canvas: UiCanvas, control: UiControl, at: UiPoint, call: (node: UiNode, x: number, y: number) => void): void {
    const node = canvas.nodeOf(control.parent), inverse = node && Affine.invert(node.matrix);
    if (inverse) call(node!, ...Affine.apply(inverse, at.x, at.y));
  }
}