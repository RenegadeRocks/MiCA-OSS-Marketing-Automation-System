# MiCA — AI Marketing Campaign Automation

> Fill a short form-> Get a complete cross-channel professional marketing campaign and all assets for — emails, WhatsApp messages, Instagram posts — in five minutes. All assets can be saved in one click.

[![Live demo](https://img.shields.io/badge/Live_demo-mica--oss.netlify.app-FF7A00.svg)](https://mica-oss.netlify.app/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Built with Vite](https://img.shields.io/badge/Vite-7-646cff.svg)](https://vitejs.dev/)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](https://www.typescriptlang.org/)

> 🏆 First Prize Winners of Cohort 5 of the [AI Generalist Fellowship by Outskill](https://outskill.com) (Demo Day: 28 March 2026). Built by Satbir Singh, Sumanth Krishna, Rushin Savani, Sachin Sablok, and Aditya Ashutosh Panda — released to the community as MIT-licensed software.

MiCA is an open-source marketing automation tool: give it a description of your workshop, business, or product; it chooses a proven marketing strategy to maximise effect, then builds a 1-to-45-day ultra-detailed marketing campaign and distribution plan across email, WhatsApp, and Instagram. The campaign and all its assets can be saved as a PDF in one click, or copied into your own tools. MiCA needs just **one API key** (OpenRouter, for all the campaign writing); two more are optional — Replicate adds AI-generated images to the Instagram posts, and HeyGen adds a spoken avatar video that walks you through your finished campaign.

> ⚠️ **Deployment scope.** MiCA is designed for **self-hosted or trusted single-user use**. In the current architecture, provider API keys (OpenRouter, Replicate, HeyGen) are read in the browser and called directly from the client — this is fine for personal use, internal tools, or a small trusted team, but **don't expose this app publicly without putting the AI calls behind your own server**. See [Limitations and roadmap](#limitations-and-roadmap) below.

---

## A look at MiCA

![MiCA landing page](./docs/screenshots/01-landing-hero.png)
*The landing page — describe your business, get a complete campaign in five minutes.*

![Campaign dashboard with HeyGen avatar video](./docs/screenshots/03-dashboard-overview.png)
*The dashboard — a HeyGen avatar introduces your campaign, the strategy is laid out (methodology, duration, budget), and one click launches across channels.*

![Dashboard strategy panel — Target Persona and Chosen Methodology](./docs/screenshots/02-dashboard-strategy.png)
*Strategy panel — MiCA picks a proven marketing framework (PAS, AIDA, etc.) for the business, defines the target persona with pain points, and explains why this approach fits.*

![Campaign timeline — week-by-week message and post schedule](./docs/screenshots/06-campaign-timeline.jpg)
*Campaign timeline — every email, WhatsApp message, and Instagram post scheduled by day with subject lines and content previews.*

![Instagram posts with AI-generated images](./docs/screenshots/04-dashboard-instagram.png)
*Instagram tab — AI-generated post images, captions, and hashtags scheduled across the campaign.*

![WhatsApp messages view](./docs/screenshots/05-dashboard-whatsapp.png)
*WhatsApp tab — campaign messages drafted in conversational tone with day-by-day scheduling, ready to send-test or export.*

---

## Try it without setup (Demo Mode)

The fastest way to see what MiCA does — no API keys, no Supabase, no signup.

### Option A — Hosted demo (zero setup)

👉 **[mica-oss.netlify.app](https://mica-oss.netlify.app/)** — click around in the browser. Demo mode is pre-enabled; the dashboard shows a real campaign for the Happiness Program by Art of Living, including a HeyGen avatar video, Instagram posts, email sequences, and WhatsApp drafts. No account needed.

### Option B — Run it locally

**Prerequisites:** [git](https://git-scm.com/downloads) and Node.js **20.19 or newer** ([download](https://nodejs.org/)). Check with `node -v`.

```bash
git clone https://github.com/RenegadeRocks/MiCA-OSS-Marketing-Automation-System.git mica
cd mica
npm install
npm run dev
```

Open `http://localhost:5173`, click the **"Demo Mode"** toggle in the bottom-left corner, then click **Create Campaign**. *(If port 5173 is already in use, Vite picks the next available port — check the terminal output for the actual URL.)* The DoodleMap walks you through the prompts (type any text — it's a demo).

Demo mode bundles all the assets locally — works offline, no internet required after `npm install`.

---

## Run it for real (your own campaigns)

To generate actual campaigns for your own business, you need three things: a free Supabase project, one API key, and 10 minutes.

### 1. Set up Supabase (5 minutes)

1. Go to [supabase.com](https://supabase.com) → **New project** (free tier is enough)
2. In the Supabase dashboard:
   - **Settings → API** → copy your **Project URL** and **anon public key**
   - **SQL Editor → New query** → paste the entire contents of [`supabase/schema.sql`](./supabase/schema.sql) → **Run**. This creates all the tables, RLS policies, and storage buckets MiCA needs.
   - If the SQL errors with `permission denied for table buckets`, your Supabase plan restricts SQL-based bucket creation. Follow the inline fallback instructions in `schema.sql` to create the 5 buckets manually via Storage → New bucket, then re-run **only the storage-policy block** at the bottom of the file (the fallback instructions in the file point to it).
   - **Recommended for self-hosting:** go to **Authentication → Sign In / Providers → Email** and turn **off** "Confirm email". Otherwise every new account must click a confirmation link that Supabase sends from a heavily rate-limited built-in mailer (a few emails per hour), and the link redirects to Supabase's default site URL rather than your app unless you also configure **Authentication → URL Configuration**.

### 2. Configure environment

Copy `.env.example` to `.env` and fill in the Supabase URL + anon key. The AI keys are optional here — you can either set them in `.env` or paste them into MiCA's in-app **Settings** page (recommended for non-developers).

```bash
cp .env.example .env
# Edit .env — set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
```

### 3. Get API keys

Only the first key is required. Skip the optional ones — you can add them any time later in Settings, and MiCA simply generates campaigns without those extras until you do.

| Provider | Required? | What it powers | Where to get a key | Cost |
|---|---|---|---|---|
| [OpenRouter](https://openrouter.ai/keys) | **Required** | All campaign writing (strategy, emails, WhatsApp, captions) | Sign up → API Keys | Pay-per-use; depends on the model — with the default Opus-class model expect roughly $0.50–$1 per campaign (pin a cheaper model via `VITE_OPENROUTER_MODEL` to cut this) |
| [Replicate](https://replicate.com/account/api-tokens) | Optional | AI-generated images on Instagram posts | Sign up → API Tokens | ~$0.02 per image |
| [HeyGen](https://app.heygen.com/settings?nav=API) | Optional | A spoken avatar video that walks you through your campaign | Settings → API | One credit per video; free tier includes a few |

### 4. Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173`, sign up for a local account, click the **Settings** gear icon in the navbar, and paste your OpenRouter key (plus any optional keys). Then click **Create Campaign** and follow the DoodleMap prompts.

---

## Put MiCA online (share it with others)

`npm run dev` runs MiCA on your own computer. To give other people a link, deploy it one of the two ways below. Either way, first do [step 1 (Supabase)](#1-set-up-supabase-5-minutes) above. Once your site has an address, also enter it in Supabase under **Authentication → URL Configuration → Site URL**, so sign-up emails link back to your site.

Each person who uses the site adds their own AI keys in **Settings**. The keys are stored in their own browser and never baked into the site.

### Option 1 — Netlify (easiest: free, no server)

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/RenegadeRocks/MiCA-OSS-Marketing-Automation-System)

1. Click the button and sign in to Netlify with GitHub. Netlify copies MiCA into your GitHub account and asks for two values: your Supabase **Project URL** and **anon public key**.
2. Wait about two minutes for the build, then open the link Netlify gives you.
3. Sign up, open **Settings**, and paste your OpenRouter key.

To change a setting later, go to Netlify → **Site configuration → Environment variables**, then **Deploys → Trigger deploy**. Settings are baked in when the site is built, so a change only takes effect after a new deploy.

### Option 2 — Your own server, with Docker (for organisations)

On any Linux server with [Docker](https://docs.docker.com/engine/install/) installed:

```bash
git clone https://github.com/RenegadeRocks/MiCA-OSS-Marketing-Automation-System.git mica
cd mica
cp .env.example .env        # set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
docker compose up -d --build
```

MiCA is now running at `http://<your-server>:8080`. Set `MICA_PORT` in `.env` to use a different port. After editing `.env`, run `docker compose up -d --build` again. Before sharing the link, put it behind **HTTPS** (your usual reverse proxy or load balancer) so passwords never travel unencrypted. The database can be Supabase's hosted service or your own [self-hosted Supabase](https://supabase.com/docs/guides/self-hosting).

### Other hosts (Vercel, Cloudflare Pages, your own web server)

MiCA is a static site: `npm run build` writes it to `dist/`. Your host needs two rules:

1. Serve `index.html` for any path that isn't a file, so links like `/campaigns` work on refresh.
2. Forward `/api/replicate/*` to `https://api.replicate.com/v1/*`. Replicate refuses calls made directly from a browser, so the site relays them. Forward only the three paths in the examples below, and never add a Replicate token of your own to the rule, or anyone could spend your credit.

Without rule 2, everything works except AI images, and the Settings page explains what's missing. [`docker/nginx.conf.template`](./docker/nginx.conf.template) and [`public/_redirects`](./public/_redirects) are working examples.

---

## What MiCA does, end to end

1. **DoodleMap onboarding** — an interactive prompt-builder where you describe your product, audience, dates, budget, and tone of voice. Branching follow-up questions based on what you've already said.
2. **Strategy generation** — the AI agent builds a 4–6 week campaign strategy: phases (Problem → Agitate → Solve → Urgency), recommended channels, target audience refinement, key messages.
3. **Asset generation** — emails (with subject lines, preheaders, bodies, CTAs), WhatsApp message drafts, Instagram captions with hashtags + AI-generated images for each post.
4. **Avatar video (optional)** — if you added a HeyGen key, MiCA writes a personalized walkthrough script and generates an avatar video presenting your campaign to you. Generation takes ~9 minutes in the background; you can leave the page and come back — MiCA resumes checking automatically when you reopen the campaign. Without a HeyGen key this step is simply skipped, and you can generate the video later from the dashboard.
5. **Dashboard** — a single page with all of it: video player, social posts (with regenerate-image buttons), email & WhatsApp tabs, execution log, launch button.

---

## Project structure

```
mica/
├─ src/
│  ├─ App.tsx                  — routing + global providers
│  ├─ context/                 — Auth, Animation, EyeballMood
│  ├─ pages/
│  │  ├─ LandingPage.tsx       — public marketing page
│  │  ├─ Auth/                 — Login, Signup
│  │  ├─ Settings.tsx          — paste-your-API-keys UI
│  │  └─ Campaign/
│  │     ├─ CreateCampaign.tsx (DoodleMap entry)
│  │     ├─ DoodleMap/         — interactive prompt-builder canvas
│  │     ├─ TonePreview.tsx
│  │     ├─ GeneratingCampaign.tsx
│  │     └─ Dashboard.tsx      — per-campaign hub
│  ├─ services/
│  │  ├─ aiService.ts          — OpenRouter calls
│  │  ├─ imageService.ts       — Replicate (with Supabase Storage upload)
│  │  └─ videoService.ts       — HeyGen (resumable across sessions)
│  ├─ lib/
│  │  ├─ supabase.ts           — Supabase client init
│  │  └─ apiKeys.ts            — localStorage-first / env-fallback resolver
│  └─ data/demoData.ts         — bundled demo campaign (Happiness Program)
├─ supabase/
│  └─ schema.sql               — paste into Supabase SQL Editor on first setup
├─ docs/
│  └─ heygen-webhook-setup.md  — optional: webhook-based video status
├─ public/
│  ├─ media/                   — landing-page videos
│  ├─ demo-assets/             — bundled demo images + video
│  └─ _redirects               — Netlify routing + Replicate relay
├─ docker/nginx.conf.template  — nginx routing + Replicate relay (Docker)
├─ Dockerfile, docker-compose.yml — self-host with Docker
├─ netlify.toml                — Netlify build settings (Deploy button)
├─ .env.example
├─ LICENSE
└─ README.md
```

---

## Architecture notes worth knowing

- **Demo mode is the bypass path.** When `localStorage.mica_demo_mode === 'true'`, every Supabase and AI-provider call is short-circuited and pre-baked demo data is served. Use this to evaluate the UX without spending API credits.
- **API keys come from one of two places.** Per-user (in the Settings page → localStorage) wins over install-time (`.env`). Either works. Demo mode short-circuits both.
- **Video generation is resumable.** Once HeyGen accepts the job, the `video_id` is persisted to Supabase. The Dashboard polls HeyGen directly every 15 seconds — close the tab, come back hours later from any device, polling resumes. Completed videos are uploaded to Supabase Storage so the URL doesn't expire.
- **AuthProvider doesn't gate UI rendering.** Public routes (`/`, `/login`, `/signup`, `/settings`) render even if Supabase is unreachable. This avoids the "blank page when backend is down" failure mode.
- **No backend code** — MiCA is a pure frontend that talks directly to Supabase and the three AI providers. No server to deploy, no edge functions required (though [optional HeyGen webhooks](./docs/heygen-webhook-setup.md) are documented for advanced setups).

---

## Tech stack

- **React 19** + **TypeScript** + **Vite 7**
- **Tailwind CSS 4** (`@tailwindcss/vite`)
- **react-router-dom v7**
- **framer-motion** for animation
- **Supabase** (auth, Postgres, Storage)
- **OpenRouter** for LLM access (default model: `anthropic/claude-opus-4.6`)
- **Replicate** for image generation (nano-banana-pro fallback chain)
- **HeyGen** for AI avatar video generation

---

## Limitations and roadmap

- **Supabase Free tier** caps storage uploads at 50 MB per file. Most HeyGen videos fit comfortably (8–25 MB), but oversize videos transparently fall back to HeyGen's CDN URL (which expires after the provider's TTL). Upgrade to Supabase Pro for the 5 GB cap.
- **HeyGen video cancellation is a soft cancel** — HeyGen has no public abort API, so the in-app "Cancel" button stops MiCA from waiting but doesn't refund the credit. The video may still appear in your HeyGen library after generation.
- **No backend means no scheduled execution.** The "launch campaign" flow integrates with [n8n](https://n8n.io/) webhooks (optional) for actual email/WhatsApp/Instagram delivery. Without n8n, MiCA says so clearly in the launch dialog and nothing is auto-sent — you get a beautifully drafted campaign you can copy-paste into your existing tools.
- **Data is isolated per user.** Row-level security scopes every campaign table and every private upload folder (contact lists, product documents) to the account that created it, and only the uploader can delete or replace a generated image or video — one Supabase project can serve multiple users, each seeing only their own campaigns. Generated images and videos are served from public buckets, so anyone holding a file's exact link can view it. (If your database was set up with an older copy of `schema.sql`, re-run the whole file — it's safe to re-run: older versions let any logged-in user read other users' uploaded files and the waitlist.) An AI key put in `.env` is baked into the site's code, where anyone who can open the site can read it, logged in or not. On any shared or hosted install, have each user paste their own keys in Settings instead. (The Netlify and Docker setups above never bake AI keys in.)

---

## Contributing

PRs welcome — especially for: improved demo data, new tone-of-voice presets, better AI prompts, and translations.

Open an [issue](https://github.com/RenegadeRocks/MiCA-OSS-Marketing-Automation-System/issues) for bugs, feature requests, or questions. Discussion before large PRs is appreciated.

---

## Authors

MiCA was built during the AI Generalist Fellowship by [Outskill](https://outskill.com) (Cohort 5, Demo Day 28 March 2026), where it won the cohort.

- **Satbir Singh**
- **Sumanth Krishna**
- **Rushin Savani**
- **Sachin Sablok**
- **Aditya Ashutosh Panda**

---

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for the full release history (v0.1.0 onward).

---

## License

MIT — see [LICENSE](./LICENSE).

This project bundles demo content (the Happiness Program by Art of Living) for educational purposes. The Happiness Program is a real volunteer-led wellness program by [Art of Living](https://www.artofliving.org/) — included as a meaningful real-world example of what MiCA can produce.
