// Sunucu adresi: native kabukta build ile gömülen window.CUBEWAR_SERVER,
// yoksa Ayarlar'da girilen cw.server, yoksa aynı köken (tarayıcı) kullanılır.
function serverUrl() {
  const read = (v) => (typeof v === 'string' ? v.trim() : '');
  let base = '';
  try {
    base = read(window.CUBEWAR_SERVER) || read(localStorage.getItem('cw.server'));
  } catch {
    base = '';
  }
  if (base) {
    if (base.startsWith('https://')) base = 'wss://' + base.slice(8);
    else if (base.startsWith('http://')) base = 'ws://' + base.slice(7);
    base = base.replace(/\/+$/, '');
    return /\/ws$/.test(base) ? base : base + '/ws';
  }
  return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
}

export class Net {
  constructor() {
    this.ws = null;
    this.handlers = new Map();
    this.queue = [];
    this.isOpen = false;
    this.url = serverUrl();
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, []);
    this.handlers.get(type).push(fn);
    return this;
  }

  emitLocal(type, payload) {
    for (const fn of this.handlers.get(type) || []) fn(payload);
  }

  // Render ücretsiz planda servis uykuya geçebiliyor; ilk bağlantı 30–60 sn
  // sürebilir. Bu yüzden zaman aşımı dışarıdan verilebilir.
  connect(timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
      // Önceki yarım kalmış soket varsa kapat: geç açılıp kuyruğu karıştırmasın.
      if (this.ws) {
        try {
          this.ws.onopen = null;
          this.ws.onclose = null;
          this.ws.onerror = null;
          this.ws.onmessage = null;
          this.ws.close();
        } catch {
          /* yoksay */
        }
      }
      try {
        this.ws = new WebSocket(this.url);
      } catch (err) {
        reject(err);
        return;
      }
      const timeout = setTimeout(() => {
        try {
          this.ws?.close();
        } catch {
          /* yoksay */
        }
        reject(new Error('timeout'));
      }, timeoutMs);

      this.ws.onopen = () => {
        clearTimeout(timeout);
        this.isOpen = true;
        for (const msg of this.queue.splice(0)) this.send(msg.t, msg.payload);
        resolve();
      };

      this.ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (!msg || !msg.t) return;
        for (const fn of this.handlers.get(msg.t) || []) fn(msg);
      };

      this.ws.onclose = () => {
        this.isOpen = false;
        this.emitLocal('closed', {});
      };

      this.ws.onerror = () => {
        if (!this.isOpen) {
          clearTimeout(timeout);
          reject(new Error('socket error'));
        }
      };
    });
  }

  send(t, payload = {}) {
    const msg = { ...payload, t };
    if (!this.isOpen) {
      this.queue.push({ t, payload });
      if (this.queue.length > 20) this.queue.shift();
      return;
    }
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      /* yoksay */
    }
  }

  // Sunucunun bekledigi sema: {pos:[x,y,z], yaw, speed} (+ dash/jetpack bayraklari)
  sendMotion(motion) {
    if (!motion) return;
    this.send('motion', {
      pos: motion.pos,
      yaw: motion.yaw,
      speed: motion.speed,
      dash: !!motion.dash,
      jetpack: !!motion.jetpack
    });
  }

  selectMode(mode) {
    this.send('selectMode', { mode });
  }

  // --- sesli sohbet sinyallesi (SDP / ICE) ---
  sendVoiceSDP(to, sdp) {
    this.send('voice-sdp', { to, sdp });
  }

  sendVoiceIce(to, candidate) {
    this.send('voice-ice', { to, candidate });
  }
}
