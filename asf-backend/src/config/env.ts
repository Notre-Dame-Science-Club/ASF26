import dotenv from 'dotenv';

dotenv.config();


const db_user = process.env.DB_USER;
const db_pass = process.env.DB_PASS;

if (!db_user || !db_pass) {
  throw new Error("MongoDB credentials are missing in .env");
}

const config = {
    port: process.env.PORT || 5000,
    db_user: db_user,
    db_pass: db_pass,
};


export default config;