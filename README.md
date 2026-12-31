# Gas or Trash — J Cutta, “Baddie”

A vertical, phone-first promo page for TrunkBang Sessions’ Gas or Trash, hosted by Jovaun Rell Jemison. Visitors hear the song, then hit **GAS** or **TRASH**. Votes land on one shared tally for this song (`got-jcutta-baddie`), and every open page picks up the new numbers within a few seconds.

The page is static: `index.html`, one folder per short path, `assets/`, and this README. Origin stores a copy of the git repo. GitHub Pages serves the public site.

## Hosting

Live site: `https://contactmrjemison-dotcom.github.io/gas-or-trash/`

GitHub repo: `https://github.com/contactmrjemison-dotcom/gas-or-trash`

The homepage opens on **Now Voting**: the latest submissions from `submissions.js`, newest first. Each card plays a YouTube embed or an audio file only after the visitor presses play, shows live GAS/TRASH from the same Abacus counters as the song pages, and locks one vote per device in `localStorage`. 10 GAS flips the card to **MADE THE SHOW**. To add a submission, put one object at the top of `window.GOT_QUEUE.submissions` with `artist`, `song`, `date`, and either `youtubeId` or `audioUrl`. Optional `artistId` keeps the tally on that song’s existing vote key.

Artists submit on the site form at `#submit` or `/submit/`. The form posts to FormSubmit. Payments use the Stripe Payment Links in `site-config.js`: `stripeSubmit10`, `stripeFlyer25`, `stripeClip50`, `stripeRemix75`, and `stripeFan199`.

The site is a project page, so every URL sits under `/gas-or-trash/`. Short paths such as `/jcutta` redirect into `/?artist=` on that same prefix. Open Graph and Twitter image URLs are absolute `https://contactmrjemison-dotcom.github.io/gas-or-trash/...` links. `.github/workflows/pages.yml` publishes the repo root on every push to `main`. GitHub Pages must use **GitHub Actions** as the source.

Every song uses the Cassette look. J Cutta keeps the existing audio, cover, and tally key `got-jcutta-baddie`. Every other song uses its slug as both the artist id and the Abacus vote key.

| Artist | Song | Page | Short path |
| --- | --- | --- | --- |
| J Cutta | Baddie | `?artist=jcutta-baddie` | `/jcutta` |
| John2tact | Text me Back | `?artist=john2tact-text-me-back` | `/john2tact` |
| J-Nyce | Let Go | `?artist=j-nyce-let-go` | `/j-nyce` |
| LordSoulja | The Phone | `?artist=lordsoulja-the-phone` | `/lordsoulja` |
| LordSoulja | Trouble | `?artist=lordsoulja-trouble` | `/trouble` |
| Funeral ft. Big Bp | Cinderella | `?artist=funeral-cinderella` | `/funeral` |
| Milleni | Madonna | `?artist=milleni-madonna` | `/milleni` |
| MKT | HYWI (How You Want It) | `?artist=mkt-hywi` | `/mkt` |
| James Diem | FLOAT | `?artist=james-diem-float` | `/james-diem` |
| GMDCASH | IT GET LONELY | `?artist=gmdcash-it-get-lonely` | `/gmdcash` |
| GMDCASH | SALT SHAKER | `?artist=gmdcash-salt-shaker` | `/salt-shaker` |
| Primo Dollaz | Candy Rain YN mix | `?artist=primo-dollaz-candy-rain` | `/primo` |
| Blu Sauc3 | Blue Pill (Clean) | `?artist=blu-sauc3-blue-pill` | `/blu-sauc3` |
| Blu Sauc3 feat. 007Murc | Okay (Clean) | `?artist=blu-sauc3-okay` | `/okay` |
| Blu Sauc3 | Money In The Way (Clean) | `?artist=blu-sauc3-money-in-the-way` | `/money` |

Trouble reuses The Phone’s cover. MKT and Blu Sauc3 use a square crop of the press photo. James Diem and both GMDCASH songs use a type label because no image was attached.

Share links once it is live:

- `https://<project>.pages.dev/jcutta` — pretty path. `jcutta/index.html` has J Cutta’s title, description, and cover baked in for iMessage and Instagram.
- `https://<project>.pages.dev/?artist=jcutta-baddie` — same page.

For each new artist, add `artists/<id>.js` and a folder `<short>/index.html` copied from `jcutta/index.html` with that artist’s title, description, cover URL, and the same redirect script with `?artist=<id>`. The script keeps the `/gas-or-trash/` prefix. Crawlers read the stub. People are sent into the app.

Netlify is the same idea: Add new site → Import from Git → publish directory is the repo root, no build command. Dragging the folder onto [app.netlify.com/drop](https://app.netlify.com/drop) also works, but it is not tied to git.

## What’s in the box

| Path | Role |
| --- | --- |
| `index.html` | The show. Branding, voting, and the four looks live here. |
| `artists/jcutta-baddie.js` | Everything that changes per artist. |
| `assets/baddie-master.mp3` | “Baddie” master, 320 kbps, about 3:03. |
| `assets/baddie-cover.jpg` | Cover art, also the share image. |
| `assets/brand/` | TrunkBang / Gas or Trash marks, banners, certificate, icons. |
| `examples/placeholder-config.js` | The old fictional artist, if you want a no-file demo. |

J Cutta is the live config: Atlanta, New Wave, “Baddie,” out December 11, 2026. Instagram is the only linked profile, [instagram.com/datsjcutta](https://instagram.com/datsjcutta). Empty social fields stay hidden.

## A new artist

Per-artist data is one file, `artists/<id>.js`. J Cutta is `artists/jcutta-baddie.js`.

1. Copy that file to `artists/your-artist-song.js`.
2. Change `id` (this is also the vote namespace), name, song, `songUrl`, `cover`, `release`, socials, and `shareText`. Drop the mp3 and cover anywhere under the site and point the paths at them. `photos: []` until you have press shots; the cover is the hero.
3. Open `?artist=your-artist-song`. The page loads `artists/<id>.js` for any id other than the built-in demo. Empty social strings stay hidden.
4. Update the `<meta property="og:…">` tags in `index.html` `<head>` to the same name, song, and description. **Crawlers do not run JavaScript**, so those tags are what iMessage, Slack, Facebook, and X read. After you deploy, replace `contactmrjemison-dotcom.github.io/gas-or-trash` with the real origin, no trailing slash.

The show settings (Abacus, Firebase, Supabase, brand art, host) stay in the `CONFIG` block in `index.html`.

## Looks

Four start screens share one layout. Pick with `theme` by setting `variation` in the artist file, or override on the link:

| `?v=` | Look |
| --- | --- |
| 1 | Chevrons, smoke, and drifting embers. Embers pick up as GAS leads. |
| 2 | Vinyl grooves. The record turns slowly and the rings swell on the kick. |
| 3 | Neon stage. Spotlights, haze, and a light sweep across the cover. |
| 4 | Trunk glow. Two faint subs and a warm leak from an open trunk. |
| 5 | Cassette. The default. The song lives on a tape shell; reels spin and the tape winds as it plays. |

Numbers under the listen button switch looks without leaving the page. The same atmosphere stays behind the voting screen.

The page samples the cover and uses the strongest color as the neon glow, so the next cover retints the frame on its own. A bass pulse, a slow grain, a tilt parallax, and a shift toward fire or ice as the tally moves are meant to be felt more than noticed. `prefers-reduced-motion` turns the motion off.

## Playback

The page tries to start the song out loud on load. iPhone and most Android browsers will refuse that until a tap. When they do, the track still starts **muted** so the glow and the grooves can move, and the first touch, scroll, or key anywhere on the page unmutes it and eases the volume up. The pink **Tap to listen** pill is that cue. A desktop browser will sometimes start audible on its own and then fade into the voting screen.

`photos` is a list of image paths. It is empty on purpose: there are no press shots yet, so the hero uses `cover`. Add paths later and the hero becomes a swipeable carousel. Leave `songUrl` as `""` and the page synthesizes a short looping beat instead (see `examples/placeholder-config.js`).

Theme colors are sampled from the Baddie cover (cream `#f6e8c3`, gold `#f5c525`, hot pink `#e62078`, teal `#14b8a6`). Set `theme.backgroundImage` to a banner path, for example `assets/brand/banner-fire-smoke.jpg`, to put a photo under the cream wash.

Brand files you can swap in `CONFIG.brand` or use as backgrounds:

- `logo-diamond.webp` — header mark
- `banner-tap-fire-ice.jpg` — tap-to-listen overlay (other `banner-*.jpg` files are alternates)
- `icon-gas.webp` / `icon-trash.webp` — button icons
- `certificate.jpg` — “Officially voted GAS” certificate, filled with artist, song, and date when the live GAS share wins
- `square-flat-or.jpg` — source of the favicon
- `mark-trunk.png`, `mark-fire-ice.png`, `mark-flat-cans.png`, `mark-silver-or.png` — extra marks

The certificate shows only after a live tally reaches `certifyMinVotes` (default 10) and GAS is at least `certifyGasShare` (default 60%). Tap the badge to open it.

## Votes

Default provider is **[Abacus](https://github.com/JasonLovesDoggo/abacus)**, a keyless counter at `https://abacus.jasoncameron.dev`. No account. This song uses:

- read: `GET /get/got-jcutta-baddie/gas` and `/get/got-jcutta-baddie/trash`
- vote: `GET /hit/got-jcutta-baddie/gas` or `/trash`

`/hit` adds exactly 1 and returns the new value. A missing key is treated as 0. The page polls every `pollMs` (3 seconds) while the tab is visible, paints the click immediately, then replaces that number with the server value.

Limits, measured against the live API:

- CORS is `*`, so the browser can call it directly.
- About **30 requests per 10 seconds per IP** (`RateLimit-Policy: 30;w=10`). One phone is fine (two reads every 3 seconds, plus a vote). A whole venue on one Wi‑Fi can trip the limit. That is the main reason to move a real show onto Firebase or Supabase.
- The namespace is public. Anyone who can guess `got-jcutta-baddie` can read or add to it. Fine for a live show tally, not for anything that has to be a sealed ballot. The earlier key `jcutta-baddie` still holds 5 test GAS votes. Abacus will not reset a counter that was created by `/hit` without an admin key, so the live page uses the fresh key, which starts at 0.
- Counters with no hits for about 6 months expire.
- There is no auth and no way to rewind a count from the page.

If the host cannot be reached, the page says so and keeps voting in `localStorage` on that device only. When the host answers again, the on-screen numbers switch back to the shared tally. A tap is ignored for `cooldownMs` (1 second). Set `oneVotePerDevice: true` to allow a single stored vote per browser for that namespace. That lock is local; it is not enforced by Abacus.

### Firebase Realtime Database

1. Create a project and a Realtime Database.
2. Set `votes.provider` to `"firebase"` and `votes.firebaseDatabaseUrl` to the database URL with no trailing slash, for example `https://your-project-default-rtdb.firebaseio.com`.
3. Publish these rules. They allow anyone to read, and to add exactly 1 to `gas` or `trash`. They do not allow deletes or jumps.

```json
{
  "rules": {
    "gasortrash": {
      "$artist": {
        ".read": true,
        "gas": {
          ".write": "newData.isNumber() && newData.val() <= 100000000 && ((!data.exists() && newData.val() === 1) || (data.exists() && newData.val() === data.val() + 1))"
        },
        "trash": {
          ".write": "newData.isNumber() && newData.val() <= 100000000 && ((!data.exists() && newData.val() === 1) || (data.exists() && newData.val() === data.val() + 1))"
        }
      }
    }
  }
}
```

Counts are stored at `gasortrash/{namespace}`. The page increments with a `PATCH` and `{".sv": {"increment": 1}}`, which is atomic, and refreshes on the same poll interval. The database URL is visible in the page, same as any public client config. The rules are what stop someone from resetting the tally.

### Supabase

1. Create a project. In the SQL editor, run:

```sql
create table if not exists public.gas_or_trash_tallies (
  artist_key text primary key,
  gas integer not null default 0 check (gas >= 0),
  trash integer not null default 0 check (trash >= 0),
  updated_at timestamptz not null default now()
);

alter table public.gas_or_trash_tallies enable row level security;

grant select on public.gas_or_trash_tallies to anon, authenticated;

create policy "public read tallies"
  on public.gas_or_trash_tallies
  for select
  to anon, authenticated
  using (true);

create or replace function public.gas_or_trash_vote(p_key text, p_side text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.gas_or_trash_tallies;
begin
  if p_side not in ('gas', 'trash') then
    raise exception 'invalid side';
  end if;
  if p_key is null or p_key !~ '^[a-z0-9][a-z0-9-]{0,79}$' then
    raise exception 'invalid key';
  end if;

  insert into public.gas_or_trash_tallies (artist_key)
  values (p_key)
  on conflict (artist_key) do nothing;

  if p_side = 'gas' then
    update public.gas_or_trash_tallies
      set gas = gas + 1, updated_at = now()
      where artist_key = p_key
      returning * into rec;
  else
    update public.gas_or_trash_tallies
      set trash = trash + 1, updated_at = now()
      where artist_key = p_key
      returning * into rec;
  end if;

  return json_build_object('gas', rec.gas, 'trash', rec.trash);
end;
$$;

revoke all on function public.gas_or_trash_vote(text, text) from public;
grant execute on function public.gas_or_trash_vote(text, text) to anon, authenticated;
```

There is no insert/update/delete policy, so the anon key cannot write the table directly. The function is `security definer` and only adds 1 to `gas` or `trash`.

2. Set `votes.provider` to `"supabase"`, `votes.supabaseUrl` to `https://YOUR-PROJECT.supabase.co`, and `votes.supabaseAnonKey` to the anon public key (Project Settings → API). The anon key is meant to ship in a browser. Do not put the service-role key in this file.

Live updates are the same 3-second poll, which stays inside a single HTML file with no client library.

## Share link

The share button uses the system share sheet when the browser has one, and copies the text otherwise. SMS, WhatsApp, X, and Facebook are always there.

`share.shortUrl` is optional. When it is set, that URL is what the share text carries. Mint one after deploy:

- Point a domain or path you own at the page (`gasortrash.com/baddie`, or a GitHub Pages path).
- Or use a free shortener (Bitly, TinyURL, Dub) and paste the result into `share.shortUrl`.

The Open Graph URL in `<head>` should stay the canonical page URL, not necessarily the short link.

## Deploy

The site is the repo root. `assets/baddie-master.mp3` must be served as `audio/mpeg`. GitHub Pages, Netlify, and Vercel do that by default. `.nojekyll` is included so GitHub Pages does not drop files.

**GitHub Pages.** Push the branch, then Settings → Pages → Deploy from a branch → the branch root. The public URL looks like `https://USER.github.io/REPO/`. Put that origin into the Open Graph tags.

**Netlify.** Add a new site from the repo, or drag the folder onto the Netlify drop zone. Publish directory is the repo root. Build command is empty.

**Vercel.** Import the repo. Framework preset: Other. Output is the project root. No build command.

Then play the track on a phone once. iOS and Android block autoplay until the first tap; the “Tap to listen” overlay is that tap. The play/pause control stays on the page after that.

## Limits

- **Autoplay.** Most mobile browsers will not start audio until a tap. The overlay is the fallback, and the first tap starts the track. A desktop browser sometimes starts it on its own.
- **Announcer voice.** GAS / TRASH is spoken with the Web Speech API at a low pitch and slow rate, preferring a male English voice when the device has one. The voice list differs by phone, and a few browsers have no voices at all. The crowd cheer (GAS) and buzzer (TRASH) are generated with the Web Audio API, so they still play. Set `sfx.gasUrl` or `sfx.trashUrl` to your own files if you want recorded effects. The song ducks for about a second and a half during the call.
- **Haptics.** A short vibration fires where `navigator.vibrate` exists (mostly Android, and only on https).
- **Shared tally.** See the Abacus limits above. The live tally is public under `got-jcutta-baddie` and starts at zero. Switching provider does not move the old numbers over.
- **Certificate.** It waits for a live lead, not a single vote, so a brand-new tally does not mint one immediately.
- **File size.** The master is about 7 MB. The first tap streams it; the rest of the page is images and one HTML file.
