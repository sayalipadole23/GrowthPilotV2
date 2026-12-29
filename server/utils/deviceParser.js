const UAParser = require('ua-parser-js');

/**
 * Extracts client IP strictly from Express `req.ip` / socket address
 * (configured with `app.set('trust proxy', ...)` on the server).
 * Never trusts browser-supplied IP fields in request body or custom headers.
 */
function getClientIp(req) {
  const raw = req.ip || req.socket?.remoteAddress || 'unknown';
  if (raw === '::1') return '127.0.0.1';
  if (raw.startsWith('::ffff:')) return raw.slice(7);
  return raw;
}

function parseDeviceInfo(req) {
  const userAgent = req.get('user-agent') || '';
  const parser = new UAParser(userAgent);
  const res = parser.getResult();

  const browser = res.browser.name
    ? `${res.browser.name}${res.browser.version ? ` ${res.browser.version.split('.')[0]}` : ''}`
    : 'Unknown Browser';
  const os = res.os.name
    ? `${res.os.name}${res.os.version ? ` ${res.os.version}` : ''}`
    : 'Unknown OS';
  const deviceType = res.device.type
    ? res.device.type.charAt(0).toUpperCase() + res.device.type.slice(1)
    : 'Desktop';
  const device = res.device.vendor || res.device.model
    ? `${[res.device.vendor, res.device.model].filter(Boolean).join(' ')} (${deviceType})`
    : deviceType;

  return {
    ipAddress: getClientIp(req),
    device,
    browser,
    os,
    userAgent: userAgent.slice(0, 500),
  };
}

module.exports = { getClientIp, parseDeviceInfo };
