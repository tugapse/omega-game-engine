// Puts an element's children one after the other: in a row, a column or a grid.
import { UiBehaviour } from './ui-behaviour';
import type { UiBox, UiPoint } from './ui-rect';

export type UiDirection = 'row' | 'column' | 'grid';
/** Where children go across the layout. */
export type UiAlign = 'start' | 'center' | 'end' | 'stretch';
/** Where they go along it, when there is room left. */
export type UiJustify = 'start' | 'center' | 'end' | 'between';
export interface UiSides { left: number; top: number; right: number; bottom: number }

/** What the layout needs to know of a child. */
export interface UiLayoutItem {
  width: number;
  height: number;
  grow: number;
}

export class UiLayout extends UiBehaviour {
  static override instanciate(): UiLayout {
    return new UiLayout();
  }

  protected override _className = 'UiLayout';

  direction: UiDirection = 'column';
  /** Space between children. */
  gap = 8;
  /** Space around them. */
  padding: UiSides = { left: 8, top: 8, right: 8, bottom: 8 };
  align: UiAlign = 'start';
  justify: UiJustify = 'start';
  /** Grid: how many columns; 0: as many as fit. */
  columns = 0;
  /** Grid: the size of its cells. */
  cell: UiPoint = { x: 64, y: 64 };

  override get savedFields(): readonly string[] {
    return ['direction', 'gap', 'padding', 'align', 'justify', 'columns', 'cell'];
  }

  /** The size that holds the children, padding included. In a grid, `width` decides the columns. */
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

  /** Each child's box. */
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

  private columnsIn(width: number): number {
    if (this.columns > 0) return Math.round(this.columns);
    return Math.max(1, Math.floor((width - this.padding.left - this.padding.right + this.gap + 1e-3) / (this.cell.x + this.gap)));
  }
}
