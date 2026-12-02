import { SITE } from "../../content/site";

export type Channel = {
  id: string;
  label: string;
  kind: "link" | "form" | "game";
  value: string;
  href: string;
  cta: string;
  newTab?: boolean;
  download?: boolean;
  copy?: string;
};

const prettyUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const fileName = (u: string) => u.split("/").pop() ?? u;

export function buildChannels(): Channel[] {
  const list: Channel[] = [];
  if (SITE.email) {
    list.push({
      id: "email",
      label: "Email",
      kind: "link",
      value: SITE.email,
      href: `mailto:${SITE.email}`,
      cta: "Write me",
      copy: SITE.email,
    });
  }
  if (SITE.formEndpoint || SITE.email) {
    list.push({ id: "message", label: "Message", kind: "form", value: "", href: "", cta: "" });
  }
  if (SITE.linkedinUrl) {
    list.push({
      id: "linkedin",
      label: "LinkedIn",
      kind: "link",
      value: prettyUrl(SITE.linkedinUrl),
      href: SITE.linkedinUrl,
      cta: "Connect",
      newTab: true,
    });
  }
  if (SITE.githubUrl) {
    list.push({
      id: "github",
      label: "GitHub",
      kind: "link",
      value: prettyUrl(SITE.githubUrl),
      href: SITE.githubUrl,
      cta: "See the code",
      newTab: true,
    });
  }
  if (SITE.resumeUrl) {
    list.push({
      id: "resume",
      label: "Résumé",
      kind: "link",
      value: fileName(SITE.resumeUrl),
      href: SITE.resumeUrl,
      cta: "Download PDF",
      download: true,
    });
  }
  if (SITE.phone && SITE.phoneHref) {
    list.push({
      id: "phone",
      label: "Phone",
      kind: "link",
      value: SITE.phone,
      href: SITE.phoneHref,
      cta: "Call",
    });
  }
  if (SITE.calendlyUrl) {
    list.push({
      id: "call",
      label: "Book a call",
      kind: "link",
      value: "Pick a time",
      href: SITE.calendlyUrl,
      cta: "Open calendar",
      newTab: true,
    });
  }
  list.push({ id: "game", label: "Game", kind: "game", value: "", href: "", cta: "" });
  return list;
}

export const CHANNELS = buildChannels();