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
| Hero sparrows and what they carry: photos, videos, names, links | `content/hero.json` |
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

## Admin, staff and client panels

`npm run dist` once, then `npm run panel`. It serves the website, `/admin`, `/staff` and the clients' own pages at `http://localhost:4000`. Use Node 22.13 or newer, after `npm install`: the panel itself needs no packages, the website editor uses sharp and esbuild to prepare pictures and files.

- **First time:** open `/admin` and make the admin account. When it runs online, the window (or the hosting log) shows a setup code to enter. Forgot the password? Stop the panel, delete the row in the `admin` table (`node -e "new (require('node:sqlite').DatabaseSync)('panel/data/panel.db').exec('DELETE FROM admin; DELETE FROM sessions')"`) and start again.
- **/admin:** everything: clients, staff, attendance, tasks, settings. Each work has its script (text or file), shoot, delivery and schedule dates, video link, numbers and stage.
- **/staff:** a panel of its own, with its own sign-in: an admin signed in at `/admin` in the same browser is not signed in here, and an admin email is not accepted. Staff sign in with their staff ID (TS-001 and so on). Signing in starts the attendance by itself: the camera opens and matches the face, and the location is checked. Nothing else opens until that is done. Then they do their tasks, write the daily report, and update only the clients they are allocated to. They cannot add staff or clients, or change the website.
- **Location:** set the office in Settings (stand there and press "Use My Location Now"), how many metres count as the office, and whether check-in elsewhere is allowed for shoots. It is read only at check-in and check-out. A browser's location can be faked by someone who tries, so treat it as a strong hint.
- **Check-out:** a day without a check-out is shown in red to the admin after the end of the working day (Settings), with the time the person was last seen. The admin adds the missing time.
- **Activity:** while checked in, the panel notes once a minute whether mouse or keys are in use: active, idle, or outside the panel. In Chrome and Edge on a computer, once the person allows it, this covers other programs too; elsewhere only the panel page is seen, and only while it is open. Keys, screens and mouse paths are never recorded. Staff are told this on the attendance page and see their own activity.
- **Website (admin only):** projects, hero pictures, client logos, team, testimonials, packages, services, process, journey, contact details. Every save rebuilds the site and is live at once; "Undo last change" goes back, up to 40 steps. The fields are listed in `panel/public/site-fields.js`. On your own computer it changes `content/` and `assets/images/` here, so commit them afterwards. With `DATA_DIR` set it keeps everything in `DATA_DIR/website`, and that copy wins over `content/`.
- **Calendar:** tap any day to see everything that is shot, posted or due on it, or to add a work. Works without a date wait under "No date yet" until they get one. The month with the next planned work opens first.
- **Tasks:** write them as a list (Enter starts the next one, a pasted list becomes one task a line), or drop an Excel or CSV sheet (`panel/sheet.mjs`; headings Task, Staff, Date, Client, Details in any order, only Task is needed; dates are read day first). The admin can ask for a screenshot. **Screenshots and files of a task are deleted after 24 hours; the task stays.**
- **Scripts and files of a client:** dropped into the client's "Scripts and files". The client can download them. They stay until someone deletes them.
- **Monthly plan:** in a client's "Plan and team", say how many reels, videos, ads and posters a month. The works are added with posting and shoot dates, Sundays left free. With "every month by itself" on, the next month is planned from the 25th. The rules are in `monthPlan()` in `panel/team.mjs`.
- **Attendance with the camera:** each person saves their face once, after agreeing; later the camera opens by itself on the attendance page. The comparison uses face-api (`panel/public/face/`, see its README and licences) on the device itself; the server keeps 128 numbers and one reference picture, and the picture of each check-in and check-out for one day. The admin can look at the pictures and reset a face; it is deleted when the account is closed. It does not check that the person is live: a good photo held to the camera could pass, so look at the day's pictures. How strict the match is: `panel/faceid.mjs`. Camera and location work only on `localhost` or over HTTPS. The admin can correct any day.
- **Client handling:** (admin) give each client to one staff member, usually a digital marketer. They run it from then on, and it shows as "the clients you handle" on their first page. Given to someone else, the digital marketer who had it no longer opens it. This is separate from daily tasks: a daily task never opens a client.
- **Working time:** after the check-in a clock runs on top of every page of the staff panel. The admin sees the same clock for each person in Staff today and on the Staff page. It stops at the check-out; time between a check-out and coming back the same day is not counted. Attendance shows the hours worked per day.
- **Team chat:** (admin) make teams and tick who is in them. Everyone, each team and each person has a chat. A chat between two staff members is private: the admin cannot open it. Deleting a team deletes its chat and meetings.
- **Alerts:** (admin) tick "Send as an alert" on a message to Everyone or a team. It pops up for each of them until they press OK, and the admin sees who has seen it.
- **Supabase:** the database and the file storage. With it set up, every server keeps only a copy in memory, brings it up to date before each request and answers after the change is saved in Supabase, so any number of servers can run at once. Without internet the panel does not work. `panel/data/panel.db` is then only an old copy.
  - Set up: paste all of `panel/supabase.sql` into the SQL Editor of the project and run it (running it again is safe). Then give the server three values: `SUPABASE_URL`, `SUPABASE_KEY` (the secret key, only for the server) and `SUPABASE_PUBLIC_KEY` (the publishable key, for live messages and calls). On your own computer they can stand in `panel/data/supabase.json` as `url`, `key` and `public`; that file is never committed.
  - A panel that already ran on this computer sends its data up once, at the first start. If Supabase is already in use with other data it stops and says what to do.
  - Change data in the panel, not in the Supabase table editor: the servers do not notice changes made there.
  - One running panel per project. A second one waits, and gives up after two minutes. If two folders hold different data, the panel stops and asks for `CLOUD_TAKE=cloud` or `CLOUD_TAKE=local`.
  - Stop the panel with Ctrl+C, so the last changes are sent. All tables are closed to the public key (row level security, no policies).
- **Calls:** Video Call and Voice Call stand above the messages of every team and person. The others hear it ring and join with one tap; no link is needed. In the call: mute, camera, share screen (computers only), chat, and Make small to go on working in the panel. Only the admin can call Everyone. A call holds up to 8 people, because every browser sends to every other one. Nothing is recorded; the chat notes how long a call was and how many joined, or that it was missed.
- **Planned meetings:** (admin) Plan a Meeting takes a title, a team, day, time and length (60 minutes unless changed). Members get a pop-up at once, and a bar with Join Now from 5 minutes before until the end. Join opens the call inside the panel. The admin sees who came.
- **Calls and the network:** browsers give the camera and microphone only over HTTPS or on localhost. Sound and picture go straight between the browsers. To find each other over the internet they ask a STUN server (Google and Cloudflare; `STUN_URL` changes it), which sees their network address but nothing of the call. Some mobile and office networks block the straight way; then a TURN server is needed: set `TURN_URL`, `TURN_USER` and `TURN_PASS`. A proxy in front of the panel must not buffer `/api/live`.
- Alerts reach a person only while the panel is open in the browser and they are checked in. "Show alerts outside the panel" lets the browser show them over other windows (needs HTTPS or localhost).
- **Requests:** a mail box for tickets. Anyone sends one to the admin, a team or a person, also in the name of their team, which then sees it too. The receiver takes it, replies, and marks it done or declined; the sender can withdraw it or open it again. The admin can read every request.
- **Leave:** staff ask for days with a reason, in Requests or on the attendance page before a check-in. The admin approves or declines. Approved days go into the attendance as leave; Take Back removes them.
- **Graphs:** the first page of the client link, and "Graphs and numbers" of a client in the panel. Views, likes, comments, shares or saves for 7, 30, 90 or all days: day by day, week by week, a dot for each video, pies for platforms, actions and types of work, and the top videos. A tap on a video opens its own graphs. The PDF report has graphs too.
- Daily graphs are made from the numbers noted each day (table `daily`), so they start on the first day the panel runs with this version. The first look at an older post only sets the start. Days on which the panel was off are added to the next day it ran. Nothing is estimated.
- **Conversations:** on a client's page. Messages go to the client's own page and back; calls, WhatsApp, meetings and notes are written down for us only, with a reminder date if needed. Nothing is sent to WhatsApp or email. New messages show as a number in the menu until the handler reads them.
- **Who does what:** the "Work" field of a staff member decides. *Digital marketer*: sets up everything for the clients they are given (profile, plan, scripts, approvals, links, numbers, campaigns, report, client link); they cannot add or delete clients, choose the team, or open another client. *Content creator*: adds ideas and writes. *Editor* and *Other*: see approved scripts, add the footage and the finished video. Whoever is "in charge" of a client has the digital marketer's rights there.
- **The way of a work:** Writing, Script to check, Script with client (optional), Editing, Video to check, Video with client (optional), Ready to post, Posted. Each person sees what waits for them under "Work". The rules are in `panel/flow.mjs`. Videos are links (Google Drive and so on), not uploads.
- **Posts and numbers:** paste the Instagram, Facebook and YouTube link of a work. The posting time and numbers are fetched from each link at once and then every six hours (`panel/numbers.mjs`); anything can be typed by hand too. YouTube needs a YouTube Data API key, Instagram and Facebook one Meta token, both in Settings.
- **Meta token:** make an app of type Business at developers.facebook.com, add it to your business portfolio, and make a System User token in Meta Business Settings with `pages_show_list`, `pages_read_engagement`, `pages_read_user_content`, `read_insights`, `instagram_basic` and `instagram_manage_insights`. Give the System User access to your own Page (with its Instagram professional account) and to the client Pages you manage. Instagram: any client with a business or creator account gives views, likes and comments; saves and shares only come for accounts you manage. Facebook: only Pages you have access to. For accounts that are not yours, Meta may ask for App Review ("Advanced Access"). Ad campaigns are typed in by hand.
- **/client/…:** each client has one secret link. It is their dashboard: what waits for their answer, posts on every platform with links, times and numbers, calendar, files, ad campaigns and the monthly report. They can approve a script or video that was sent to them, or ask for a change; nothing else can be changed there. Drafts, our notes, staff names (except the person in charge), phone and email never appear there. The link can be closed or replaced, and anyone who has it can answer, so it should go only to the client.
- **Monthly report:** a PDF made in the browser (`panel/public/report.js`) from the works posted in that month.
- **Data:** everything is in `panel/data/` (database and files). It is left out of git on purpose. Back this folder up, with the panel stopped. The first start after an update that changes the database saves a copy of an older database as `before-update-….db` there.
- **Online with Vercel:** the website and the pages of the panels are plain files, everything under `/api` is one function (`api/index.mjs`, which runs `panel/server.mjs`). `vercel.json` holds the settings, `tools/vercel.mjs` is the build.
  1. Run `panel/supabase.sql` in Supabase. Stop the panel on this computer and start it once more, so that its data goes up.
  2. In Vercel: Add New, Project, import the GitHub repository. Change nothing in the build settings.
  3. Settings, Environment Variables: `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_PUBLIC_KEY`, and `CRON_SECRET` (any random text of at least 16 letters; lets the daily work run). For a brand-new, empty database also `SETUP_CODE` (8 letters or digits, asked once when the admin account is made).
  4. Settings, Git, Deploy Hooks: make one for the main branch and add its address as `VERCEL_DEPLOY_HOOK`. The website editor uses it: a change shows on the site after about a minute.
  5. Deploy again, so that the values are used.
  - Changes made in the website editor stand in Supabase and win over `content/`.
- **Online elsewhere:** any host that runs Node works too: set `PORT`, `DATA_DIR` and, behind an HTTPS proxy, `TRUST_PROXY=1`. Always use HTTPS.

## Hero: sparrows carrying our work

Each entry in `content/hero.json` is one card. Eight to twelve entries look best.

- `image`: a name from `content/images.json` (add photos with `npm run images`). `position` sets which part of the photo shows.
- `video`: optional path such as `assets/videos/client-name.mp4`. It plays muted in a loop while the hero is in view, with the photo shown until it loads. Keep clips short, landscape (4:3) and under about 2 MB.
- `title`, `text`, `link`: the caption, and the page the card opens.

## The sparrows

Every sparrow is one SVG character drawn in `js/sparrow.js`, in the three logo colours. The page builder uses it for still drawings and the browser uses it for live birds.

- In the services and process each sparrow holds its tool in a wing. Names: `crown`, `beret`, `glasses`, `megaphone`, `camera`, `headphones`, `pencil`, `letter`. Services are matched to them in `tools/art.mjs` (`crew`), process stages in `content/process.json` (`prop`).
- `js/flock.js` adds small birds to any element with `data-flock="6"` (`data-flock-small` is the number on phones, `data-size` their size in pixels). They sit on headings marked `data-perch` and on wires marked `data-wire`. Each bird is its own small layer, so moving it never repaints the page.
- `js/process.js` runs the pinned process: one scroll or swipe moves the sparrow one stage.
- `js/guide.js` is the guide sparrow. Every scroll sends it flying across the screen: left to right, then right to left on the next one (`cross()`). When the page stops it lands on a heading, button or picture of that section (or on its own twig where nothing is free), sits still and says which section this is. Its lines come from `data-hint` in `tools/pages.mjs` (`|` starts the next line). Each line stays at least 3 seconds; change `HOLD` at the top of the file to adjust.
- `content/packages.json` holds the packages shown on the home page and on `packages.html`. Fill in `price` (for example `"From ₹25,000"`) and it replaces "Price on request"; `suggested: true` marks one of them; `includes` is the list on the card. "Choose" opens the contact form with that package filled in (`contact.html?package=flight`).
- The home page is one path: hero, clients, our work, who we are, testimonials, packages, what happens next, contact. The egg scene is on the Process page, the drawing scene and the promise on About.
- `js/parade.js` flies the pictures across the hero in teams (one by the beak, two together, one alone, three with one pushing, one with a passenger); the list `TEAMS` at the top describes them. `js/deck.js` is the sparrow that picks a project card on the home page; it shows every project in `projects.json`, by itself, in order. Add `"logo": "assets/images/client-logo.svg"` to a project to put the client's logo on its card in place of the photo.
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

`_versions/realistic-sparrows/` holds the shaded sparrows that hold their tools. `_versions/flat-sparrows/` holds the design from before the tools moved into the wings. `_versions/before-guide/` holds the design from before the guide sparrow, sound and new grid. `_versions/before-talking-guide/` holds the hero before the wire of small birds and the talking guide. `_versions/before-light/` holds the light hero with 20 birds, before the speed work. To bring one back, copy its contents over this folder and run `npm run dist`. It is not part of the published site. `_versions/before-hover-guide/` holds the design from before the always-flying guide and the new inner page heroes. `_versions/before-sitting-guide/` holds the design from before the guide sat down and before text and pictures came in from the sides. `_versions/before-crossing-guide/` holds the design from before the guide crossed the screen on every scroll. `_versions/before-supabase/` holds the panel from before Supabase. `_versions/before-calls/` holds the panel from before calls, when meetings used a pasted link. `_versions/before-graphs/` holds the panel from before the graphs, requests and leave. `_versions/before-chat-panel/` holds the panel from before teams, chat, alerts, meetings and the working clock. `_versions/before-handling/` holds the panel from before client handling and conversations. `_versions/before-roles/` holds the panel from before the jobs, approvals and posts on several platforms. `_versions/before-simple-panel/` holds the panel from before the camera face match, task lists, Excel sheets and client files. `_versions/before-website-editor/` holds the panel, tools and content from before the website editor, location and activity. `_versions/before-team-panel/` holds the panel from before staff, attendance, tasks and plans. `_versions/before-packages/` holds the longer home page from before the packages. `_versions/before-teams/` holds the hero with single birds in one line and the closed cards. `_versions/before-parade/` holds the hero ring and the project grid on the home page. `_versions/before-chat/` holds the design before the chat, map and footer contact details. `_versions/before-engaging/` holds the design with the pause buttons and before the promise sentence and the playful touches. `_versions/before-new-heroes/` holds the design from before every page got its own hero and the service sparrows came back. `_versions/before-home-sections/` holds the design from before the logos, journey, team and testimonials.

## Photo credits

Only the product mockups use photographs. They are from Unsplash, under the Unsplash License.

- card (logo added): [Andrzej Gdula](https://unsplash.com/photos/a-roll-of-toilet-paper-YRBhHPHe330)
- stationery (logo added): [Mediamodifier](https://unsplash.com/photos/white-printer-paper-on-white-table-a2Jz9Xv8VJI)
- pouch (logo added): [Vitalii Abakumov](https://unsplash.com/photos/brown-paper-pouch-on-white-luNZR9Mcys4)
- packaging (logo added): [Clair](https://unsplash.com/photos/a-box-and-a-cup-of-coffee-xT-OoC3Zg_c)
- laptop (screen added): [Sincerely Media](https://unsplash.com/photos/turned-on-macbook-on-desk-OOHsoUNRxt8)
- social-phone (screen added): [Kelly Sikkema](https://unsplash.com/photos/person-holding-white-iphone-5-c-roJv_dmHKVA)
# ts
