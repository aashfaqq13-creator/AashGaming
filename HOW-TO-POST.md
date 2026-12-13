# How to post on AashGaming

Every news story, review, guide and video is one small text file. The site builds all its pages and lists from those files, so you never edit the HTML pages by hand.

There are two ways to post:

- **Use the web editor.** It's the easiest: you get forms, buttons and a text editor.
- **Edit the text files yourself.** Use any editor, such as Notepad or VS Code.

Both change the same files, so you can mix them.

---

## One-time setup

1. Install **Node.js** (the "LTS" version) from nodejs.org.
2. Open a terminal in this folder and run:

   ```
   npm install
   ```

---

## Use the web editor

Run:

```
npm run cms
```

Then open these in your browser:

- **http://localhost:8080/admin/** for the editor. Click **Login**: no password is needed on your own computer.
- **http://localhost:8080/** to preview the site. It updates by itself a moment after you save.

In the editor:

- Pick **News**, **Reviews**, **Guides** or **Videos**.
- Click the **New** button, fill in the form, then click **Publish → Publish now**.
- **Releases & settings** holds the release calendar and your site settings: name, social links, video series and topic buttons.
- Use **Draft** to save a post that you don't want on the site yet.
- Use **Cover image** to upload a picture. If you don't add one, the post gets automatic artwork in the site's colours.

Press **Ctrl+C** in the terminal to stop.

---

## Edit the files yourself

| To add…              | Make a new file in…                          |
|----------------------|----------------------------------------------|
| A news story         | `src/posts/news/`                            |
| A review             | `src/posts/reviews/`                         |
| A guide              | `src/posts/guides/`                          |
| A gameplay video     | `src/posts/videos/`                          |
| A release date       | Edit `src/_data/releases.yaml`               |
| Social links and settings | Edit `src/_data/site.yaml`              |

To make a new post, the easiest way is to **copy an existing file**, rename it and change the text.

- The file name becomes the web address. For example, `my-story.md` becomes `news/my-story.html`.
- Use lowercase letters and dashes only.

### A news story

```markdown
---
title: "Starfall Drift gets a surprise co-op mode"
date: 2026-12-12T10:00:00
topic: news            # news, patch notes, preview, feature, hardware, esports, deals or guide
platforms: [playstation, pc]   # any of: pc, playstation, xbox, nintendo, mobile
summary: "One or two sentences shown in the lists."
image: /img/uploads/starfall.jpg   # optional; put the picture in src/img/uploads/
lead: false            # true = big story at the top of the news page
homepage: false        # true = the big feature at the top of the homepage (instead of the featured review)
trending: false        # true = shows in the Trending lists
draft: false           # true = hidden from the site
---

Your story goes here. Leave an empty line between paragraphs.

## A heading

- A bulleted list
- **Bold** and *italic* work too
```

### A review

Reviews use the same layout, plus these lines:

```yaml
game: "Hollow Crown"
score: 8.7
genre: action
platform_text: "PS5 · PC"        # optional: how the platforms are written
pros: ["Precise controls", "Stunning art"]
cons: ["Short main story"]
featured: true                   # true = the homepage feature and Editor's choice
```

### A guide

```yaml
game: "Embervault Saga"   # write it the same way every time so guides group together
type: tips                # walkthrough, tips, builds, tier or beginner
difficulty: easy          # easy, medium or hard
```

### A video

```yaml
title: "Embervault Saga: first hour"
youtube: dQw4w9WgXcQ      # the part after watch?v= in the YouTube link
type: play                # play, boss, first or stream
length: "58:12"
series: "Embervault Saga" # must match a series name in site.yaml
```

The text under the second `---` is the video description.

### Things to watch for

- Put text in **"quotes"** if it contains a colon (`:`), for example `title: "Neon Harbor: Prologue"`.
- Write dates as `2026-12-12`.
- To leave something out, delete the line or mark the post `draft: true`.

---

## Where the site lives

The site is hosted on **Cloudflare Pages** at **https://aashgaming.pages.dev**.

- Every change that reaches GitHub (a post published in the online editor, or a push from GitHub Desktop) makes Cloudflare rebuild the site automatically, usually in under a minute.
- The free plan allows 500 builds a month and unlimited visitors, so there's no need to save up changes.
- Build settings (in Cloudflare → Workers & Pages → aashgaming → Settings): build command `npm run build`, output folder `_site`.

The old Netlify site (aashgaming.netlify.app) has its builds stopped and is no longer updated.

### Edit online, from any computer

Go to **https://aashgaming.pages.dev/admin/** and click **Login with GitHub**.

How the login works, in case it ever needs fixing:
- The small sign-in helper is in the `functions/api` folder, and it runs on Cloudflare.
- It uses the **AashGaming editor** app in your GitHub settings (Settings → Developer settings → OAuth Apps). Its callback address is `https://aashgaming.pages.dev/api/callback`.
- Cloudflare stores the app's `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` under **aashgaming → Settings → Variables and secrets**. If you make a new client secret on GitHub, paste it there, then redeploy.

---

## Where things live

```
src/posts/        your posts (news, reviews, guides, videos)
src/_data/        release calendar and site settings
src/img/uploads/  pictures for posts
src/css, src/js   the design and page behaviour
src/_includes/    page layouts (only for design changes)
src/admin/        the web editor's settings
_site/            the built website (made for you; don't edit)
functions/api/    the online editor's GitHub sign-in (runs on Cloudflare)
```
