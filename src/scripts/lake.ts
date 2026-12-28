import gsap from "gsap";

type Edge = "left" | "right" | "top" | "bottom";

function entryEdge(event: PointerEvent, bounds: DOMRect): Edge {
  const x = (event.clientX - bounds.left) / bounds.width - .5;
  const y = (event.clientY - bounds.top) / bounds.height - .5;
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? "left" : "right";
  return y < 0 ? "top" : "bottom";
}

function setupReveal(scene: SVGSVGElement, container: SVGGElement): void {
  const gradient = container.querySelector<SVGLinearGradientElement>("#lake-sweep");
  const layer = container.querySelector<SVGGElement>("#lake-reveal-layer");
  const frame = scene.parentElement;
  if (!gradient || !layer || !frame) return;
  const sweepGradient = gradient;
  const revealLayer = layer;
  const revealFrame = frame;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const progress = { value: 0 };
  let edge: Edge = "left";
  let inside = false;
  let touchPreview = 0;

  function paint(): void {
    const horizontal = edge === "left" || edge === "right";
    const reversed = edge === "right" || edge === "bottom";
    const feather = horizontal ? .48 : .7;
    // Start with a feathered sliver visible at the entry edge.
    const lead = feather * .25;
    const front = lead + progress.value * (1 + feather - lead);
    const start = reversed ? 1 - front + feather : front - feather;
    const end = reversed ? 1 - front : front;
    sweepGradient.setAttribute("x1", String(horizontal ? start : 0));
    sweepGradient.setAttribute("x2", String(horizontal ? end : 0));
    sweepGradient.setAttribute("y1", String(horizontal ? 0 : start));
    sweepGradient.setAttribute("y2", String(horizontal ? 0 : end));
  }

  const sweep = gsap.to(progress, {
    value: 1, duration: 1, ease: "sine.inOut", paused: true, onUpdate: paint,
  });
  const fade = gsap.to(revealLayer, {
    opacity: 1, duration: .48, ease: "sine.inOut", paused: true,
  });

  function show(event: PointerEvent): void {
    if (!event.isPrimary || (event.target instanceof Element && event.target.closest("button"))) return;
    window.clearTimeout(touchPreview);
    touchPreview = 0;
    if (inside) return;
    inside = true;
    const bounds = revealFrame.getBoundingClientRect();
    const next = entryEdge(event, bounds);
    // Size the sweep to its travel distance. Shorter crossings finish sooner.
    const distance = next === "left" || next === "right" ? bounds.width : bounds.height;
    sweep.duration(Math.min(1.08, .82 + distance / 2800));
    if (fade.progress() === 0 || (edge !== next && fade.progress() < .25)) {
      edge = next;
      sweep.progress(0);
      paint();
      // The moving gradient already fades the leading edge.
      fade.progress(1).pause();
    } else {
      fade.play();
    }
    if (reduced.matches) motionChanged();
    else sweep.play();
  }

  function hide(): void {
    window.clearTimeout(touchPreview);
    touchPreview = 0;
    inside = false;
    sweep.pause();
    if (reduced.matches) fade.progress(0).pause();
    else fade.reverse();
  }

  function release(event: PointerEvent): void {
    if (!event.isPrimary || event.pointerType === "mouse" || !inside) return;
    // Let a quick tap finish the reveal without interfering with scrolling.
    if (!reduced.matches && sweep.progress() < 1) {
      touchPreview = window.setTimeout(hide, (sweep.duration() - sweep.time()) * 1000 + 400);
    } else hide();
  }

  function leave(event: PointerEvent): void {
    if (event.isPrimary && !touchPreview) hide();
  }

  function motionChanged(): void {
    sweep.progress(inside ? 1 : 0).pause();
    fade.progress(inside ? 1 : 0).pause();
  }

  // Listen on the frame so crossing the pause button never restarts the sweep.
  revealFrame.addEventListener("pointerenter", show);
  revealFrame.addEventListener("pointerleave", leave);
  revealFrame.addEventListener("pointerup", release);
  revealFrame.addEventListener("pointercancel", hide);
  reduced.addEventListener("change", motionChanged);
}

function initLake(): void {
  const scene = document.querySelector<SVGSVGElement>(".landscape .scene");
  const motion = document.querySelector<HTMLButtonElement>(".landscape .motion");
  if (!scene || !motion) return;
  const lakeScene = scene;
  const motionButton = motion;

  const reveal = lakeScene.querySelector<SVGGElement>("#lake-reveal");
  if (reveal) setupReveal(lakeScene, reveal);

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let paused = reduced.matches;
  let visible = false;

  function syncPlayback(): void {
    if (paused || !visible || document.hidden) lakeScene.pauseAnimations();
    else lakeScene.unpauseAnimations();
    motionButton.classList.toggle("paused", paused);
    motionButton.setAttribute(
      "aria-label",
      paused ? "Play landscape animation" : "Pause landscape animation",
    );
  }

  motionButton.addEventListener("click", () => {
    paused = !paused;
    syncPlayback();
  });
  reduced.addEventListener("change", () => {
    paused = reduced.matches;
    syncPlayback();
  });
  document.addEventListener("visibilitychange", syncPlayback);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncPlayback();
  }).observe(lakeScene);
  syncPlayback();
  motionButton.hidden = false;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initLake, { once: true });
} else {
  initLake();
}
