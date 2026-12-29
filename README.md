# Town Sparrow website

Plain HTML, CSS and vanilla JavaScript. GSAP is included locally in `js/vendor/`.
Open `index.html` to view the site.

## Before launch

Edit `content/site.json`, then run `npm run pages`:

| Setting | What it does while empty |
| --- | --- |
| `formEndpoint` | The contact form tells visitors it is not connected. Use any service that accepts a form POST, such as Formspree. |
| `siteUrl` | Canonical links, `og:url` and `sitemap.xml` are left out. |
| `email`, `phone`, `whatsapp`, `address`, `social` | Each link stays hidden. |

Have the Privacy Policy and Terms reviewed for your country.

## Editing

The HTML files are generated, so change the sources and rebuild. Edits made directly to a page are overwritten by the next build.

| To change | Edit |
| --- | --- |
| Contact details, social links, budgets | `content/site.json` |
| Hero ring: photos, videos, names, links | `content/hero.json` |
| Client logos (`logo`: path to an SVG or PNG, for example `assets/images/clients/name.svg`) | `content/clients.json` |
| What the chat sparrow knows: `keys` are the words it listens for | `content/chat.json` |
| Testimonials (delete `sample` once the words are real) | `content/testimonials.json` |
| Team (`photo`: path to a portrait, `role`: job title) | `content/team.json` |
| Our Journey (`year` is optional) | `content/journey.json` |
| Services, projects, process stages | `content/services.json`, `projects.json`, `process.json` |
| Other page text | `tools/pages.mjs` |
| Header, footer, metadata | `tools/lib.mjs` |
| Colours, fonts, layout | `css/style.css`, `css/responsive.css` |
| Illustrated scenes | `css/scenes.css`, `tools/art.mjs` |

Commands (run `npm install` once first):

- `npm run pages` rebuilds the HTML.
- `npm run images -- photo.jpg` makes AVIF and WebP versions. Use the file name without its extension as the image name.
- `npm run dist` writes the minified site to `dist/`. Upload the contents of that folder, and set `404.html` as the error page.

## Hero ring

Each entry in `content/hero.json` is one card. Eight to twelve entries look best.

- `image`: a name from `content/images.json` (add photos with `npm run images`). `position` sets which part of the photo shows.
- `video`: optional path such as `assets/videos/client-name.mp4`. It plays muted in a loop while its card is in view, with the photo shown until it loads. Keep clips short, portrait and under about 2 MB.
- `title`, `text`, `link`: the caption, and the page the card opens.

## The sparrows

Every sparrow is one SVG character drawn in `js/sparrow.js`, in the three logo colours. The page builder uses it for still drawings and the browser uses it for live birds.

- In the services and process each sparrow holds its tool in a wing. Names: `crown`, `beret`, `glasses`, `megaphone`, `camera`, `headphones`, `pencil`, `letter`. Services are matched to them in `tools/art.mjs` (`crew`), process stages in `content/process.json` (`prop`).
- `js/flock.js` adds small birds to any element with `data-flock="6"` (`data-flock-small` is the number on phones, `data-size` their size in pixels). They sit on headings marked `data-perch` and on wires marked `data-wire`. Each bird is its own small layer, so moving it never repaints the page.
- `js/process.js` runs the pinned process: one scroll or swipe moves the sparrow one stage.
- `js/guide.js` is the guide sparrow. Every scroll sends it flying across the screen: left to right, then right to left on the next one (`cross()`). When the page stops it lands on a heading, button or picture of that section (or on its own twig where nothing is free), sits still and says which section this is. Its lines come from `data-hint` in `tools/pages.mjs` (`|` starts the next line). Each line stays at least 3 seconds; change `HOLD` at the top of the file to adjust.
- `js/chat.js` is the chat in the corner. It runs only in the browser and matches words, it is not an AI. Service and contact answers are built from `services.json` and `site.json`; a question it does not know is carried to the enquiry form.
- Phone, address and social links in `content/site.json` fill the footer, the contact page and the chat. With an `address`, the drawn map on the contact page becomes a Google map.
- `js/delight.js` holds the playful touches: feathers on a click, leaning pictures, buttons that reach for the pointer. Clicking the guide makes it loop (`trick()` in `js/guide.js`). The big sentence on the home page is `statement` in `content/site.json`.
- Inner page heroes are made by `dawn()` in `tools/lib.mjs`. Each page has its own look in `css/scenes.css` (`.dawn--about`, `.dawn--services` and so on). The pictures in the portfolio wall are listed in `wall` at the top of `tools/pages.mjs`.
- `data-wire="start sag"` on an element makes a telephone wire the small birds can sit on (see the hero).
- `js/sound.js` makes the wing beats and chirps in the browser (no audio files). Browsers allow sound only after the visitor's first click, tap or key press. There is no mute button.
- `js/animations.js` holds the hatching egg, the drawn line and the reveals.

With reduced motion switched on, or without JavaScript, every scene is a still drawing or a plain list.

## Adding a client case study

Add an entry to `content/projects.json`. Set `type` to "Client project". Categories: `branding`, `graphic-design`, `websites`, `digital-marketing`, `content-video`.
`projects/case-study-template.html` shows the layout and is hidden from search engines.

## Saved version

`_versions/realistic-sparrows/` holds the shaded sparrows that hold their tools. `_versions/flat-sparrows/` holds the design from before the tools moved into the wings. `_versions/before-guide/` holds the design from before the guide sparrow, sound and new grid. `_versions/before-talking-guide/` holds the hero before the wire of small birds and the talking guide. `_versions/before-light/` holds the light hero with 20 birds, before the speed work. To bring one back, copy its contents over this folder and run `npm run dist`. It is not part of the published site. `_versions/before-hover-guide/` holds the design from before the always-flying guide and the new inner page heroes. `_versions/before-sitting-guide/` holds the design from before the guide sat down and before text and pictures came in from the sides. `_versions/before-crossing-guide/` holds the design from before the guide crossed the screen on every scroll. `_versions/before-chat/` holds the design before the chat, map and footer contact details. `_versions/before-engaging/` holds the design with the pause buttons and before the promise sentence and the playful touches. `_versions/before-new-heroes/` holds the design from before every page got its own hero and the service sparrows came back. `_versions/before-home-sections/` holds the design from before the logos, journey, team and testimonials.

## Photo credits

Only the product mockups use photographs. They are from Unsplash, under the Unsplash License.

- card (logo added): [Andrzej Gdula](https://unsplash.com/photos/a-roll-of-toilet-paper-YRBhHPHe330)
- stationery (logo added): [Mediamodifier](https://unsplash.com/photos/white-printer-paper-on-white-table-a2Jz9Xv8VJI)
- pouch (logo added): [Vitalii Abakumov](https://unsplash.com/photos/brown-paper-pouch-on-white-luNZR9Mcys4)
- packaging (logo added): [Clair](https://unsplash.com/photos/a-box-and-a-cup-of-coffee-xT-OoC3Zg_c)
- laptop (screen added): [Sincerely Media](https://unsplash.com/photos/turned-on-macbook-on-desk-OOHsoUNRxt8)
- social-phone (screen added): [Kelly Sikkema](https://unsplash.com/photos/person-holding-white-iphone-5-c-roJv_dmHKVA)
# ts
