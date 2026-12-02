import { useEffect } from "react";
import { SITE } from "../content/site";

const BASE_TITLE = `${SITE.name} — ${SITE.role}`;

/** Sets the tab title and meta description for the current page. */
export function useSeo(title?: string, description?: string) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = meta?.content;

    document.title = title ? `${title} — ${SITE.name}` : BASE_TITLE;
    if (meta && description) meta.content = description;

    return () => {
      if (meta && previousDescription !== undefined) meta.content = previousDescription;
    };
  }, [title, description]);
}