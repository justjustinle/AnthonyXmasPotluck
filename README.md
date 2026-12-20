# 🎄 Anthony's Xmas Potluck 2026

A cosy, real-time potluck sign-up page for Anthony's WhatsApp group. Guests open
the link, type their name (that puts them on the guest list) and claim a dish.
No accounts, no passwords. Every open phone updates instantly.

**Stack:** React + Vite + TypeScript, Tailwind CSS 4, Lucide icons, Supabase
(Postgres, anonymous Auth, Realtime), an optional Claude-powered recipe and
idea helper, deployed on Vercel.

## Try it in 30 seconds (Demo Mode)

```bash
npm install
```
```bash
npm run dev
```

Open http://localhost:5173. With no Supabase settings the app runs in **Demo
Mode**: sample dishes and guests (labelled "sample"), saved in your browser
only. Demo Mode follows the same rules as the real database: one guest per
name, removing is a soft delete, and only a host can restore. Open a second
tab to watch changes sync live; tap **not you?** in that tab to act as a
different guest. Any 4 to 8 digit PIN unlocks host mode, and the recipe and
idea helpers use their built-in samples.

---

## Set it up for real

### 1. Create the Supabase project

1. Go to https://supabase.com, sign in and click **New project**. Any region
   near your family is fine; the free plan is plenty for a family dinner.
2. Open **SQL Editor → New query**, paste the whole of
   [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. It creates
   the tables (`event_details`, `dishes`, `rsvps` (the guest list), `hosts`,
   `guest_aliases`, `ai_usage`, plus `host_pin_attempts` for rate limiting),
   the `active_dishes` and `active_rsvps` views, indexes, Row Level Security
   policies, triggers, the RPC functions, adds the tables to Realtime and seeds
   the event. It is safe to run again.
3. **Turn on anonymous sign-ins:** **Authentication → Sign In / Providers →
   Allow anonymous sign-ins** → enable → **Save**.
   (Optional but recommended: **Authentication → Attack Protection → enable
   CAPTCHA** if the link ever leaks beyond the family.)

### 2. Set the host PIN

The PIN is checked inside the database and never shipped to the browser. It
lives in **Supabase Vault**. In the SQL Editor run (use your own PIN; 6+ digits
is safer):

```sql
select vault.create_secret('482613', 'host_pin');
```

To change it later:

```sql
select vault.update_secret((select id from vault.secrets where name = 'host_pin'), 'new-pin');
```

Wrong guesses are rate-limited (5 per device and 30 overall per 15 minutes).
Anyone who enters the right PIN gets host rights on that device only. To
remove a host, run `delete from hosts;` (or tap **Leave** in the host strip).

### 3. Connect the app

In Supabase open **Project Settings → API** (or **Connect**) and copy the
**Project URL** and the **anon / publishable key** (it is designed to be
public; RLS protects the data).

For local development, create `.env.local` next to `package.json`:

```bash
cp .env.example .env.local
```

then fill in:

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

Restart `npm run dev`. The Demo Mode banner disappears and you're live.

### 4. (Optional) Turn on the AI helpers

Two serverless functions call Claude (`claude-sonnet-5-5` by default):

- **`/api/recipe`** writes a recipe scaled to the number of guests, with
  gentler scaling for salt, spice and leavening, real tin sizes and timings
  for big batches, and a Potluck Transport & Reheating Tip. It uses
  structured JSON output, so the card always renders.
- **`/api/idea`** suggests three traditional western Christmas dishes for a
  chosen course that nobody has claimed yet.

To switch them on:

1. Create a key at https://console.anthropic.com → **API Keys**.
2. Add it as `ANTHROPIC_API_KEY` in `.env.local` (local) and in Vercel (below).
   It has **no** `VITE_` prefix, so only the serverless functions read it and
   it never reaches the browser.
3. Optional: `RECIPE_MODEL=claude-haiku-5-5` for faster, cheaper answers.

Without a key both helpers work in **mock mode**: three festive sample recipes
(mulled wine, a vegan Wellington and a gingerbread traybake) scaled in the
browser with the same rules, and a curated list of ideas.

**Cost controls.** Both endpoints share one guard
([`api/_lib/guard.ts`](api/_lib/guard.ts)), so they follow the same rules:

- **Session check.** When Supabase is configured, a call needs the guest's
  session token (every guest gets an anonymous one automatically).
- **Per-guest limit.** At most 8 calls per guest per endpoint every 10
  minutes. Calls are counted in Postgres (table `ai_usage`, function
  `take_ai_quota`) per guest, so the limit holds across every serverless
  instance and cold start.
- **Daily cap.** At most `AI_DAILY_CAP` = **150** AI calls per day (UTC) in
  total, across both endpoints. When the cap is reached the app quietly falls
  back to mock mode and shows a friendly note ("The elves have used up today's
  AI magic...") instead of an error.
- **Output token caps.** 8,000 tokens per recipe and 1,500 per set of ideas.

The limits are constants at the top of `api/_lib/guard.ts`; the database
clamps them (50 per guest, 1,000 per day) so a caller can't raise them.
Without Supabase (local development only), the same limits are kept in the
function's memory instead. Server-side refusal fallback is switched on for
Sonnet (`fallbacks: "default"`), so if a request is declined, a fallback model
answers instead.

### 5. Deploy to Vercel

1. Push this repo to GitHub (already done if you're reading this there).
2. At https://vercel.com click **Add New → Project** and import the repo.
   Vercel detects Vite automatically: build command `npm run build`, output
   `dist`. The `api/` folder becomes the `/api/recipe` and `/api/idea`
   functions.
3. Under **Environment Variables** add, for Production (and Preview if you
   like):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `ANTHROPIC_API_KEY` (optional)
   - `RECIPE_MODEL` (optional)
   - `VITE_SITE_URL` (optional, e.g. `https://anthonyxmaspotluck.vercel.app`; Vercel's
     production URL is used automatically if you leave it out)
4. Click **Deploy**. When you change env vars later, redeploy so the build
   picks them up.
5. In Supabase **Authentication → URL Configuration**, set **Site URL** to your
   Vercel URL.

Share the link in WhatsApp. The preview card uses `public/og-image.jpg`. To
regenerate it, run `node scripts/generate-images.cjs` (needs Playwright).

### 6. Test the database rules

[`supabase/tests/soft_delete_and_rls.sql`](supabase/tests/soft_delete_and_rls.sql)
checks the rules that matter: a non-host can't restore (clear `deleted_at`), a
non-host can't change another guest's dish, nobody can hard-delete, removed
rows never appear in the views the app reads, names are unique, joining and
merging behave, and the AI quota applies. Paste it into the SQL Editor and run
it: it works inside a transaction that is rolled back, so it leaves no data,
and it ends with `ALL TESTS PASSED`. To run it on a plain local Postgres, load
`supabase/tests/00_local_stub.sql` (a stand-in for Supabase's roles,
`auth.uid()` and Vault) and `schema.sql` first.

### 7. (Optional) Use the potluck from Claude (MCP)

[`api/mcp.ts`](api/mcp.ts) is a small **read-only MCP server** at
`/api/mcp`, so Claude (or any MCP client) can answer questions about the
dinner: "who's bringing dessert?", "what's still missing?", "is anyone already
doing sprouts?".

To connect it in Claude: **Settings → Connectors → Add custom connector**, and
paste `https://<your-site>/api/mcp` (for example
`https://anthonyxmaspotluck.vercel.app/api/mcp`). No login is needed.

| Tool | What it answers |
| --- | --- |
| `get_event` | Title, date, time, venue, host note, guest and dish counts |
| `list_menu` | Dishes by course, who brings each, dietary tags, and how many each course still needs (optional `course`) |
| `list_guests` | Everyone coming and what they bring (optional `name` filter) |
| `check_dish` | Whether a dish, or something very close, is already claimed (same matcher as the page) |
| `whats_needed` | Courses short of their target, most needed first, plus dietary coverage |

It reads only what the page already shows everyone (the event, active dishes
and the active guest list) with the public anon key, and it never writes:
claiming and editing stay on the page, where each guest has their own
identity. Without Supabase settings it answers from a small sample menu and
says so.

---

## Design decisions

The page is made for one family dinner, opened from WhatsApp on phones. Every
choice below favours "obvious on a phone, in one tap" over features.

### Look and feel

- **Editorial invitation, not an app.** Alabaster paper, charcoal ink, burgundy
  and antique brass; Cormorant Garamond for headings and dish names, Plus
  Jakarta Sans for small UI text. Colours are CSS variables in `src/index.css`,
  light by default, with a candlelit dark palette behind the header toggle.
- **The title.** The event is called **Anthony's Xmas Potluck**, set over two
  lines ("Anthony's Xmas", then "Potluck") with the year underneath, above the
  hand-drawn roast dinner.
- **One hand-drawn style.** All art (the roast dinner spread, the section
  dividers, course icons, elves) is inline SVG in
  `src/components/Illustrations.tsx`, with thin ink strokes and burgundy, brass
  and pine accents taken from the theme, so it follows dark mode.
- **Few lines.** Sections are separated by space and small illustrated
  vignettes rather than boxes and rules: a place setting (plate, knife and
  fork, a rolled napkin tied with a bow) above the Menu, a parade of elves
  above the Guest list, and bells on a pine swag above the recipe helper. Lists such as the Guest list have no
  dividers or dot leaders.
- **Centred section titles.** Menu, Guest list and the rest all use the shared
  `Section` component, which centres the title.
- **The dish is the star.** On the Menu the dish name is large serif text; the
  guest's name sits under it, small and light grey, with no "brought by".
- **Christmas, not a barbecue.** The second course is **Sides** (no salads),
  shown with a roasting dish of roast potatoes. The AI prompts steer sides
  toward roast potatoes, vegetables, stuffing and trimmings.
- **Motion with restraint.** The welcome gift unties, confetti marks a claim and
  elves deliver presents while the AI works. Everything stops under
  `prefers-reduced-motion`.

### Phone layout

- **Sticky bottom bar.** Once the header scrolls away, phones get **Claim a
  dish** plus an **Ideas** button, both one tap from anywhere.
- **Full-width buttons, stacked.** Actions are big buttons rather than inline
  links that wrap awkwardly on narrow screens.
- **Sheets, not pages.** Forms, recipes, confirmations and guest details slide
  up from the bottom. Sheets opened from inside a section are portalled to
  `document.body` so the sticky bar never covers them.

### Joining

- **Your name is your sign-up.** Typing a name on the welcome screen puts you
  on the Guest list. There are no RSVP statuses and no +1s: being on the list
  means you're coming.
- **Ask before matching a name.** If the name is already on the list (ignoring
  case and spaces), a sheet asks **"Is this you?"** with the name and how many
  dishes they have, and two full-width buttons:
  - **Yes, that's me** links this phone to that guest (a second phone for the
    same person).
  - **No, I'm someone else** asks you to add something to tell you apart, such
    as "Linh (Hai's side)", and adds you as a new guest.
- **One guest per name.** The database blocks a second active "Linh" (a unique
  index on the normalised name), so duplicates can't sneak in from two phones
  at once.
- **No automatic merging.** Two entries are only combined when a host chooses
  to (see Hosts below).

### Claiming a dish

- **Short form.** Just the dish name (placeholder "E.g. Roasted potatoes") and
  the course.
- **See the recipe before you commit.** **Generate a recipe** on the claim form
  reads the dish name and opens a recipe straight away. **Claim this dish** is
  pinned to the bottom of the recipe and claims it in one tap, keeping the
  course chosen on the form. **Claim it** still claims directly from the form.
- **Recipes are sized for the party.** The headcount is the number of guests
  on the Guest list, kept between 4 and 40. **Change it** on the recipe lets
  you pick a different number.
- **Similar-dish check.** Claiming something close to a dish already on the
  Menu asks "Are you sure?" once (keyword matching in `src/lib/similar.ts`).

### Ideas

- **One idea flow.** "Need an idea?" in the header and the **Ideas** button in
  the bottom bar both open **Generate me an idea**. Pick a course and the AI
  suggests dishes nobody has claimed.
- **Each idea leads to its recipe.** Ideas show **See the recipe**, so guests
  read the recipe and claim from there.
- **Waiting is fun.** AI waits show the elves animation with a short line such
  as "The elves are reading the menu…".

### Guests

- **Guest list.** A centred grid of names, each with "1 dish", "2 dishes" or
  "no dish yet".
- **Tap a name to see their dishes.** Your own dishes have an **Edit** link,
  and **Edit my details** lets you change your name (still one guest per
  name). Hosts can edit anyone.
- **Leave.** **Leave** in the footer (or **Leave the dinner** in Edit my
  details) asks first, says how many of your dishes will go and that the host
  can restore them, then takes you and your dishes off the board, clears your
  name on this phone and returns to the welcome screen.

### Hosts

- **Nothing is lost by accident.** Removing a dish, leaving and host removals
  are soft deletes: the row stays in the database with `deleted_at` set.
- **Recently removed.** In host mode, **Recently removed** lists guests and
  dishes removed in the last 14 days, each with **Restore**. A guest who left
  is listed once with the dishes that went with them; restoring the guest
  brings those dishes back too. Restoring a name that someone else has taken
  since is refused with a friendly message.
- **Manual merge.** When one person ended up on the list twice, a host opens
  one entry and picks **Same person as**. Its dishes and phones move to the
  other entry, and the extra entry is removed (restorable).

## How it works

| Thing | How |
| --- | --- |
| Guest list | One active `rsvps` row per guest. Being on the list means you're coming (no statuses, no +1s). The older `status`, `extra_people` and `dietary` columns are no longer used and keep their defaults. |
| Name confirmation | The welcome screen checks the loaded guest list for the name (case- and space-insensitive). On a match it shows "Is this you?"; **Yes** calls `join_as_guest(name)`, which links this device's anonymous id to that guest via `guest_aliases`. Every ownership rule uses `my_owner_uid()`. A unique index (`rsvps_active_name_uidx` on `normalise_name(name)` where not deleted) blocks duplicate names. |
| Soft delete | `dishes.deleted_at` and `rsvps.deleted_at`. Leave, removing a dish and host removals set it; nobody can hard-delete (no delete policy or grant). The app reads the `active_dishes` and `active_rsvps` views, which leave removed rows out, and the realtime merge drops any row that arrives with `deleted_at` set. The headcount only counts active guests. |
| Restore | A trigger (`guard_soft_delete`) lets owners and hosts set `deleted_at` (RLS decides who may update at all), but only hosts may change a removed row, which includes clearing `deleted_at`. Restoring a guest also clears the dishes removed at the same moment. |
| Merge | `merge_guests(from, into)` is host only: moves dishes, points devices at the other guest and removes the extra entry. |
| Ideas | Claude (`/api/idea`) reads the current menu and suggests western Christmas dishes nobody has claimed; each is also checked with the similar-dish matcher. "More ideas" avoids repeats. Without an AI key, or once the daily cap is reached, a curated list is used. |
| Recipe helper | `/api/recipe` returns structured JSON (ingredients, kit, method, scaling notes, transport and reheating tips). Opened from an idea or the claim form it generates straight away; from "Cooking for a crowd?" it shows the form first. The recipe can be claimed in one tap. |
| AI limits | `guardAiCall` in `api/_lib/guard.ts`, shared by both endpoints: session check, `take_ai_quota` in Postgres (8 per guest per endpoint per 10 minutes, `AI_DAILY_CAP` = 150 per day in total), and an output token cap per endpoint. The daily cap returns mock mode with a friendly note. |
| Similar-dish check | Claiming "steamed brussels sprouts" when "roasted brussel sprouts" is already on the menu asks "Are you sure?" first. Pure keyword matching in `src/lib/similar.ts` (cooking words stripped, plurals/accents/typos/synonyms normalised, generic words ignored): no AI, instant, free. |
| Welcome | A wrapped gift (burgundy, antique-gold ribbon) that unties and opens into the invitation card; "Skip" and reduced motion go straight to the card. |
| Guest identity | On first visit the app calls `supabase.auth.signInAnonymously()`. Each browser gets a persistent user id; the guest's name is remembered in localStorage. "Not you?" signs the phone out and starts a fresh guest. |
| Permissions | RLS: anyone can read; signed-in (including anonymous) users can insert rows only for their own guest; owners and hosts can update (which includes removing). Only hosts can restore or merge, and only hosts can edit the event. The UI hides buttons too, but the database is what enforces it. |
| Real-time | Supabase Realtime `postgres_changes` on `dishes`, `rsvps` and `event_details`. A removal arrives as an update with `deleted_at` set and a restore as one with it cleared. The page also resyncs on reconnect and when a phone comes back to the tab. |
| Optimistic UI | Changes appear instantly and are rolled back with a friendly message if the write fails. |
| Host mode | Footer → **Host** → PIN → `verify_host_pin` RPC compares against Vault and inserts the caller into `hosts`. Hosts can edit event details, adjust course targets, edit or remove anything, restore from **Recently removed**, merge guests, and copy or send a WhatsApp summary. |

### Acceptance checks

- **Two browsers side by side:** add a dish in one and it appears in the other
  in well under a second.
- **Name confirmation:** sign up as "Linh" in browser A. In browser B type
  "linh": the "Is this you?" sheet appears. Choose **No, I'm someone else**;
  "Linh" alone is refused, "Linh (Hai's side)" becomes a separate guest.
- **Leave and restore:** in A, claim a dish and tap **Leave**. The guest and
  the dish disappear in both browsers. Unlock host mode, open **Recently
  removed** and tap **Restore**: they come back in both.
- **Database rules:** `supabase/tests/soft_delete_and_rls.sql` ends with
  `ALL TESTS PASSED`.
- **PIN not in the bundle:** `npm run build && grep -r "your-pin" dist`
  finds nothing. The PIN only exists in Supabase Vault.
- **360 px, dark mode, reduced motion:** nothing overflows at 360 px; colours
  follow the theme toggle; snow, twinkling, confetti and transitions all
  switch off under `prefers-reduced-motion`.

## Project layout

```
api/recipe.ts                     Claude recipe function (Vercel serverless)
api/idea.ts                       Claude dish-idea function (Vercel serverless)
api/mcp.ts                        Read-only MCP server (event, menu, guests)
api/_lib/guard.ts                 Shared session check, AI limits and daily cap
supabase/schema.sql               Tables, views, RLS, triggers, RPCs, realtime, seed
supabase/tests/                   SQL checks for the database rules
src/lib/supabaseBackend.ts        Live data layer
src/lib/demoBackend.ts            Demo Mode (localStorage, cross-tab sync, same rules)
src/lib/sampleRecipes.ts          Mock-mode recipes + scaling rules
src/state/potluck.tsx             State, optimistic updates, realtime merge
src/components/                   UI (welcome, header, menu, guest list, forms, ideas, host, recipe helper)
src/components/Illustrations.tsx  Hand-drawn SVG art, course icons and the elves animation
public/og-image.jpg               WhatsApp / social preview card
```
