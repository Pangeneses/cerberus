const socketIO = require("socket.io");
const { getRouter } = require("./mediasoup.service");

const streams = new Map();
let io;

const dns = require("dns").promises;

const MEDIA_HOST = "media.crystalphotography.ca";
const LAN_IP = "192.168.1.65";

async function getListenIps() {
  const listenIps = [{ ip: "0.0.0.0", announcedIp: LAN_IP }];
  try {
    const [publicIp] = await dns.resolve4(MEDIA_HOST);
    if (publicIp) listenIps.push({ ip: "0.0.0.0", announcedIp: publicIp });
  } catch (err) {
    console.error(`Could not resolve ${MEDIA_HOST}:`, err.message);
  }
  return listenIps;
}

function initializeSFUSignaling(server) {
  io = socketIO(server, {
    path: "/socket.io/",
    transports: ["websocket"],
    allowEIO3: true,
    pingTimeout: 30000,
    pingInterval: 25000,
    cors: {
      origin: (origin, callback) => {
        const allowed = [
          "https://crystalphotography.ca",
          "https://www.crystalphotography.ca",
        ];
        if (!origin || allowed.includes(origin)) {
          callback(null, true);
        } else {
          callback("Origin not allowed", false);
        }
      },
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    socket.on("disconnect", (reason) => {
      cleanupClient(socket.id);
    });

    socket.on("getRouterRtpCapabilities", (data, callback) => {
      try {
        const router = getRouter();
        callback?.(router.rtpCapabilities);
      } catch (err) {
        console.error("getRouterRtpCapabilities error:", err);
        callback?.({ error: err.message });
      }
    });

    socket.on("createProducerTransport", async ({ streamId } = {}, callback) => {
      try {
        const router = getRouter();
        const transport = await router.createWebRtcTransport({
          listenIps: await getListenIps(),
          enableUdp: true,
          enableTcp: true,
          preferUdp: true,
        });

        ensureStream(streamId).transports.set(socket.id, transport);

        callback?.({
          id: transport.id,
          iceParameters: transport.iceParameters,
          iceCandidates: transport.iceCandidates,
          dtlsParameters: transport.dtlsParameters,
        });
      } catch (err) {
        console.error("createProducerTransport error:", err);
        callback?.({ error: err.message });
      }
    });

    socket.on("connectProducerTransport", async (data, callback) => {
      const { streamId, dtlsParameters } = data;
      try {
        const stream = ensureStream(streamId);
        const transport = stream?.transports.get(socket.id);
        await transport.connect({ dtlsParameters });
        callback({ success: true });
      } catch (err) {
        console.error("connectProducerTransport error:", err);
        callback({ error: err.message });
      }
    });

    socket.on("produce", async ({ streamId, kind, rtpParameters }, callback) => {
      try {
        const stream = ensureStream(streamId);
        const transport = stream.transports.get(socket.id);
        const producer = await transport.produce({ kind, rtpParameters });

        stream.producers.set(kind, producer);
        socket.broadcast.emit("streamAvailable", { streamId });

        callback?.({ id: producer.id });
      } catch (err) {
        console.error("produce error:", err);
        callback?.({ error: err.message });
      }
    });

    socket.on("createConsumerTransport", async ({ streamId } = {}, callback) => {
      try {
        if (!streams.has(streamId)) {
          callback?.({ error: "Stream not found" });
          return;
        }

        const router = getRouter();
        const transport = await router.createWebRtcTransport({
          listenIps: await getListenIps(),
          enableUdp: true,
          enableTcp: true,
          preferUdp: true,
        });

        ensureStream(streamId).transports.set(socket.id, transport);

        callback?.({
          id: transport.id,
          iceParameters: transport.iceParameters,
          iceCandidates: transport.iceCandidates,
          dtlsParameters: transport.dtlsParameters,
        });
      } catch (err) {
        console.error("createConsumerTransport error:", err);
        callback?.({ error: err.message });
      }
    });

    socket.on("connectConsumerTransport", async ({ streamId, dtlsParameters } = {}, callback) => {
      try {
        const stream = ensureStream(streamId);
        const transport = stream?.transports.get(socket.id);
        await transport.connect({ dtlsParameters });
        callback?.({ success: true });
      } catch (err) {
        console.error("connectConsumerTransport error:", err);
        callback?.({ error: err.message });
      }
    });

    socket.on("consume", async ({ streamId, kind, rtpCapabilities }, callback) => {
      try {
        const stream = ensureStream(streamId);
        if (!stream) { callback?.({ error: "Stream not available" }); return; }

        const producer = stream.producers.get(kind);
        if (!producer) { callback?.({ error: `No ${kind} producer` }); return; }

        const transport = stream.transports.get(socket.id);
        const consumer = await transport.consume({
          producerId: producer.id,
          rtpCapabilities,
          paused: false,
        });

        if (consumer.kind === "video") consumer.requestKeyFrame();
        await consumer.resume();

        stream.consumers.set(`${socket.id}-${kind}`, consumer);

        callback?.({
          id: consumer.id,
          producerId: producer.id,
          kind: consumer.kind,
          rtpParameters: consumer.rtpParameters,
        });
      } catch (err) {
        console.error("consume error:", err);
        callback?.({ error: err.message });
      }
    });

    socket.on("stopBroadcast", ({ streamId }) => {
      const stream = streams.get(streamId);
      if (!stream) return;
      stream.transports.forEach((t) => t.close());
      streams.delete(streamId);
      io.emit("streamEnded", { streamId });
    });
  });

  return io;
}

function ensureStream(streamId) {
  if (!streams.has(streamId)) {
    streams.set(streamId, {
      producers: new Map(),
      transports: new Map(),
      consumers: new Map(),
    });
  }
  return streams.get(streamId);
}

function cleanupClient(socketId) {
  for (const [streamId, stream] of streams.entries()) {
    const transport = stream.transports.get(socketId);
    if (transport) {
      transport.close();
      stream.transports.delete(socketId);
    }

    [...stream.consumers.keys()]
      .filter((key) => key.startsWith(socketId))
      .forEach((key) => {
        stream.consumers.get(key)?.close();
        stream.consumers.delete(key);
      });

    if (stream.transports.size === 0) {
      streams.delete(streamId);
      io.emit("streamEnded", { streamId });
    }
  }
}

module.exports = { initializeSFUSignaling };