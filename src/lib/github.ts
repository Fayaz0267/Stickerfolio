import { useEffect, useState } from "react";
import { SITE } from "../content/site";

export type GithubStats = { repos: number; followers: number };

const KEY = "sd-gh-stats";

function readCache(): GithubStats | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as GithubStats) : null;
  } catch {
    return null;
  }
}

/** Public repos + followers. Returns null while loading or if GitHub can't be reached. */
export function useGithubStats(): GithubStats | null {
  const [stats, setStats] = useState<GithubStats | null>(readCache);

  useEffect(() => {
    if (!SITE.githubUser || stats) return;

    const ctrl = new AbortController();
    fetch(`https://api.github.com/users/${SITE.githubUser}`, {
      signal: ctrl.signal,
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { public_repos?: unknown; followers?: unknown }) => {
        if (typeof d.public_repos !== "number" || typeof d.followers !== "number") return;
        const next = { repos: d.public_repos, followers: d.followers };
        try {
          window.sessionStorage.setItem(KEY, JSON.stringify(next));
        } catch {
          /* storage blocked */
        }
        setStats(next);
      })
      .catch(() => {
        /* offline or rate limited: show nothing */
      });

    return () => ctrl.abort();
  }, [stats]);

  return stats;
}