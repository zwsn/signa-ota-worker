import { describe, expect, test } from "bun:test";
import { handleRequest } from "./index";

const BASE = "https://signa-ota.example.workers.dev";

function manifestRequest(params: Record<string, string>, method = "GET"): Request {
  const url = new URL("/manifest.plist", BASE);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return new Request(url.toString(), { method });
}

describe("signa-ota-worker (Mode 1 stateless manifest)", () => {
  test("GET / returns service metadata", async () => {
    const res = handleRequest(new Request(`${BASE}/`));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; service: string; mode: string; endpoints: string[] };
    expect(json.ok).toBe(true);
    expect(json.service).toBe("signa-ota-worker");
    expect(json.mode).toBe("manifest-only");
    expect(json.endpoints).toEqual(["/health", "/manifest.plist"]);
  });

  test("GET and HEAD /health return 200 JSON with no-store", async () => {
    const getRes = handleRequest(new Request(`${BASE}/health`));
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("Cache-Control")).toBe("no-store");
    const json = (await getRes.json()) as { ok: boolean; service: string; mode: string; version: string };
    expect(json).toEqual({
      ok: true,
      service: "signa-ota-worker",
      mode: "manifest-only",
      version: "0.1.0",
    });

    const headRes = handleRequest(new Request(`${BASE}/health`, { method: "HEAD" }));
    expect(headRes.status).toBe(200);
    expect(headRes.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
    expect(Number(headRes.headers.get("Content-Length"))).toBeGreaterThan(0);
    expect(await headRes.text()).toBe("");
  });

  test("accepts 127.0.0.1, localhost, and [::1] loopback URLs", async () => {
    const loopbackUrls = [
      "http://127.0.0.1:8787/app.ipa",
      "http://localhost:8787/app.ipa",
      "http://[::1]:8787/app.ipa",
    ];
    for (const pkgUrl of loopbackUrls) {
      const res = handleRequest(
        manifestRequest({
          url: pkgUrl,
          bundleId: "app.signa.demo",
          title: "Signa Demo",
          version: "1.2.3",
        }),
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toBe("application/xml; charset=utf-8");
      const xml = await res.text();
      expect(xml).toContain(`<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"`);
      expect(xml).toContain("<string>software-package</string>");
      expect(xml).toContain(`<string>${pkgUrl}</string>`);
      expect(xml).toContain("<string>app.signa.demo</string>");
      expect(xml).toContain("<string>1.2.3</string>");
      expect(xml).toContain("<string>Signa Demo</string>");
    }
  });

  test("HEAD /manifest.plist returns exact XML headers and Content-Length with empty body", async () => {
    const params = {
      url: "http://127.0.0.1:8787/app.ipa",
      bundleId: "app.signa.demo",
      title: "Signa Demo",
    };
    const getRes = handleRequest(manifestRequest(params, "GET"));
    const getBytes = new TextEncoder().encode(await getRes.text()).byteLength;

    const headRes = handleRequest(manifestRequest(params, "HEAD"));
    expect(headRes.status).toBe(200);
    expect(headRes.headers.get("Content-Type")).toBe("application/xml; charset=utf-8");
    expect(headRes.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate");
    expect(headRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(Number(headRes.headers.get("Content-Length"))).toBe(getBytes);
    expect(await headRes.text()).toBe("");
  });

  test("escapes XML special characters in title and url query parameters", async () => {
    const res = handleRequest(
      manifestRequest({
        url: "http://127.0.0.1:8787/app.ipa?token=a&b=c",
        bundleId: "app.signa.escape",
        title: `Signa <Test> & "App" '1'`,
      }),
    );
    expect(res.status).toBe(200);
    const xml = await res.text();
    expect(xml).toContain("<string>http://127.0.0.1:8787/app.ipa?token=a&amp;b=c</string>");
    expect(xml).toContain("<string>Signa &lt;Test&gt; &amp; &quot;App&quot; &apos;1&apos;</string>");
  });

  test("supports optional https iconUrl and rejects external http iconUrl", async () => {
    const okRes = handleRequest(
      manifestRequest({
        url: "http://127.0.0.1:8787/app.ipa",
        bundleId: "app.signa.icon",
        title: "Signa Icon",
        iconUrl: "https://example.com/icon.png",
      }),
    );
    expect(okRes.status).toBe(200);
    const xml = await okRes.text();
    expect(xml).toContain("<string>display-image</string>");
    expect(xml).toContain("<string>full-size-image</string>");
    expect(xml).toContain("<string>https://example.com/icon.png</string>");

    const badRes = handleRequest(
      manifestRequest({
        url: "http://127.0.0.1:8787/app.ipa",
        bundleId: "app.signa.icon",
        title: "Signa Icon",
        iconUrl: "http://example.com/icon.png",
      }),
    );
    expect(badRes.status).toBe(400);
  });

  test("accepts explicit loopback icon URLs and escapes both image assets", async () => {
    const params = { url: "http://127.0.0.1:8787/app.ipa", bundleId: "app.signa.icon", title: "Demo" };
    const prefix = "http://localhost:8787/";
    for (const iconUrl of [
      "http://127.0.0.1:1024/session/icon.png?x=1&y=2",
      "http://localhost:8787/session/icon.png",
      "http://[::1]:65535/session/icon.png",
      prefix.padEnd(1024, "a"),
    ]) {
      const res = handleRequest(manifestRequest({ ...params, iconUrl }));
      expect(res.status).toBe(200);
      const xml = await res.text();
      expect(xml.split("<string>" + iconUrl.replaceAll("&", "&amp;") + "</string>").length - 1).toBe(2);
    }
  });

  test("rejects invalid loopback icon authorities, paths, ports and lengths", () => {
    const params = { url: "http://127.0.0.1:8787/app.ipa", bundleId: "app.signa.icon", title: "Demo" };
    for (const iconUrl of [
      "http://127.0.0.2:8787/icon.png", "http://127.1:8787/icon.png",
      "http://localhost.example:8787/icon.png", "http://[::2]:8787/icon.png",
      "http://localhost/icon.png", "http://localhost:1023/icon.png", "http://localhost:65536/icon.png",
      "http://u:p@localhost:8787/icon.png", "http://@localhost:8787/icon.png",
      "http://localhost:8787", "http://localhost:8787/icon.png#frag", "http://localhost:8787/icon.png#",
      "http://localhost:8787/i\ncon.png", "http://localhost:8787/i%0Dcon.png",
      "http://localhost:8787/".padEnd(1025, "a"), "ftp://localhost:8787/icon.png",
    ]) {
      expect(handleRequest(manifestRequest({ ...params, iconUrl })).status).toBe(400);
    }
  });

  test("rejects non-loopback, invalid scheme, missing/privileged port, credentials, and bad metadata", () => {
    const invalidCases: Array<Record<string, string>> = [
      { url: "http://evil.com:8080/a.ipa", bundleId: "app.signa.demo", title: "Demo" },
      { url: "https://evil.com:8443/a.ipa", bundleId: "app.signa.demo", title: "Demo" },
      { url: "https://127.0.0.1:8443/a.ipa", bundleId: "app.signa.demo", title: "Demo" },
      { url: "http://127.0.0.1/app.ipa", bundleId: "app.signa.demo", title: "Demo" },
      { url: "http://127.0.0.1:80/app.ipa", bundleId: "app.signa.demo", title: "Demo" },
      { url: "http://127.0.0.1:443/app.ipa", bundleId: "app.signa.demo", title: "Demo" },
      { url: "http://user:pass@127.0.0.1:8787/a.ipa", bundleId: "app.signa.demo", title: "Demo" },
      { url: "http://127.0.0.1:8787/a.ipa", bundleId: "invalid..id", title: "Demo" },
      { url: "http://127.0.0.1:8787/a.ipa", bundleId: "app.signa.demo.", title: "Demo" },
      { url: "http://127.0.0.1:8787/a.ipa", bundleId: "app.signa.demo", title: "   " },
      { url: "http://127.0.0.1:8787/a.ipa", bundleId: "app.signa.demo" },
      { url: "http://127.0.0.1:8787/a.ipa", bundleId: "app.signa.demo", title: "Demo", version: "1.0<bad>" },
    ];
    for (const params of invalidCases) {
      const res = handleRequest(manifestRequest(params));
      expect(res.status).toBe(400);
    }
  });

  test("rejects title containing XML 1.0 illegal control characters", () => {
    const badTitles = [
      "Bad\u0000Title",
      "Bad\u0007Title",
      "Bad\u001fTitle",
      "Bad\u007fTitle",
      "Bad\nTitle",
    ];
    for (const title of badTitles) {
      const res = handleRequest(
        manifestRequest({
          url: "http://127.0.0.1:8787/a.ipa",
          bundleId: "app.signa.demo",
          title,
        }),
      );
      expect(res.status).toBe(400);
    }
  });

  test("rejects url containing fragments or control characters", () => {
    const badUrls = [
      "http://127.0.0.1:8787/app.ipa#frag",
      "http://127.0.0.1:8787/app\u0000.ipa",
      "http://127.0.0.1:8787/app\n.ipa",
      "http://127.0.0.1:8787/app\u007f.ipa",
    ];
    for (const url of badUrls) {
      const res = handleRequest(
        manifestRequest({
          url,
          bundleId: "app.signa.demo",
          title: "Demo",
        }),
      );
      expect(res.status).toBe(400);
    }
  });

  test("returns 405 for POST and 404 for unknown routes", () => {
    expect(handleRequest(new Request(`${BASE}/health`, { method: "POST" })).status).toBe(405);
    expect(handleRequest(new Request(`${BASE}/unknown`)).status).toBe(404);
  });
});
