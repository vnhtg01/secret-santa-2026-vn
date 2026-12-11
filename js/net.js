// =============================================================
//  KÊNH NHẮN TIN MA SÓI qua ntfy.sh (miễn phí, không cần tài khoản)
//  Mọi tin nhắn đều MÃ HOÁ bằng khoá chỉ máy liên quan biết,
//  ntfy.sh chỉ thấy chuỗi vô nghĩa. Tin được lưu ~12 giờ.
// =============================================================
const Net = (() => {
  const base = () => (typeof WW !== "undefined" && WW.ntfy) || "https://ntfy.sh";

  async function pub(topic, obj, key) {
    const box = await SSCrypto.encryptK(obj, key);
    for (let i = 0; i < 8; i++) {
      try {
        const r = await fetch(`${base()}/${topic}`, { method: "POST", body: JSON.stringify(box) });
        if (r.ok) return true;
      } catch {}
      await new Promise((r) => setTimeout(r, Math.min(15000, 2000 * (i + 1)))); // mất mạng / bị giới hạn: chờ rồi thử lại
    }
    return false;
  }

  // Nghe một kênh: cb(obj, time, id) cho mọi tin (kể cả tin cũ), theo đúng thứ tự.
  // onStatus(true/false) báo đang kết nối hay mất mạng.
  function sub(topic, key, cb, onStatus = () => {}) {
    let last = "all", es = null, closed = false, chain = Promise.resolve();
    const open = () => {
      if (closed) return;
      es = new EventSource(`${base()}/${topic}/sse?since=${last}`);
      es.addEventListener("open", () => onStatus(true));
      es.onmessage = (e) => {
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.event !== "message") return;
        last = m.id;
        chain = chain.then(async () => {
          try {
            const d = await SSCrypto.decryptK(JSON.parse(m.message), key);
            if (d) cb(d, m.time, m.id);
          } catch {}
        });
      };
      es.onerror = () => { onStatus(false); es.close(); setTimeout(open, 3000); };
    };
    open();
    return () => { closed = true; es && es.close(); };
  }

  // Lấy tất cả tin hiện có một lần (không nghe tiếp)
  async function fetchAll(topic, key) {
    try {
      const r = await fetch(`${base()}/${topic}/json?poll=1&since=all`);
      const lines = (await r.text()).split("\n").filter(Boolean);
      const out = [];
      for (const l of lines) {
        const m = JSON.parse(l);
        if (m.event !== "message") continue;
        const d = await SSCrypto.decryptK(JSON.parse(m.message), key);
        if (d) out.push({ ...d, _time: m.time });
      }
      return out;
    } catch { return null; }
  }

  const nonce = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  return { pub, sub, fetchAll, nonce };
})();
