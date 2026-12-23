# signa-ota-worker

<p align="left">
  <strong>English</strong> · <a href="./README_ZH.md">简体中文</a> · <a href="./README_AR.md">العربية</a>
</p>

<p align="left">
  <img src="https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square" alt="Cloudflare Workers">
  <img src="https://img.shields.io/badge/TypeScript-Zero%20Deps-3178C6?style=flat-square" alt="TypeScript Zero Dependencies">
  <img src="https://img.shields.io/badge/License-MIT-5C6AC4?style=flat-square" alt="License MIT">
</p>

Stateless, zero-dependency, **MIT-licensed** Cloudflare Worker for local-loopback iOS `itms-services://` OTA installation — an open-source **`backloop.dev` alternative** built for [Signa](https://github.com/zwsn/Signa) and compatible with any on-device iOS IPA signer.

Runs comfortably on Cloudflare Workers' free tier (100,000 requests/day) with zero R2 buckets, zero KV namespaces, and zero secrets required.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/zwsn/signa-ota-worker)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/architecture-dark.svg">
    <img src=".github/assets/architecture-light.svg" alt="Stateless Cloudflare Worker local-loopback iOS OTA manifest.plist architecture" width="100%">
  </picture>
</p>

## How It Works

- Serves only a tiny (~1 KB) Apple OTA `manifest.plist` over Cloudflare's auto-renewed HTTPS.
- Points `software-package` strictly to the on-device loopback HTTP server (`http://127.0.0.1:<port>/app.ipa`, `http://localhost:<port>/app.ipa`, or `http://[::1]:<port>/app.ipa`, port `1024–65535`).
- Your `.ipa` never leaves the iPhone — zero R2 storage, zero upload bandwidth, zero shared TLS private keys, and zero expiry.
- Rejects non-loopback hosts, embedded credentials, privileged/missing ports, fragments, non-HTTPS `iconUrl`, and XML 1.0 control characters to prevent open-plist abuse.

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` / `HEAD` | `/` | Service metadata & available endpoints |
| `GET` / `HEAD` | `/health` | Health check (`ok`, `service`, `mode`, `version`) |
| `GET` / `HEAD` | `/manifest.plist` | Generates XML `manifest.plist` from query params: `url`, `bundleId`, `title`, optional `version`, optional HTTPS `iconUrl` |

## Test Locally

```sh
bun test
```

## Self-Host / Deploy

Use the **Deploy to Cloudflare** button above, or deploy directly from the repo root (edit `name` in `wrangler.toml` if desired):

```sh
npx wrangler deploy
```

Verify your deployed Worker:

```sh
curl https://<your-worker>.workers.dev/health
# {"ok":true,"service":"signa-ota-worker","mode":"manifest-only","version":"0.1.0"}
```

Then enter your Worker HTTPS URL in **Signa → Settings → Install Service**. For a step-by-step free-tier and dashboard walkthrough, see [How to Self-Host Signa's Cloudflare Worker](https://udidsign.com/guides/signa-self-host-cloudflare-worker).

## Related

- Main iOS app (GPL-3.0): [zwsn/Signa](https://github.com/zwsn/Signa)
- Self-host tutorial: [How to Self-Host Signa's Cloudflare Worker](https://udidsign.com/guides/signa-self-host-cloudflare-worker)
- Full setup guide: [Signa Open-Source iOS IPA Signer Guide](https://udidsign.com/guides/signa-ios-open-source-ipa-signer-guide)

## License

[MIT](./LICENSE)
