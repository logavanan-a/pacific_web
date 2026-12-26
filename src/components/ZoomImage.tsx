"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import styles from "./ZoomImage.module.css";

const MAX = 4;
const TAP_ZOOM = 2.5;

type View = { s: number; x: number; y: number };
const REST: View = { s: 1, x: 0, y: 0 };

/**
 * Fills its positioned parent. Mouse wheel or pinch zooms towards the pointer,
 * dragging pans, double-click or double-tap toggles. Remount (key) to reset.
 */
export function ZoomImage({ children }: { children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const viewRef = useRef<View>(REST);
  const [view, setView] = useState<View>(REST);
  const [dragging, setDragging] = useState(false);

  /** Scale to `s` keeping the point (cx, cy) still, then shift by (dx, dy). */
  const zoomAt = (s: number, cx: number, cy: number, dx = 0, dy = 0) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return;
    const current = viewRef.current;
    const scale = Math.min(MAX, Math.max(1, s));
    const fx = cx - box.left - box.width / 2;
    const fy = cy - box.top - box.height / 2;
    const limitX = (box.width * (scale - 1)) / 2;
    const limitY = (box.height * (scale - 1)) / 2;
    const ratio = scale / current.s;
    const next = {
      s: scale,
      x: Math.min(limitX, Math.max(-limitX, fx - (fx - current.x) * ratio + dx)),
      y: Math.min(limitY, Math.max(-limitY, fy - (fy - current.y) * ratio + dy)),
    };
    viewRef.current = next;
    setView(next);
  };

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const onWheel = (event: WheelEvent) => {
      // At normal size, scrolling down still scrolls the page.
      if (viewRef.current.s === 1 && event.deltaY > 0) return;
      event.preventDefault();
      event.stopPropagation(); // keep the smooth-scroll library out of it
      const delta = event.deltaMode === 1 ? event.deltaY * 32 : event.deltaY;
      zoomAt(viewRef.current.s * Math.exp(-delta * 0.0022), event.clientX, event.clientY);
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const last = pointers.current.get(event.pointerId);
    if (!last) return;
    const point = { x: event.clientX, y: event.clientY };
    const other = [...pointers.current.entries()].find(([key]) => key !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, point);
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(point.x - other.x, point.y - other.y);
      if (before > 0) {
        zoomAt(
          viewRef.current.s * (after / before),
          (point.x + other.x) / 2,
          (point.y + other.y) / 2,
          (point.x - last.x) / 2,
          (point.y - last.y) / 2,
        );
      }
    } else if (viewRef.current.s > 1) {
      zoomAt(viewRef.current.s, point.x, point.y, point.x - last.x, point.y - last.y);
    }
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (!pointers.current.size) setDragging(false);
  };

  const zoomed = view.s > 1;

  return (
    <div
      ref={boxRef}
      className={`${styles.box} ${zoomed ? styles.zoomed : ""} ${dragging ? styles.dragging : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDoubleClick={(event) => zoomAt(zoomed ? 1 : TAP_ZOOM, event.clientX, event.clientY)}
    >
      <div className={styles.inner} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}>
        {children}
      </div>
    </div>
  );
}
