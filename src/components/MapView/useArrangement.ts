import { useState, useRef, useEffect, type PointerEvent } from 'react';
import { z } from 'zod';
import { useUiStore } from '../../state/uiStore';
import type { Group, Position } from './arrange';
const localSchema = z.object({
  pins: z.record(z.string(), z.object({ x: z.number(), y: z.number() })),
  chains: z.array(z.object({ id: z.string(), name: z.string(), ids: z.array(z.string()) })),
});
type Book = z.infer<typeof localSchema>;
export type Chain = Book['chains'][number];
const storageKey = 'lem.constellations.v1';
function read() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) return localSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
  return { pins: {}, chains: [] } as Book;
}
export function useArrangement(
  groups: Group[],
  scene: string,
  w: number,
  h: number,
  focus: boolean,
) {
  const [book, update] = useState(read);
  const [active, edit] = useState(false);
  const [before, remember] = useState<Book['pins']>({});
  const [preview, move] = useState<{ id: string; p: Position } | null>(null);
  const [holding, hold] = useState(false);
  const start = useRef<{
    el: SVGGraphicsElement;
    pt: Position;
    base: Position;
    key: string;
    id: number;
    clientX: number;
    clientY: number;
  } | null>(null);
  const timer = useRef(0);
  const prompt = useUiStore((s) => s.pushToast);
  function save(next: Book) {
    if (!book) {
      prompt('error', '本机布局无法读取，保留原文件');
      return false;
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      update(next);
      return true;
    } catch {
      prompt('error', '未能保存到本机，请检查浏览器存储');
      return false;
    }
  }
  function saveChain(chain: Chain) {
    if (!book) return false;
    return save({ ...book, chains: [...book.chains.filter((c) => c.id !== chain.id), chain] });
  }
  function begin() {
    remember(book?.pins ?? {});
    edit(true);
  }
  function finish(cancel = false) {
    if (cancel && book) save({ ...book, pins: before });
    clear();
    edit(false);
  }
  function clear() {
    window.clearTimeout(timer.current);
    start.current = null;
    move(null);
    hold(false);
  }
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const prefix = JSON.stringify([scene, w < 690]) + '/';
  function pinned(key: string, fallback: Position, margin: number) {
    const id = prefix + key;
    const p = preview?.id === id ? preview.p : book?.pins[id];
    if (!p) return fallback;
    return {
      x: Math.max(margin, Math.min(w - margin, p.x * w)),
      y: Math.max(18, Math.min(h - 24, p.y * h)),
    };
  }
  const placed = groups.map((g) => {
    if (!focus) return { ...g, ...pinned(g.name, g, g.solo ? 44 : w < 690 ? 37 : 84) };
    return {
      ...g,
      points: g.points.map((o) => {
        const a = pinned(o.node.id, { x: o.x + g.x, y: o.y + g.y }, w < 690 ? 46 : 82);
        return { ...o, x: a.x - g.x, y: a.y - g.y };
      }),
    };
  });
  function coords(el: SVGGraphicsElement, e: PointerEvent) {
    const matrix = el.getScreenCTM();
    return matrix ? new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()) : null;
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    if (!e.isPrimary || e.button !== 0) {
      clear();
      return;
    }
    const target = e.target as SVGElement;
    const group = target.closest<SVGGElement>('[data-group]');
    const parent = group?.parentElement as unknown as SVGGraphicsElement;
    const g = placed.find((item) => item.name === group?.dataset.group);
    const key = focus ? target.closest<SVGGElement>('[data-point]')?.dataset.point : g?.name;
    if (!g || !parent || !key) return;
    const pt = coords(parent, e);
    if (!pt) return;
    const node = focus ? g.points.find((p) => p.node.id === key) : null;
    start.current = {
      el: parent,
      pt,
      base: { x: g.x + (node?.x ?? 0), y: g.y + (node?.y ?? 0) },
      key: prefix + key,
      id: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
    };
    if (active) {
      e.currentTarget.setPointerCapture(e.pointerId);
      hold(true);
    } else {
      timer.current = window.setTimeout(() => {
        begin();
        prompt('info', '已进入布局编辑，拖动后固定');
      }, 550);
    }
  }
  function shift(e: PointerEvent<SVGSVGElement>, released: boolean) {
    const from = start.current;
    if (!from || from.id !== e.pointerId) return;
    const q = coords(from.el, e);
    if (!q) {
      clear();
      return;
    }
    const dx = q.x - from.pt.x,
      dy = q.y - from.pt.y;
    if (!active) {
      if (released || Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 5) clear();
      return;
    }
    const p = { x: (from.base.x + dx) / w, y: (from.base.y + dy) / h };
    if (released) {
      if (book && Math.hypot(dx, dy) > 1) save({ ...book, pins: { ...book.pins, [from.key]: p } });
      clear();
    } else move({ id: from.key, p });
  }
  return {
    placed,
    chains: book?.chains ?? [],
    saveChain,
    active,
    holding,
    begin,
    finish,
    reset: () => {
      if (book)
        save({
          ...book,
          pins: Object.fromEntries(
            Object.entries(book.pins).filter(([id]) => !id.startsWith(prefix)),
          ),
        });
    },
    events: {
      onPointerDownCapture: down,
      onPointerMoveCapture: (e: PointerEvent<SVGSVGElement>) => shift(e, false),
      onPointerUpCapture: (e: PointerEvent<SVGSVGElement>) => shift(e, true),
      onPointerCancel: clear,
      onContextMenu: (e: React.MouseEvent) => {
        if (active) e.preventDefault();
      },
    },
  };
}
