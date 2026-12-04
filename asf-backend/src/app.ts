import express, { type Application } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import userRouter from "./modules/users/users.route";

const app: Application = express();

// Middlewares
app.use(cors({
  origin: true,
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/", (req, res) => {
  res.send("Hello, World!");
});

app.use("/api/users",userRouter);


export default app;