# Avoria website (draft)

One static landing page: `index.html`, `css/site.css`, `js/site.js`, `js/timeline.js`, and `assets/`.
No build step and no framework, so the same folder runs on GitHub Pages now and Cloudflare Pages later.

## View it locally

Open `index.html` in Chrome, Safari or Firefox. Everything works from a local file and offline: the fonts are stored in `assets/fonts` (no Google Fonts request). To share it, zip this whole folder; the receiver unzips it and opens `index.html`.

## Edit text and placeholders

All text is in `index.html`. Search for `EDIT:` to find the parts that still need real content:

| What | Where in `index.html` | What to change |
|---|---|---|
| Contact email | section `id="contact"` | replace `contact@avoria.example` (5 links) and the visible `[contact email]` |
| Team | section `id="team"` | replace each `[Name]`, `[Title]`, `[Background]` and the one-line bios |
| Team photos | same section | put photos in `assets/img/team/` and replace `<div class="person__photo" aria-hidden="true"></div>` with `<div class="person__photo"><img src="assets/img/team/first-last.jpg" alt="First Last"></div>` (founders 4:5 crop, others square) |
| Social preview | `<head>` | after the domain is live, change `og:image` to the full URL |

## Layout: one screen per section

On desktops and laptops (window at least 900 px wide and 560 px tall), every section with the class `screen` is exactly one window tall: the first screen, the problem, What it says, How it works, the two research screens, Team and Vision. Contact and the footer together fill one window, and the turning glasses stay on one sticky screen while you scroll.

- Type sizes use `min(vw, vh)` (the `--fs-*` variables at the end of `css/site.css`), so text shrinks on short or narrow windows and grows on large ones.
- The hero video, the scene pictures, the recording player and the vision drawing take whatever height is left after the text, so nothing runs past the bottom or the sides.
- Phones and very short windows use the stacked layout instead.

If you add text to a screen, check it in a 1280 × 720 window: that is the tightest common size.

## What drives what

- **First screen** (`#top`): text left, a still of the glasses right (`assets/img/hero-glasses.webp`, made by `herostill` in the build script).
- **The turning glasses** (`#glasses`): 150 frames in `assets/seq/lg` (desktop) and `assets/seq/sm` (phones), cut from the turntable render. `js/site.js` maps scroll position to a frame; the four text blocks have `data-in` / `data-out` (fractions of the section's scroll).
- **What it does** (`#what`): four tabs; pictures in `assets/img/sketch/`. Replace a picture by keeping the file name.
- **How it works** (`#how`): the three recordings in `assets/video/rec-*.mp4`. The diagram lights up from `js/timeline.js`, which is the same timeline as slide 3 of the Demo Day deck. The log lines are in `js/site.js` (`LOGS`).
- **Vision** (`#vision`): `assets/img/vision.webp` (desktop) and `vision-sm.webp` (phones), the colored-pencil picture from the last slide of the vFinal deck. The wash outside the two lens outlines is faded out in the file itself (transparent edges), so the drawing sits on the page colour.
- **Research chart** (`#research`): the five scores are in the table in `index.html`; each bar width comes from its `--v` value.

## Publish

1. GitHub: create a public repository, push this folder, then Settings → Pages → Deploy from branch → `main` / root. The page appears at `https://<user>.github.io/<repo>/`.
2. Cloudflare Pages (later): Create project → Connect to Git → pick the repository → framework "None", build command empty, output directory `/`. Then add the custom domain under the project's Custom domains tab.

Every file is under 25 MiB (the Cloudflare Pages limit per file). The largest is `assets/video/rec-backpack.mp4` at about 5 MB.
