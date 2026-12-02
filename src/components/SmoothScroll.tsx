import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap, ScrollTrigger } from "../lib/gsap";
import { setLenis } from "../lib/lenis";

/*
  Smooth scrolling with a speed limit.
  A hard flick of the wheel or trackpad used to build up speed with no ceiling, so you could fly from
  the top to the contact section in about 3 seconds. Now:
    - wheelMultiplier makes every wheel notch scroll a bit less.
    - MAX_SPEED stops new wheel input from being accepted while the page is already moving faster than
      this many pixels per second, so a flick can only carry you so far.
  Links, the nav and the command palette still scroll wherever they are asked to, at their own pace.
  On touch screens the phone's own scrolling is used, so this limit does not apply there.
*/

const MAX_SPEED = 1600; // px per second. Lower = slower top speed. Try 1000 to 2400.
const WHEEL_MULTIPLIER = 0.8; // Lower = each wheel notch scrolls less. Try 0.6 to 1.

export default function SmoothScroll() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    // How fast the page is moving right now, in pixels per second (smoothed).
    let speed = 0;
    let lastY = window.scrollY;
    let lastTime = 0;

    const lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: WHEEL_MULTIPLIER,
      // Returning false ignores that wheel input. Once the page slows down, input counts again.
      virtualScroll: () => speed < MAX_SPEED,
    });
    setLenis(lenis);

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
      const dt = time - lastTime;
      if (dt > 0 && dt < 0.5) {
        const instant = Math.abs(lenis.scroll - lastY) / dt;
        speed = speed * 0.8 + instant * 0.2;
      } else {
        speed = 0;
      }
      lastY = lenis.scroll;
      lastTime = time;
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      setLenis(null);
    };
  }, []);

  return null;
}