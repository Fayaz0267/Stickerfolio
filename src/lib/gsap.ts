import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

// Phones: the address bar showing and hiding resizes the viewport. Don't re-measure on that.
ScrollTrigger.config({ ignoreMobileResize: true });

export { gsap, ScrollTrigger };