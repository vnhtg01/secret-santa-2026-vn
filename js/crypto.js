// Mã hoá / giải mã kết quả bốc thăm bằng mật khẩu (PBKDF2 + AES-GCM).
// Dùng chung cho trình duyệt và script Node (scripts/draw.js).
const SSCrypto = (() => {
  const ITER = 150000;
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const subtle = () => globalThis.crypto.subtle;

  const norm = (pw) => String(pw).trim().toLowerCase().replace(/\s+/g, "");
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function deriveKey(pw, salt) {
    const base = await subtle().importKey("raw", enc.encode(norm(pw)), "PBKDF2", false, ["deriveKey"]);
    return subtle().deriveKey(
      { name: "PBKDF2", salt, iterations: ITER, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function encrypt(obj, pw) {
    const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(pw, salt);
    const ct = await subtle().encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj)));
    return { s: b64(salt), i: b64(iv), c: b64(ct) };
  }

  async function decrypt(box, pw) {
    try {
      const key = await deriveKey(pw, unb64(box.s));
      const pt = await subtle().decrypt({ name: "AES-GCM", iv: unb64(box.i) }, key, unb64(box.c));
      return JSON.parse(dec.decode(pt));
    } catch (e) {
      return null; // sai mật khẩu
    }
  }

  // Mã hoá nhanh bằng khoá ngẫu nhiên 256-bit (base64) — dùng cho tin nhắn Ma sói
  const keyCache = {};
  const rawKey = (k) => (keyCache[k] ||= subtle().importKey("raw", unb64(k), "AES-GCM", false, ["encrypt", "decrypt"]));
  async function encryptK(obj, k) {
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const ct = await subtle().encrypt({ name: "AES-GCM", iv }, await rawKey(k), enc.encode(JSON.stringify(obj)));
    return { i: b64(iv), c: b64(ct) };
  }
  async function decryptK(box, k) {
    try {
      const pt = await subtle().decrypt({ name: "AES-GCM", iv: unb64(box.i) }, await rawKey(k), unb64(box.c));
      return JSON.parse(dec.decode(pt));
    } catch (e) { return null; }
  }
  const newKey = () => b64(globalThis.crypto.getRandomValues(new Uint8Array(32)));

  return { encrypt, decrypt, encryptK, decryptK, newKey };
})();

if (typeof module !== "undefined") module.exports = SSCrypto;
