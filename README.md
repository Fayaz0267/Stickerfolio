# Fayaz's Portfolio

A bold, sticker-style personal portfolio built with React, TypeScript and Vite. It has an animated intro, smooth scrolling, scroll-driven sections, a draggable 3D lanyard card and a command palette, and it is designed to work on phones, tablets and desktops.

**Live site:** [fayaz-portfolio](https://fayaz-portfolio-gamma.vercel.app/) 

![Portfolio screenshot](./docs/screenshot.png) <!-- add a screenshot at docs/screenshot.png -->

## Features

- **Animated intro** with cycling greetings, a loading counter and confetti, plus a skip button
- **Page transitions** with a field of bubbles that pop up, cover the screen and burst away
- **Smart navigation bar** that collapses into a compact pill, tracks the section you are in and has a command palette (Ctrl/Cmd + K)
- **Scroll-driven About section** with a word-by-word reveal, a keyword marquee, a hand of fact cards and a 3D lanyard business card
- **Pinned Work section** where scrolling moves through projects in a WebGL carousel, with a plain fallback for browsers without WebGL2
- **Expertise and Process sections** with live mini-animations, tilt and glare effects, and a progress rail
- **Contact section** with copy-to-clipboard, a live GitHub stats panel and a downloadable résumé
- **Accessible and responsive**: respects `prefers-reduced-motion`, keyboard focus, and works from small phones to wide desktops

## Tech stack

| Area | Tools |
|---|---|
| Framework | React, TypeScript, Vite |
| Routing | React Router |
| Animation | Motion (Framer Motion), GSAP + ScrollTrigger |
| Smooth scroll | Lenis |
| 3D / WebGL | three.js (lanyard card, project carousel) |
| Styling | Tailwind CSS |
| Icons | Lucide |
| Linting | ESLint with the React Hooks rules |

## Getting started

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
# 1. Clone the repo
git clone https://github.com/Fayaz0267/<repo-name>.git
cd <repo-name>

# 2. Install dependencies
npm install

# 3. Start the dev server
npm run dev
```

Then open the local address shown in the terminal (usually `http://localhost:5173`).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server with hot reload |
| `npm run build` | Type-check and create a production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |

## Customising the content

Almost everything you read on the site (name, role, about text, projects, expertise, process steps, links) lives in one place:

```
src/content/site.ts
```

Edit that file to update the site without touching any component code. Other useful places:

- `public/` for the résumé PDF, your photo (`me.jpg`, used on the lanyard card) and the favicon
- `src/index.css` for the colour theme (`--color-ink`, `--color-paper`, `--color-signal`, `--color-cobalt`)

## Project structure

```
src/
  components/    Sections and UI pieces (Nav, Intro, About, Work, ...)
  content/       Site content (name, projects, links)
  lib/           Helpers (scrolling, intro state, GitHub stats, 3D components)
  pages/         Route pages (home, case studies)
public/          Static files (résumé, images, favicon)
```

## Deployment

The site is a static Vite build, so it deploys easily to Vercel, Netlify or GitHub Pages.

**Vercel (recommended):**

1. Push the repo to GitHub
2. Import it at [vercel.com/new](https://vercel.com/new)
3. Keep the defaults: build command `npm run build`, output directory `dist`
4. Deploy

If you use client-side routes, add a rewrite so refreshing a page such as `/work/some-project` does not 404. For Vercel, create `vercel.json`:

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

## Browser support

Works in current versions of Chrome, Edge, Firefox and Safari. The 3D carousel and lanyard card need WebGL2 / WebGL and fall back to simpler versions when it is not available.

## Contact

- GitHub: [@Fayaz0267](https://github.com/Fayaz0267)
- LinkedIn: [SHAIK MAHAMMAD FAYAZ](www.linkedin.com/in/shaik-mahammad-fayaz-1009bb338)
- Email: shaikfayaz0267@gmail.com

## License

This is a personal portfolio. Please do not copy the content or branding. If you would like to reuse parts of the code, feel free to reach out.
