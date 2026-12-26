"use client";

import {useEffect} from "react";

export default function LandingMotion() {
  useEffect(() => {
    const root = document.getElementById("landing");
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      });
    }, {threshold: 0.1});
    root.querySelectorAll("[data-reveal]").forEach(element => observer.observe(element));
    const visual = root.querySelector<HTMLElement>(".hero-visual");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    function tilt(event: PointerEvent) {
      if (event.pointerType === "touch" || !visual) return;
      const {left, top, width, height} = visual.getBoundingClientRect();
      visual.style.setProperty("--tilt-x", ((.5 - (event.clientY - top) / height) * 12) + "deg");
      visual.style.setProperty("--tilt-y", (((event.clientX - left) / width - .5) * 14) + "deg");
    }
    function reset() {
      visual?.style.removeProperty("--tilt-x");
      visual?.style.removeProperty("--tilt-y");
    }
    if (finePointer) {
      visual?.addEventListener("pointermove", tilt);
      visual?.addEventListener("pointerleave", reset);
    }
    return () => {
      observer.disconnect();
      visual?.removeEventListener("pointermove", tilt);
      visual?.removeEventListener("pointerleave", reset);
    };
  }, []);
  return null;
}
