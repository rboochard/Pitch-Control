/**
 * Standalone production server for Expo static builds.
 *
 * Serves the output of build.js (static-build/) with two special routes:
 * - GET / or /manifest with expo-platform header → platform manifest JSON
 * - Browser requests → exported React Native Web app from web-build/
 * - GET /expo-go → optional Expo Go launch page
 * Native bundles are still served from static-build/.
 *
 * Zero external dependencies — uses only Node.js built-ins (http, fs, path).
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const STATIC_ROOT = path.resolve(__dirname, '..', 'static-build');
const WEB_ROOT = path.resolve(__dirname, '..', 'web-build');
const TEMPLATE_PATH = path.resolve(__dirname, 'templates', 'landing-page.html');
const basePath = (process.env.BASE_PATH || '/').replace(/\/+$/, '');
const DEFAULT_ORIGIN = 'http://localhost';
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  // The app is intentionally shown inside Replit's cross-origin preview iframe.
  'content-security-policy': "frame-ancestors 'self' https://replit.com https://*.replit.com https://*.replit.dev https://*.replit.app",
  'referrer-policy': 'no-referrer',
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.map': 'application/json',
};

function getAppName() {
  try {
    const appJsonPath = path.resolve(__dirname, '..', 'app.json');
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf-8'));
    return typeof appJson.expo?.name === 'string'
      ? appJson.expo.name
      : 'App Landing Page';
  } catch {
    return 'App Landing Page';
  }
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function toScriptString(value) {
  return JSON.stringify(value)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
}

function normalizeHost(value) {
  if (typeof value !== 'string' || !value || /[\s,/@\\?#]/.test(value)) {
    return null;
  }

  try {
    const parsed = new URL(`http://${value}`);
    if (
      !parsed.hostname ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== '/' ||
      parsed.search ||
      parsed.hash
    ) {
      return null;
    }
    return parsed.host.toLowerCase();
  } catch {
    return null;
  }
}

function parseAllowedHosts(value) {
  if (Array.isArray(value)) {
    return value.map(normalizeHost);
  }
  if (typeof value !== 'string' || !value.trim()) return [];
  return value.split(',').map((host) => normalizeHost(host.trim()));
}

function isAllowedHost(host, allowedHosts) {
  if (!allowedHosts.length) return true;
  const requested = new URL(`http://${host}`);
  return allowedHosts.some((allowedHost) => {
    if (!allowedHost) return false;
    const allowed = new URL(`http://${allowedHost}`);
    return allowed.hostname === requested.hostname &&
      (!allowed.port || allowed.port === requested.port);
  });
}

function getRequestOrigin(req, options) {
  const requestHost = normalizeHost(req.headers.host);
  if (!requestHost) return { error: 'Invalid Host header' };

  const allowedHosts = options.allowedHosts;
  if (allowedHosts.some((host) => !host)) {
    return { error: 'Invalid allowed-host configuration' };
  }
  if (!isAllowedHost(requestHost, allowedHosts)) {
    return { error: 'Host is not allowed' };
  }

  let host = options.publicHost || requestHost;
  let protocol = 'https';
  if (options.trustProxyHeaders) {
    const forwardedHostHeader = req.headers['x-forwarded-host'];
    if (forwardedHostHeader !== undefined) {
      const forwardedHost = normalizeHost(forwardedHostHeader);
      if (!forwardedHost) return { error: 'Invalid forwarded host' };
      if (!isAllowedHost(forwardedHost, allowedHosts)) {
        return { error: 'Forwarded host is not allowed' };
      }
      host = forwardedHost;
    }

    const forwardedProtoHeader = req.headers['x-forwarded-proto'];
    if (forwardedProtoHeader !== undefined) {
      if (
        typeof forwardedProtoHeader !== 'string' ||
        !['http', 'https'].includes(forwardedProtoHeader.toLowerCase())
      ) {
        return { error: 'Invalid forwarded protocol' };
      }
      protocol = forwardedProtoHeader.toLowerCase();
    }
  }

  return { origin: `${protocol}://${host}` };
}

function isWithinRoot(root, target) {
  const relative = path.relative(root, target);
  return relative === '' || (
    !relative.startsWith(`..${path.sep}`) &&
    relative !== '..' &&
    !path.isAbsolute(relative)
  );
}

function resolveFileWithinRoot(root, relativePath) {
  let realRoot;
  let realFile;
  try {
    realRoot = fs.realpathSync(root);
    realFile = fs.realpathSync(path.resolve(realRoot, relativePath));
  } catch {
    return null;
  }
  return isWithinRoot(realRoot, realFile) ? { realRoot, realFile } : null;
}

function setSecurityHeaders(res) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(name, value);
  }
}

function sendError(res, status, message) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(message);
}

function serveManifest(platform, res, staticRoot) {
  const resolved = resolveFileWithinRoot(staticRoot, path.join(platform, 'manifest.json'));
  if (!resolved) {
    res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({ error: `Manifest not found for platform: ${platform}` }),
    );
    return;
  }

  let manifest;
  try {
    manifest = fs.readFileSync(resolved.realFile, 'utf-8');
  } catch {
    res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: `Manifest not found for platform: ${platform}` }));
    return;
  }
  res.writeHead(200, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-cache',
    'expo-protocol-version': '1',
    'expo-sfv-version': '0',
  });
  res.end(manifest);
}

function serveLandingPage(res, landingPageTemplate, appName, origin, requestBasePath) {
  const baseUrl = origin;
  const host = new URL(origin).host;
  const expsUrl = `exps://${host}${requestBasePath || ''}`;

  const html = landingPageTemplate
    .replace(/BASE_URL_PLACEHOLDER/g, () => escapeHtml(baseUrl))
    .replace(/EXPS_URL_ATTRIBUTE_PLACEHOLDER/g, () => escapeHtml(expsUrl))
    .replace(/EXPS_URL_JSON_PLACEHOLDER/g, () => toScriptString(expsUrl))
    .replace(/APP_NAME_PLACEHOLDER/g, () => escapeHtml(appName));

  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
}

function serveStaticFile(urlPath, res, root, fallback = false) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(urlPath);
  } catch {
    sendError(res, 400, 'Invalid path');
    return true;
  }
  if (decodedPath.includes('\0') || decodedPath.includes('\\')) {
    sendError(res, 400, 'Invalid path');
    return true;
  }
  const resolvedRoot = path.resolve(root);
  let relativePath = `.${decodedPath}`;
  let candidatePath = path.resolve(resolvedRoot, relativePath);

  if (!isWithinRoot(resolvedRoot, candidatePath)) {
    sendError(res, 403, 'Forbidden');
    return true;
  }

  let resolved = resolveFileWithinRoot(resolvedRoot, relativePath);
  let isDirectory = false;
  if (resolved) {
    try {
      isDirectory = fs.statSync(resolved.realFile).isDirectory();
    } catch {
      resolved = null;
    }
  }

  if (!resolved || isDirectory) {
    if (!fallback || path.extname(decodedPath)) return false;
    relativePath = 'index.html';
    resolved = resolveFileWithinRoot(resolvedRoot, relativePath);
    if (!resolved) return false;
    try {
      if (fs.statSync(resolved.realFile).isDirectory()) return false;
    } catch {
      return false;
    }
  }

  const ext = path.extname(resolved.realFile).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  let content;
  try {
    content = fs.readFileSync(resolved.realFile);
  } catch {
    return false;
  }
  res.writeHead(200, {
    'content-type': contentType,
    'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  res.end(content);
  return true;
}

function createServer({
  staticRoot = STATIC_ROOT,
  webRoot = WEB_ROOT,
  requestBasePath = basePath,
  allowedHosts = parseAllowedHosts(process.env.ALLOWED_HOSTS),
  publicHost = process.env.PUBLIC_HOST || null,
  trustProxyHeaders = process.env.TRUST_PROXY_HEADERS === 'true',
} = {}) {
  // Configure PUBLIC_HOST for a canonical public origin, ALLOWED_HOSTS for
  // request/proxy host checks, and TRUST_PROXY_HEADERS only behind a trusted proxy.
  const normalizedAllowedHosts = parseAllowedHosts(allowedHosts);
  const normalizedPublicHost = publicHost ? normalizeHost(publicHost) : null;
  if (normalizedAllowedHosts.some((host) => !host)) {
    throw new Error('ALLOWED_HOSTS must contain valid host names separated by commas.');
  }
  if (publicHost && !normalizedPublicHost) {
    throw new Error('PUBLIC_HOST must be a valid host name without a scheme or path.');
  }
  const landingPageTemplate = fs.readFileSync(TEMPLATE_PATH, 'utf-8');
  const appName = getAppName();

  return http.createServer((req, res) => {
    setSecurityHeaders(res);
    try {
      const requestOrigin = getRequestOrigin(req, {
        allowedHosts: normalizedAllowedHosts,
        publicHost: normalizedPublicHost,
        trustProxyHeaders,
      });
      if (requestOrigin.error) return sendError(res, 400, requestOrigin.error);

      const requestTarget = req.url || '/';
      if (!requestTarget.startsWith('/') || requestTarget.startsWith('//')) {
        return sendError(res, 400, 'Invalid request URL');
      }
      let url;
      try {
        url = new URL(requestTarget, DEFAULT_ORIGIN);
      } catch {
        return sendError(res, 400, 'Invalid request URL');
      }
      if (url.origin !== DEFAULT_ORIGIN) return sendError(res, 400, 'Invalid request URL');

      let pathname = url.pathname;
      const atNativePrefix = requestBasePath &&
        (pathname === requestBasePath || pathname.startsWith(`${requestBasePath}/`));

      if (atNativePrefix) {
        pathname = pathname.slice(requestBasePath.length) || '/';
      }

      if (pathname === '/' || pathname === '/manifest') {
        const platform = req.headers['expo-platform'];
        if (platform === 'ios' || platform === 'android') {
          return serveManifest(platform, res, staticRoot);
        }
      }

      if (pathname === '/expo-go') {
        return serveLandingPage(
          res,
          landingPageTemplate,
          appName,
          requestOrigin.origin,
          requestBasePath,
        );
      }

      if (serveStaticFile(pathname, res, staticRoot)) return;

      // Keep old shared browser links usable, while the web router uses root URLs.
      if (atNativePrefix && !req.headers['expo-platform']) {
        res.writeHead(302, { location: `${pathname}${url.search}` });
        res.end();
        return;
      }

      if (serveStaticFile(pathname, res, webRoot, true)) return;
      sendError(res, 404, 'Not Found');
    } catch {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      sendError(res, 500, 'Internal Server Error');
    }
  });
}

const server = createServer();
if (require.main === module) {
  const port = parseInt(process.env.PORT || '3000', 10);
  server.listen(port, '0.0.0.0', () => {
    console.log(`Serving Pitch Control web and native builds on port ${port}`);
  });
}

module.exports = server;
module.exports.createServer = createServer;
