// Puts an element's children one after the other: in a row, a column or a grid.
import { UiBehaviour } from './ui-behaviour';
import type { UiBox, UiPoint } from './ui-rect';

/**
 * @type {('row' | 'column' | 'grid')}
 * Defines the primary direction in which children are laid out.
 */
export type UiDirection = 'row' | 'column' | 'grid';
/**
 * @type {('start' | 'center' | 'end' | 'stretch')}
 * Determines how children are aligned along the cross-axis.
 */
export type UiAlign = 'start' | 'center' | 'end' | 'stretch';
/**
 * @type {('start' | 'center' | 'end' | 'between')}
 * Determines how children are distributed along the main-axis when extra space is available.
 */
export type UiJustify = 'start' | 'center' | 'end' | 'between';
/**
 * Defines the spacing offsets for the four sides of an element.
 * @property {number} left - The left padding/margin.
 * @property {number} top - The top padding/margin.
 * @property {number} right - The right padding/margin.
 * @property {number} bottom - The bottom padding/margin.
 */
export interface UiSides { left: number; top: number; right: number; bottom: number }

/**
 * Defines the required dimensions and growth factor for a child element within the layout.
 * @interface
 */
export interface UiLayoutItem {
  /** The intrinsic width of the item. */
  width: number;
  /** The intrinsic height of the item. */
  height: number;
  /** The factor by which the item should grow relative to others if extra space is available. */
  grow: number;
}

/**
 * A layout manager that arranges child elements either in a row, a column, or a grid.
 * It handles spacing, alignment, and size distribution based on the defined direction.
 * @extends UiBehaviour
 */
export class UiLayout extends UiBehaviour {
  /**
   * Creates a new instance of UiLayout.
   * @returns {UiLayout} A new UiLayout instance.
   */
  static override instanciate(): UiLayout {
    return new UiLayout();
  }

  protected override _className = 'UiLayout';

  /** The primary direction of layout ('row', 'column', or 'grid'). Defaults to 'column'. */
  direction: UiDirection = 'column';
  /** Space inserted between adjacent children elements. Defaults to 8. */
  gap = 8;
  /** Space around the entire content area (padding). Defaults to 8 on all sides. */
  padding: UiSides = { left: 8, top: 8, right: 8, bottom: 8 };
  /** Alignment along the cross-axis. Defaults to 'start'. */
  align: UiAlign = 'start';
  /** Justification along the main-axis. Defaults to 'start'. */
  justify: UiJustify = 'start';
  /** Grid configuration: the desired number of columns. 0 means as many as fit. */
  columns = 0;
  /** Grid configuration: the fixed size of each cell. */
  cell: UiPoint = { x: 64, y: 64 };

  /**
   * Returns an array of fields that should be saved when serializing the component state.
   * @returns {readonly string[]} An array of field names.
   */
  override get savedFields(): readonly string[] {
    return ['direction', 'gap', 'padding', 'align', 'justify', 'columns', 'cell'];
  }

  /**
   * Calculates the total size required by the content, including padding, based on the provided width.
   * In a grid layout, the width parameter is used to determine the number of columns.
   * @param {readonly UiLayoutItem[]} items - The list of items to be laid out.
   * @param {number} width - The available width of the container.
   * @returns {UiPoint} The total required size {x, y}.
   */
  contentSize(items: readonly UiLayoutItem[], width: number): UiPoint {
    const p = this.padding, across = p.left + p.right, down = p.top + p.bottom;
    if (this.direction === 'grid') {
      const columns = Math.min(this.columnsIn(width), Math.max(1, items.length)), rows = Math.ceil(items.length / columns);
      return {
        x: across + columns * this.cell.x + (columns - 1) * this.gap,
        y: down + rows * this.cell.y + Math.max(0, rows - 1) * this.gap,
      };
    }
    const gaps = Math.max(0, items.length - 1) * this.gap, sum = (k: 'width' | 'height') => items.reduce((s, i) => s + i[k], 0);
    const most = (k: 'width' | 'height') => items.reduce((s, i) => Math.max(s, i[k]), 0);
    return this.direction === 'row'
      ? { x: across + sum('width') + gaps, y: down + most('height') }
      : { x: across + most('width'), y: down + sum('height') + gaps };
  }

  /**
   * Determines the final bounding boxes (UiBox) for each child item given the container's dimensions.
   * @param {readonly UiLayoutItem[]} items - The list of items to be arranged.
   * @param {number} width - The available width of the container.
   * @param {number} height - The available height of the container.
   * @returns {UiBox[]} An array of calculated bounding boxes for each item.
   */
  arrange(items: readonly UiLayoutItem[], width: number, height: number): UiBox[] {
    const p = this.padding;
    if (this.direction === 'grid') {
      const columns = this.columnsIn(width);
      const used = Math.min(columns, items.length) * (this.cell.x + this.gap) - this.gap;
      const start = p.left + Math.max(0, width - p.left - p.right - used) * (this.justify === 'center' ? 0.5 : this.justify === 'end' ? 1 : 0);
      return items.map((_, i) => ({
        x: start + (i % columns) * (this.cell.x + this.gap),
        y: p.top + Math.floor(i / columns) * (this.cell.y + this.gap),
        width: this.cell.x, height: this.cell.y,
      }));
    }
    const row = this.direction === 'row', main = row ? 'width' : 'height', cross = row ? 'height' : 'width';
    const room = row ? width - p.left - p.right : height - p.top - p.bottom;
    const breadth = row ? height - p.top - p.bottom : width - p.left - p.right;
    const free = room - items.reduce((s, i) => s + i[main], 0) - Math.max(0, items.length - 1) * this.gap;
    const shares = items.reduce((s, i) => s + Math.max(0, i.grow), 0), spare = shares ? 0 : free;
    let at = (row ? p.left : p.top) + (this.justify === 'center' ? spare / 2 : this.justify === 'end' ? spare : 0);
    const gap = this.gap + (this.justify === 'between' && items.length > 1 ? Math.max(0, spare) / (items.length - 1) : 0);
    return items.map((item) => {
      // With too little room, those that grow are the ones that shrink.
      const length = Math.max(0, item[main] + (shares ? (free * Math.max(0, item.grow)) / shares : 0));
      const thick = this.align === 'stretch' ? Math.max(0, breadth) : item[cross];
      const side = (row ? p.top : p.left) + (this.align === 'center' ? (breadth - thick) / 2 : this.align === 'end' ? breadth - thick : 0);
      const box = row ? { x: at, y: side, width: length, height: thick } : { x: side, y: at, width: thick, height: length };
      at += length + gap;
      return box;
    });
  }

  /**
   * Calculates the number of columns that can fit within the given width for grid layouts.
   * @param {number} width - The available width of the container.
   * @returns {number} The calculated number of columns.
   */
  private columnsIn(width: number): number {
    if (this.columns > 0) return Math.round(this.columns);
    return Math.max(1, Math.floor((width - this.padding.left - this.padding.right + this.gap + 1e-3) / (this.cell.x + this.gap)));
  }
}