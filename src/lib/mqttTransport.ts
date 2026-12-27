'use client';

// Minimal zero-dependency MQTT 3.1.1 over WebSocket client for instant cross-device room sync.
// Falls back silently if WebSocket brokers are unreachable; REST /api/rooms + BroadcastChannel still run alongside.

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

function encodeUtf8(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function encodeString(str: string): Uint8Array<ArrayBuffer> {
  const bytes = encodeUtf8(str);
  const out = new Uint8Array(new ArrayBuffer(2 + bytes.length));
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function encodeRemainingLength(len: number): number[] {
  const out: number[] = [];
  let x = len;
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encodedByte |= 128;
    out.push(encodedByte);
  } while (x > 0);
  return out;
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function buildConnectPacket(clientId: string): Uint8Array<ArrayBuffer> {
  const varHeader = new Uint8Array([
    0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, // "MQTT"
    0x04, // Level 4 (3.1.1)
    0x02, // Clean session
    0x00, 0x1e, // KeepAlive 30s
  ]);
  const payload = encodeString(clientId);
  const body = concatBytes(varHeader, payload);
  return concatBytes(new Uint8Array([0x10, ...encodeRemainingLength(body.length)]), body);
}

function buildSubscribePacket(packetId: number, topicFilter: string): Uint8Array<ArrayBuffer> {
  const varHeader = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const payload = concatBytes(encodeString(topicFilter), new Uint8Array([0x00]));
  const body = concatBytes(varHeader, payload);
  return concatBytes(new Uint8Array([0x82, ...encodeRemainingLength(body.length)]), body);
}

function buildPublishPacket(topic: string, payloadStr: string): Uint8Array<ArrayBuffer> {
  const tBytes = encodeString(topic);
  const pBytes = encodeUtf8(payloadStr);
  const body = concatBytes(tBytes, pBytes);
  return concatBytes(new Uint8Array([0x30, ...encodeRemainingLength(body.length)]), body);
}

export interface RoomTransportConnection {
  publish: (subTopic: string, data: unknown) => void;
  close: () => void;
}

export function connectRoomMqtt(
  roomCode: string,
  onMessage: (subTopic: string, data: unknown) => void,
  onStatus?: (connected: boolean) => void
): RoomTransportConnection {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return { publish: () => {}, close: () => {} };
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let connected = false;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let brokerIdx = 0;
  let rxBuf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(0));
  const pendingQueue: { subTopic: string; data: unknown }[] = [];
  const topicPrefix = `pritam-os/v1/rooms/${roomCode}`;

  const cleanupWs = () => {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    connected = false;
    onStatus?.(false);
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      try {
        ws.close();
      } catch {
        /* ignore */
      }
      ws = null;
    }
  };

  const processBuffer = () => {
    while (rxBuf.length >= 2) {
      const headerByte = rxBuf[0];
      const packetType = headerByte >> 4;
      let multiplier = 1;
      let value = 0;
      let idx = 1;
      let hasMore = false;
      do {
        if (idx >= rxBuf.length) return; // wait for more bytes
        const digit = rxBuf[idx++];
        value += (digit & 127) * multiplier;
        multiplier *= 128;
        hasMore = (digit & 128) !== 0;
      } while (hasMore);

      const totalLen = idx + value;
      if (rxBuf.length < totalLen) return; // incomplete frame

      const packet = rxBuf.slice(idx, totalLen);
      rxBuf = rxBuf.slice(totalLen);

      if (packetType === 2) {
        // CONNACK
        if (packet.length >= 2 && packet[1] === 0) {
          connected = true;
          onStatus?.(true);
          ws?.send(buildSubscribePacket(1, `${topicPrefix}/#`));
          while (pendingQueue.length > 0 && ws?.readyState === WebSocket.OPEN) {
            const next = pendingQueue.shift()!;
            ws.send(buildPublishPacket(`${topicPrefix}/${next.subTopic}`, JSON.stringify(next.data)));
          }
        }
      } else if (packetType === 3) {
        // PUBLISH
        const qos = (headerByte >> 1) & 0x03;
        if (packet.length < 2) continue;
        const topicLen = (packet[0] << 8) | packet[1];
        let pos = 2 + topicLen;
        const topic = new TextDecoder().decode(packet.slice(2, pos));
        if (qos > 0) pos += 2; // skip packetId if QoS 1/2
        const payloadBytes = packet.slice(pos);
        try {
          const text = new TextDecoder().decode(payloadBytes);
          const parsed = JSON.parse(text);
          const subTopic = topic.startsWith(`${topicPrefix}/`) ? topic.slice(topicPrefix.length + 1) : topic;
          onMessage(subTopic, parsed);
        } catch {
          /* ignore malformed */
        }
      }
    }
  };

  const dial = () => {
    if (closed) return;
    cleanupWs();
    rxBuf = new Uint8Array(new ArrayBuffer(0));
    const url = BROKERS[brokerIdx % BROKERS.length];
    try {
      const socket = new WebSocket(url, 'mqtt');
      socket.binaryType = 'arraybuffer';
      ws = socket;

      socket.onopen = () => {
        if (closed) {
          socket.close();
          return;
        }
        const cid = `pos-${Math.random().toString(36).slice(2, 10)}`;
        socket.send(buildConnectPacket(cid));
        pingTimer = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(new Uint8Array([0xc0, 0x00])); // PINGREQ
          }
        }, 20000);
      };

      socket.onmessage = (ev) => {
        if (ev.data instanceof ArrayBuffer) {
          rxBuf = concatBytes(rxBuf, new Uint8Array(ev.data));
          processBuffer();
        }
      };

      socket.onerror = () => {
        /* trigger reconnect in onclose */
      };

      socket.onclose = () => {
        cleanupWs();
        if (!closed) {
          brokerIdx += 1;
          setTimeout(dial, 1500);
        }
      };
    } catch {
      brokerIdx += 1;
      if (!closed) setTimeout(dial, 2000);
    }
  };

  dial();

  return {
    publish: (subTopic: string, data: unknown) => {
      if (closed) return;
      if (connected && ws?.readyState === WebSocket.OPEN) {
        try {
          ws.send(buildPublishPacket(`${topicPrefix}/${subTopic}`, JSON.stringify(data)));
          return;
        } catch {
          /* queue fallback */
        }
      }
      if (pendingQueue.length < 20) {
        pendingQueue.push({ subTopic, data });
      }
    },
    close: () => {
      closed = true;
      cleanupWs();
    },
  };
}
