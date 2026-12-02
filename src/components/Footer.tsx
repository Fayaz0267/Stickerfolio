import { SITE } from "../content/site";
import { useGithubStats } from "../lib/github";

const link = "underline-offset-4 hover:underline";

export default function Footer() {
  const year = new Date().getFullYear();
    const stats = useGithubStats();

  return (
    <footer className="px-6 pb-10 md:px-10">
      <div className="flex flex-col gap-4 border-t-2 border-ink pt-6 font-mono text-xs uppercase tracking-widest md:flex-row md:items-center md:justify-between">
        <p>
          &copy; {year} {SITE.name}
        </p>
        <p>{SITE.location}</p>
        {stats && (
          <p>
            GitHub · {stats.repos} repos · {stats.followers} followers
          </p>
        )}
          <p className="flex gap-5">
          {SITE.githubUrl && (
            <a href={SITE.githubUrl} target="_blank" rel="noreferrer" className={link}>
              GitHub
            </a>
          )}
          {SITE.linkedinUrl && (
            <a href={SITE.linkedinUrl} target="_blank" rel="noreferrer" className={link}>
              LinkedIn
            </a>
          )}
        </p>
      </div>
    </footer>
  );
}