import { useEffect, useRef, useState } from "react";
import { Minus, Square, Copy, X, Sun, Moon, Monitor } from "lucide-react";
import { useTheme } from "../hooks/useTheme";

const win = () => import("@tauri-apps/api/window").then(m => m.getCurrentWindow());

export default function TitleBar() {
  const { theme, resolvedTheme, cycleTheme } = useTheme();
  const [maximized, setMaximized] = useState(false);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const dragging = useRef(false);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    win().then(async w => {
      setMaximized(await w.isMaximized());
      const fn = await w.onResized(async () => setMaximized(await w.isMaximized()));
      if (disposed) fn(); else unlisten = fn;
    }).catch(() => {});
    return () => { disposed = true; unlisten?.(); };
  }, []);

  const action = (fn: (w: Awaited<ReturnType<typeof win>>) => Promise<unknown>) =>
    win().then(fn).catch(() => {});

  // 不依赖 data-tauri-drag-region：它在 mousedown 就进入原生拖动，双击收不到事件。
  // 改为移动超过阈值才 startDragging，原地双击交给 onDoubleClick。
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragStart.current = { x: e.screenX, y: e.screenY };
    dragging.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = dragStart.current;
    if (!s || dragging.current) return;
    if (Math.abs(e.screenX - s.x) > 5 || Math.abs(e.screenY - s.y) > 5) {
      dragging.current = true;
      dragStart.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      action(w => w.startDragging());
    }
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStart.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const btn = "w-11 flex items-center justify-center transition-colors hover:text-[hsl(var(--sidebar-text))] text-[hsl(var(--sidebar-text-muted))]";
  const themeLabel = theme === "light" ? "浅色" : theme === "dark" ? "深色" : "系统";
  const themeTitle =
    theme === "light"
      ? "浅色模式（点击切换深色）"
      : theme === "dark"
        ? "深色模式（点击跟随系统）"
        : `跟随系统（当前${resolvedTheme === "dark" ? "深色" : "浅色"}，点击切换浅色）`;

  return (
    <div
      className="h-9 shrink-0 flex items-stretch select-none border-b"
      style={{ backgroundColor: "hsl(var(--sidebar-bg))", borderColor: "hsl(var(--sidebar-border))" }}
    >
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => action(w => w.toggleMaximize())}
        className="flex items-center gap-2 px-3 flex-1 min-w-0"
      >
        <img src="/open-inspection-mark.svg" alt="" draggable={false} className="h-4 w-4 shrink-0 pointer-events-none" />
        <span className="text-[11px] font-medium truncate pointer-events-none" style={{ color: "hsl(var(--sidebar-text-muted))" }}>
          AI巡检助手
        </span>
      </div>
      <div className="flex items-stretch">
        <button
          onClick={cycleTheme}
          className="px-2.5 flex items-center gap-1.5 transition-colors text-[hsl(var(--sidebar-text-muted))] hover:text-[hsl(var(--sidebar-text))] hover:bg-[hsl(var(--sidebar-hover))]"
          title={themeTitle}
        >
          {theme === "light" && <Sun size={13} />}
          {theme === "dark" && <Moon size={13} />}
          {theme === "system" && <Monitor size={13} />}
          <span className="text-[11px]">{themeLabel}</span>
        </button>
        <span className="w-px h-3.5 self-center mx-0.5" style={{ backgroundColor: "hsl(var(--sidebar-border))" }} />
        <button onClick={() => action(w => w.minimize())} className={`${btn} hover:bg-[hsl(var(--sidebar-hover))]`} title="最小化">
          <Minus size={14} />
        </button>
        <button onClick={() => action(w => w.toggleMaximize())} className={`${btn} hover:bg-[hsl(var(--sidebar-hover))]`} title={maximized ? "还原" : "最大化"}>
          {maximized ? <Copy size={12} /> : <Square size={12} />}
        </button>
        <button onClick={() => action(w => w.close())} className={`${btn} hover:bg-[#e81123] hover:text-white`} title="关闭">
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
