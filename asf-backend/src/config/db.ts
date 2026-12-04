
import mongoose from "mongoose";
import config from "./env.js";

const uri = `mongodb+srv://${encodeURIComponent(config.db_user)}:${encodeURIComponent(config.db_pass)}@cluster0.g8eto.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

let connectionPromise: Promise<typeof mongoose> | null = null;

export const dbConnect = async (): Promise<typeof mongoose> => {
  try {
    // Return existing connection if already connected
    if (mongoose.connection.readyState === 1) {
      return mongoose;
    }

    // Reuse the existing connection promise
    if (!connectionPromise) {
      connectionPromise = mongoose.connect(uri, {
        dbName: "asf26",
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
