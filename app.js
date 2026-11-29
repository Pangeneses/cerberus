require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { initConnections } = require("./db");
const http = require("http");

const { initializeMediasoup } = require("./services/mediasoup.service");
const { initializeSFUSignaling } = require("./services/sfu-signaling.service");

const fs = require("fs");
const path = require("path");

const apiRoutes = require("./routes/api.routes");
const publicRoutes = require("./routes/public.routes");

const app = express();

app.use(express.json({ limit: "100000mb" }));
app.use(express.urlencoded({ limit: "100000mb", extended: true }));

app.use(
  "/api/v1",
  cors({
    origin: [
      "http://localhost:4200",
      "http://localhost:5173",
      "https://houseofreddragon.com",
      "https://www.houseofreddragon.com",
      "https://media.houseofreddragon.com",
    ],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    preflightContinue: false,
    optionsSuccessStatus: 204,
  }),
);

const publicDir = path.join(__dirname, "./public");
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

app.use((req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});

app.get("/", (req, res) => {
  res.send("API is running 🚀");
});

app.use("/api/v1", apiRoutes);
app.use("/api/public", publicRoutes);
app.use("/public", express.static("public"));

const server = http.createServer(app);

initializeSFUSignaling(server);

const PORT = process.env.PORT || 5003;

async function startServer() {
  try {
    await initConnections();
    console.log("Database connections initialized");

    await initializeMediasoup();
    console.log("Mediasoup initialized");

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

startServer();
