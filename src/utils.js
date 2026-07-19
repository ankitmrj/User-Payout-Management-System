const crypto = require('crypto');

function generateId(prefix = '') {
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `${prefix}${id}`;
}

function nowIso() {
  return new Date().toISOString();
}

function toMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) throw new Error('Invalid money value');
  return Math.round(num * 100) / 100;
}

function hoursBetween(a, b) {
  return Math.abs(new Date(b).getTime() - new Date(a).getTime()) / (1000 * 60 * 60);
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

module.exports = {
  generateId,
  nowIso,
  toMoney,
  hoursBetween,
  sendJson,
  parseBody,
};
