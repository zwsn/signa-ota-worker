const SERVICE_NAME = "signa-ota-worker";
const SERVICE_VERSION = "0.1.0";
const WORKER_MODE = "manifest-only";

const ALLOWED_LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]", "::1"]);
const BUNDLE_ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9.-]{1,254}$/;
const VERSION_REGEX = /^[A-Za-z0-9._+-]{1,64}$/;
const MAX_TITLE_LENGTH = 120;
const MAX_URL_LENGTH = 2048;
const MAX_ICON_URL_LENGTH = 1024;
const MIN_PORT = 1024;
const MAX_PORT = 65535;

const encoder = new TextEncoder();

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function jsonResponse(body: unknown, status: number, method: string): Response {
  const payload = JSON.stringify(body);
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": String(encoder.encode(payload).byteLength),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  return new Response(method === "HEAD" ? null : payload, { status, headers });
}

function validateLoopbackPackageUrl(raw: string | null): { ok: true; value: string } | { ok: false; error: string } {
  if (!raw || raw.trim().length === 0) {
    return { ok: false, error: "Missing required query parameter: url" };
  }
  if (raw.length > MAX_URL_LENGTH) {
    return { ok: false, error: "Query parameter url exceeds maximum length" };
  }
  if (/[\x00-\x1f\x7f]/.test(raw)) {
    return { ok: false, error: "Query parameter url must not contain control characters" };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: "Invalid url format" };
  }

  if (parsed.protocol !== "http:") {
    return { ok: false, error: "Package url must use http: scheme for loopback Mode 1" };
  }
  if (parsed.hash !== "") {
    return { ok: false, error: "Package url must not contain a fragment" };
  }
  if (parsed.username !== "" || parsed.password !== "") {
    return { ok: false, error: "Package url must not contain embedded credentials" };
  }
  if (!ALLOWED_LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { ok: false, error: "Package url hostname must be a loopback address (127.0.0.1, localhost, or [::1])" };
  }
  if (parsed.port === "") {
    return { ok: false, error: "Package url must include an explicit port between 1024 and 65535" };
  }
  if (!/^\d+$/.test(parsed.port)) {
    return { ok: false, error: "Package url port must be numeric" };
  }
  const portNum = Number(parsed.port);
  if (!Number.isInteger(portNum) || portNum < MIN_PORT || portNum > MAX_PORT) {
    return { ok: false, error: "Package url port must be between 1024 and 65535" };
  }
  if (!parsed.pathname.startsWith("/") || parsed.pathname.length === 0) {
    return { ok: false, error: "Package url must include a valid path" };
  }

  return { ok: true, value: parsed.toString() };
}

function validateBundleId(raw: string | null): { ok: true; value: string } | { ok: false; error: string } {
  if (!raw) {
    return { ok: false, error: "Missing required query parameter: bundleId" };
  }
  const trimmed = raw.trim();
  if (!BUNDLE_ID_REGEX.test(trimmed) || trimmed.includes("..") || trimmed.endsWith(".")) {
    return { ok: false, error: "Invalid bundleId format" };
  }
  return { ok: true, value: trimmed };
}

function validateTitle(raw: string | null): { ok: true; value: string } | { ok: false; error: string } {
  if (!raw) {
    return { ok: false, error: "Missing required query parameter: title" };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `title must be between 1 and ${MAX_TITLE_LENGTH} characters` };
  }
  if (/[\x00-\x1f\x7f]/.test(trimmed)) {
    return { ok: false, error: "title must not contain control characters" };
  }
  return { ok: true, value: trimmed };
}

function validateVersion(raw: string | null): { ok: true; value: string } | { ok: false; error: string } {
  if (raw === null || raw.trim().length === 0) {
    return { ok: true, value: "1.0" };
  }
  const trimmed = raw.trim();
  if (!VERSION_REGEX.test(trimmed)) {
    return { ok: false, error: "Invalid version format" };
  }
  return { ok: true, value: trimmed };
}

function validateOptionalIconUrl(raw: string | null): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === null || raw.trim().length === 0) {
    return { ok: true, value: null };
  }
  if (raw.length > MAX_ICON_URL_LENGTH) {
    return { ok: false, error: "iconUrl exceeds maximum length" };
  }
  if (/^http:/i.test(raw)) {
    // URL normalizes shorthand IPs, empty credentials, missing paths and empty fragments.
    // Require the literal loopback authority too, as the native manifest builder does.
    if (!/^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):[0-9]+\//i.test(raw) ||
        /#|%(?:[01][0-9a-f]|7f)/i.test(raw)) {
      return { ok: false, error: "Invalid loopback iconUrl" };
    }
    const loopback = validateLoopbackPackageUrl(raw);
    return loopback.ok ? loopback : { ok: false, error: "Invalid loopback iconUrl" };
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: "Invalid iconUrl format" };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, error: "iconUrl must use https or loopback http" };
  }
  if (parsed.username !== "" || parsed.password !== "") {
    return { ok: false, error: "iconUrl must not contain embedded credentials" };
  }
  return { ok: true, value: parsed.toString() };
}

function buildManifestPlist(params: {
  packageUrl: string;
  bundleId: string;
  title: string;
  version: string;
  iconUrl: string | null;
}): string {
  const escapedPkg = escapeXml(params.packageUrl);
  const escapedBundleId = escapeXml(params.bundleId);
  const escapedVersion = escapeXml(params.version);
  const escapedTitle = escapeXml(params.title);

  const imageAssets = params.iconUrl
    ? (() => {
        const escapedIcon = escapeXml(params.iconUrl);
        return `
        <dict>
          <key>kind</key>
          <string>display-image</string>
          <key>url</key>
          <string>${escapedIcon}</string>
        </dict>
        <dict>
          <key>kind</key>
          <string>full-size-image</string>
          <key>url</key>
          <string>${escapedIcon}</string>
        </dict>`;
      })()
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>items</key>
  <array>
    <dict>
      <key>assets</key>
      <array>
        <dict>
          <key>kind</key>
          <string>software-package</string>
          <key>url</key>
          <string>${escapedPkg}</string>
        </dict>${imageAssets}
      </array>
      <key>metadata</key>
      <dict>
        <key>bundle-identifier</key>
        <string>${escapedBundleId}</string>
        <key>bundle-version</key>
        <string>${escapedVersion}</string>
        <key>kind</key>
        <string>software</string>
        <key>title</key>
        <string>${escapedTitle}</string>
      </dict>
    </dict>
  </array>
</dict>
</plist>
`;
}

export function handleRequest(request: Request): Response {
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405, method);
  }

  const reqUrl = new URL(request.url);

  if (reqUrl.pathname === "/") {
    return jsonResponse(
      {
        ok: true,
        service: SERVICE_NAME,
        mode: WORKER_MODE,
        endpoints: ["/health", "/manifest.plist"],
      },
      200,
      method,
    );
  }

  if (reqUrl.pathname === "/health") {
    return jsonResponse(
      {
        ok: true,
        service: SERVICE_NAME,
        mode: WORKER_MODE,
        version: SERVICE_VERSION,
      },
      200,
      method,
    );
  }

  if (reqUrl.pathname === "/manifest.plist") {
    const pkgResult = validateLoopbackPackageUrl(reqUrl.searchParams.get("url"));
    if (!pkgResult.ok) {
      return jsonResponse({ ok: false, error: pkgResult.error }, 400, method);
    }
    const bundleResult = validateBundleId(reqUrl.searchParams.get("bundleId"));
    if (!bundleResult.ok) {
      return jsonResponse({ ok: false, error: bundleResult.error }, 400, method);
    }
    const titleResult = validateTitle(reqUrl.searchParams.get("title"));
    if (!titleResult.ok) {
      return jsonResponse({ ok: false, error: titleResult.error }, 400, method);
    }
    const versionResult = validateVersion(reqUrl.searchParams.get("version"));
    if (!versionResult.ok) {
      return jsonResponse({ ok: false, error: versionResult.error }, 400, method);
    }
    const iconResult = validateOptionalIconUrl(reqUrl.searchParams.get("iconUrl"));
    if (!iconResult.ok) {
      return jsonResponse({ ok: false, error: iconResult.error }, 400, method);
    }

    const xml = buildManifestPlist({
      packageUrl: pkgResult.value,
      bundleId: bundleResult.value,
      title: titleResult.value,
      version: versionResult.value,
      iconUrl: iconResult.value,
    });
    const byteLength = encoder.encode(xml).byteLength;
    const headers = new Headers({
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Length": String(byteLength),
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Content-Type-Options": "nosniff",
    });

    return new Response(method === "HEAD" ? null : xml, { status: 200, headers });
  }

  return jsonResponse({ ok: false, error: "Not found" }, 404, method);
}

export default {
  fetch: handleRequest,
};
