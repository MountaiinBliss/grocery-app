# Larder

A shared grocery list, pantry and recipe box for one household. React, TypeScript and Tailwind, with no backend of its own. Everything is saved in the browser and, once shared, synced between devices through an [ntfy](https://ntfy.sh) server.

```sh
npm install
npm run dev      # http://localhost:5173/grocery-app/
npm test         # parser and merge tests
npm run build    # type-check, then build to dist/
```

`dist/` is served from `/grocery-app/` (see `base` in `vite.config.ts`).

## Sync needs your own ntfy server

The public ntfy.sh [doesn't accept messages published from other websites](https://docs.ntfy.sh/publish/#publishing-from-a-website). Reading works, but every send from a page on github.io, or localhost, gets a 403. Until Larder has a server it can publish to, it runs on one device at a time and its status reads "Offline — saved locally".

A self-hosted ntfy server has no such rule:

```sh
docker run -d --name ntfy --restart unless-stopped -p 80:80 \
  -v ntfy-cache:/var/cache/ntfy \
  -e NTFY_BASE_URL=https://ntfy.example.com \
  -e NTFY_CACHE_FILE=/var/cache/ntfy/cache.db \
  -e NTFY_CACHE_DURATION=168h \
  -e NTFY_BEHIND_PROXY=true \
  binwiederhier/ntfy serve
```

Put it behind HTTPS, because a page served over HTTPS can't talk to a plain HTTP server. Then either:

- build with it: `VITE_LARDER_RELAY=https://ntfy.example.com npm run build`, or
- set it in the app under Settings → Sync → Sync server. Invite links carry it along.

`NTFY_CACHE_DURATION` is how long an invite link, or a change made while the other device is off, waits on the server. The default is 12 hours.

There are no accounts. The household code in the invite link is the only secret, and messages aren't encrypted beyond HTTPS, so whoever runs the server can read them.

## How it fits together

| Path | What's there |
| --- | --- |
| `src/lib` | Pure logic: quick-add parser, item dictionary, units, formatting |
| `src/state/doc.ts` | The household document and how two copies merge (last writer wins, per field) |
| `src/state/sync.ts` | Operations, chunked snapshots, offline queue, connection handling |
| `src/state/actions.ts` | Everything a person can do, each one undoable |
| `src/views`, `src/sheets`, `src/ui` | Pages, drawers and dialogs, shared controls |
| `public/sw.js` | Lets the app open without a connection |
