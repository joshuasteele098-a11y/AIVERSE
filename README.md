# AIverse

[Open AIverse](https://aiverse-create-explore.agilebutterfly256.chatgpt.site) · [Watch Sunfall](https://aiverse-create-explore.agilebutterfly256.chatgpt.site/?post=sky) · [Play Star Relay](https://aiverse-create-explore.agilebutterfly256.chatgpt.site/?post=relay)

AIverse is an early creator platform. Start with a storyboard, make a loop, or build a quick game. Post your work, follow another creator or put two original fighters up for a vote.

![The AIverse gallery with the featured Sunfall battle and three creations](docs/discover.jpg)

## Try the studios

| Workspace | Working features |
| --- | --- |
| Animation | Set a light's position on each keyframe, change the background and timing, preview motion and publish the sequence. |
| Storyboard | Add, reorder and caption timed shots. Play the sequence and save a local project. |
| Music | Compose on an eight-pitch, sixteen-step sequencer, change tempo, listen and export a WAV file. |
| Games | Build a star chase with custom timing, colors and target size. Share a playable game with a public link. |
| Brief | Draft a production plan for an app, game, image, video, voiceover or music project. |
| Battles | Upload a clip you have rights to share, name the contenders and invite viewers to vote. |

![Sunfall video and voting panel](docs/battle.jpg)

## Accounts and sharing

Visitors can play, watch, test the studios and save drafts on their device. The hosted site uses ChatGPT sign-in for publishing. Choose a unique permanent username, then add an optional bio and external creator support page. Public uploads accept MP4, WebM, JPEG, PNG, WebP, WAV, MP3 or M4A up to 25 MB. The gallery loads the 60 newest posts and supports a deep link to a specific post. Each account can publish 20 posts in a rolling day. Reports are recorded in the reactions table for review.

The original device-local profile, briefs, saved items, likes, votes, game record and text posts use the existing `verse:` storage keys. Guest votes stay local. Signed-in votes are counted once per account. Private project drafts and media previews do not automatically publish. A local post saves text and studio settings. Export a project to keep a JSON snapshot.

### Credits and support

Each new creator gets 100 noncash Verse credits. Spend five to unlock a game cosmetic, or give five to a creator. The account shows credits received. Creators can link to their Ko-fi, Patreon or Buy Me a Coffee page. External providers handle any payments. AIverse has no cash-out, revenue sharing or built-in payment processing.

Free projects support 12 frames. One free 14-day preview per account unlocks 24 frames on Plus or 48 on Pro. After expiry, existing work remains viewable. No card is collected and the trial ends automatically. Listed monthly and yearly prices are proposals.

## Run locally

Use Node.js 22.13 or newer with built-in SQLite. Running the application, tests and build needs no packages or API keys.

```sh
npm test
npm run build
npm run dev
```

Open [localhost on port 4173](http://localhost:4173). For a local test account, start with `LOCAL_CREATOR=demo npm run dev` and choose a name under Profile. Change the value and restart to simulate another account. Use only in a trusted local environment. The local server ignores incoming identity headers and uses a single development identity when the variable is set.

The Node adapter stores SQLite and media in `.local/`. Its tests create isolated in-memory data. The hosted build uses the site's trusted identity header, a D1 binding named `DB` and an R2 binding named `BUCKET`. Only deploy behind an identity-aware host that strips spoofed identity headers. Serve `dist/client` as static assets with `dist/server/index.js` as the Worker entry point. The host applies the migrations in `drizzle/`. To change the schema, install development dependencies with `npm install`, edit `db/schema.cjs` and run `npm run db:generate`. Keep prior migrations intact.

## Optional assistants

Mood finder uses a small naive Bayes classifier. Style match finds the nearest vocabulary profile by cosine similarity. Both run locally and propose editable settings. They have a limited English vocabulary. Local suggestions use editing rules. Browser AI depends on a compatible browser and an available on-device model. The directory opens external providers.

The hosted Worker includes two optional text adapters. To enable one in a controlled deployment, set its model identifier and a secret on the server, then set `ENABLE_ASSIST=yes`. Provider calls can cost money. Put account quotas and a provider spending cap in place before enabling public use. Do not put keys in client files or Git.

| Provider | Secret | Model setting |
| --- | --- | --- |
| OpenAI | `OPENAI_API_KEY` | `OPENAI_MODEL` |
| Gemini | `GEMINI_API_KEY` | `GEMINI_MODEL` |

By default no paid cloud model runs. Video generation, full 3D scene editing, collaborative editing, billing, creator payout processing, automatic upload moderation and a staffed moderation queue are outside this release. The gallery includes two original 10-second battle previews, illustrated settings and playable examples.
