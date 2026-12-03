import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence } from "motion/react";
import SmoothScroll from "./components/SmoothScroll";
import Nav from "./components/Nav";
import Intro from "./components/Intro";
import SkipLink from "./components/SkipLink";
import Footer from "./components/Footer";
import Analytics from "./components/Analytics";
import Cursor from "./components/Cursor";
import MusicToggle from "./components/MusicToggle";
import StickerDefs from "./components/stickers/StickerDefs";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";
import { ScrollTrigger } from "./lib/gsap";
import { getLenis } from "./lib/lenis";

// Loaded as separate files so the first download stays small.
const Work = lazy(() => import("./pages/Work"));
const CommandPalette = lazy(() => import("./components/CommandPalette"));

// Must run before the browser restores a scroll position on reload.
if (typeof window !== "undefined" && "scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence
      mode="wait"
      onExitComplete={() => {
        getLenis()?.scrollTo(0, { immediate: true, force: true });
        window.scrollTo(0, 0);
        requestAnimationFrame(() => ScrollTrigger.refresh());
      }}
    >
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Home />} />
        <Route
          path="/work/:id"
          element={
            <Suspense fallback={null}>
              <Work />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  // Fresh load or reload: always start at the top (unless a #hash is in the URL).
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, []);

  // The case study page, carousel, Lightfall and the images are now fetched by the warm-up in
  // lib/warmup.ts, which the intro starts. (The old "fetch Work after 1.5 s" effect is gone.)

  return (
    <BrowserRouter>
      <StickerDefs />
      <SkipLink />
      <SmoothScroll />
      <Nav />
      <main id="main" tabIndex={-1} className="min-h-[100svh] outline-none">
        <AnimatedRoutes />
      </main>
      <Footer />
      <Intro />
      <Suspense fallback={null}>
        <CommandPalette />
      </Suspense>
      <Analytics />
      <Cursor />
      <MusicToggle />
    </BrowserRouter>
  );
}