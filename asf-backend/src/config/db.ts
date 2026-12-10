import dns from "node:dns";
import mongoose from "mongoose";
import config from "./env.js";

if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(",").map((s) => s.trim()));
}

let connectionPromise: Promise<typeof mongoose> | null = null;

export const dbConnect = async (): Promise<typeof mongoose> => {
  try {
    if (mongoose.connection.readyState === 1) {
      return mongoose;
    }

    if (!connectionPromise) {
      connectionPromise = mongoose.connect(config.MONGODB_URI, {
        dbName: config.DB_NAME ?? "asf26",
        // Serverless: keep the pool small (Atlas Free allows 500 connections in total).
        maxPoolSize: 5,
        // Fail before the request times out, so the real reason is logged.
        serverSelectionTimeoutMS: 8000,
      });
    }

    await connectionPromise;
    console.log("MongoDB connected successfully");
    return mongoose;
  } catch (err) {
    connectionPromise = null;
    console.error("MongoDB connection failed:", err);
    throw err;
  }
};
