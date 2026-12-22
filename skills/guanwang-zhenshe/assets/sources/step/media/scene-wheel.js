"use strict";

// Each stop is [position in scene heights, duration from the previous stop in ms].
// Scroll the actual page so the sticky panels, scrollbar and history stay in sync.
window.bindSceneWheel = function (root, height, stops) {
  const enabled = matchMedia("(min-width: 821px) and (prefers-reduced-motion: no-preference)");
  let run = null, raf = 0, pending = 0;
  let lastWheel = -Infinity, continuousUntil = 0, sample = null, timer = 0;
  const tolerance = 2;

  function stop() {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    run = sample = null;
    pending = 0;
    lastWheel = -Infinity;
    continuousUntil = 0;
  }

  function path() {
    const size = height();
    const start = scrollY + root.getBoundingClientRect().top;
    return stops().map(([unit, ms]) => ({ y: Math.round(start + unit * size), ms }));
  }

  function play(points, index, direction) {
    if (!points[index]) return;
    const from = scrollY, to = points[index].y;
    const other = points[index - direction];
    const fraction = Math.min(1, Math.abs(to - from) / Math.abs(to - other.y));
    const ms = points[direction > 0 ? index : index + 1].ms;
    run = { points, index, direction, from, to, start: performance.now(),
      duration: Math.max(240, ms * Math.sqrt(fraction)), expected: from };
    raf = requestAnimationFrame(advance);
  }

  function advance(now) {
    const r = run;
    if (!r || Math.abs(scrollY - r.expected) > tolerance) return stop();
    const t = Math.min(1, Math.max(0, (now - r.start) / r.duration));
    const eased = t * t * (3 - 2 * t);
    r.expected = Math.round(r.from + (r.to - r.from) * eased);
    scrollTo({ top: r.expected, behavior: "instant" });
    if (t < 1) {
      raf = requestAnimationFrame(advance);
      return;
    }
    // Keep the final scroll event on the same clock as the preceding frames.
    raf = requestAnimationFrame(() => {
      run = null;
      if (pending) {
        pending = 0;
        play(r.points, r.index + r.direction, r.direction);
      }
    });
  }

  function step(direction) {
    if (run) {
      if (direction === run.direction) {
        // Buffer a single deliberate follow-up without building a long backlog.
        pending = 1;
      } else {
        const { points, index, direction: previous } = run;
        cancelAnimationFrame(raf);
        pending = 0;
        play(points, index - previous, direction);
      }
      return;
    }
    const points = path();
    if (direction > 0) {
      const next = points.findIndex(point => point.y > scrollY + tolerance);
      if (next > 0) play(points, next, direction);
    } else {
      let prev = points.length - 1;
      while (prev >= 0 && points[prev].y >= scrollY - tolerance) prev--;
      if (prev >= 0 && prev < points.length - 1) play(points, prev, direction);
    }
  }

  function wheel(e) {
    if (!enabled.matches || e.defaultPrevented || !e.cancelable ||
        e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !e.deltaY ||
        Math.abs(e.deltaX) >= Math.abs(e.deltaY) || document.querySelector("dialog[open]")) return;
    const dir = Math.sign(e.deltaY);
    const now = performance.now();
    const pixels = e.deltaMode === 0;
    const gap = now - lastWheel;
    lastWheel = now;
    // No browser flag distinguishes a trackpad from a wheel. Preserve native
    // scrolling for diagonal gestures and rapid, fine-grained pixel streams.
    if (pixels && (now < continuousUntil || e.deltaX !== 0) && !run) {
      if (sample) scrollBy({ top: sample.dy, behavior: "instant" });
      clearTimeout(timer);
      sample = null;
      continuousUntil = now + 170;
      return;
    }
    if (!run) {
      const bounds = root.getBoundingClientRect();
      if (dir > 0 ? bounds.top > tolerance || bounds.bottom <= tolerance
                  : bounds.top >= -tolerance || bounds.bottom < -tolerance) return;
    }
    if (sample) {
      clearTimeout(timer);
      const first = sample;
      sample = null;
      if (pixels && gap < 36 && (Math.abs(e.deltaY) < 40 || Math.abs(first.dy) < 10)) {
        continuousUntil = now + 170;
        scrollBy({ top: first.dy, behavior: "instant" });
        return;
      }
      step(Math.sign(first.dy));
    }
    e.preventDefault();
    if (run && dir === run.direction && gap < 115) return;
    if (!run && pixels && Math.abs(e.deltaY) < 40) {
      sample = {dy: e.deltaY};
      timer = setTimeout(() => { sample = null; step(dir); }, 36);
    } else {
      step(dir);
    }
  }

  addEventListener("wheel", wheel, { passive: false });
  // Video metadata also fires a non-bubbling resize. Only the window's own
  // resize invalidates the distances between chapters.
  addEventListener("resize", stop);
  for (const type of ["pointerdown","touchstart","pagehide","hashchange","popstate"]) {
    addEventListener(type, stop, { passive:true, capture:true });
  }
  addEventListener("keydown", e => {
    if (["Tab","Escape"," ","Home","End","ArrowUp","ArrowDown","PageUp","PageDown"].includes(e.key)) stop();
  }, true);
  enabled.addEventListener("change", stop);
  return { get active() { return !!run; } };
};
