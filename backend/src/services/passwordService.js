const crypto = require('crypto');
const bcrypt = require('bcryptjs');

/**
 * Password Hashing & Verification Service
 * - Uses Node's native C++ OpenSSL `crypto.scrypt` (memory-hard, non-blocking on libuv threadpool,
 *   RFC 7914 standard N=16384, r=8, p=1, 64-byte derived key, 16-byte salt).
 * - Remains 100% backwards-compatible with existing bcryptjs ($2a$/$2b$) password hashes and
 *   flags them for seamless background re-hashing on successful login.
 */

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;

const scryptAsync = (password, salt, keylen, options) =>
  new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });

const hashPassword = async (plainPassword) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(String(plainPassword), salt, KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString('hex')}`;
};

const verifyPassword = async (plainPassword, storedHash) => {
  if (!plainPassword || !storedHash) {
    return { valid: false, needsRehash: false };
  }

  // Native scrypt format
  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 6) return { valid: false, needsRehash: false };
    const [, nStr, rStr, pStr, salt, expectedHex] = parts;
    const N = parseInt(nStr, 10);
    const r = parseInt(rStr, 10);
    const p = parseInt(pStr, 10);
    const expected = Buffer.from(expectedHex, 'hex');
    const derived = await scryptAsync(String(plainPassword), salt, expected.length, { N, r, p });
    const valid = derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    return { valid, needsRehash: false };
  }

  // Legacy bcrypt ($2a$ / $2b$ / $2y$) hashes — remain fully valid and upgrade transparently
  if (storedHash.startsWith('$2')) {
    const valid = await bcrypt.compare(String(plainPassword), storedHash);
    return { valid, needsRehash: valid };
  }

  return { valid: false, needsRehash: false };
};

module.exports = {
  hashPassword,
  verifyPassword
};
