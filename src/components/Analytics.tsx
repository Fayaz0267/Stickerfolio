import { useEffect } from "react";
import { SITE } from "../content/site";

// Loads Plausible only in production and only when a domain is set in site.ts.
export default function Analytics() {
  useEffect(() => {
    if (!SITE.plausibleDomain || !import.meta.env.PROD) return;

    const script = document.createElement("script");
    script.defer = true;
    script.dataset.domain = SITE.plausibleDomain;
    script.src = "https://plausible.io/js/script.js";
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, []);

  return null;
}