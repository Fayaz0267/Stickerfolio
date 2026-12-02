// Resolves image paths from a project's id, so site.ts needs no paths.
//   public/projects/<id>/cover.webp
//   public/projects/<id>/shot-1.webp, shot-2.webp, shot-3.webp (case studies)
// An explicit `cover` / `src` in site.ts overrides the convention.
// Tip: drop PNG/JPG files in and run  node scripts/optimize-images.mjs  to convert them.

const base = (id: string) => `/projects/${id}`;

export const coverSrc = (p: { id: string; cover?: string }) =>
  p.cover ?? `${base(p.id)}/cover.webp`;

export const screenSrc = (
  studyId: string,
  screen: { src?: string },
  index: number,
) => screen.src ?? `${base(studyId)}/shot-${index + 1}.webp`;