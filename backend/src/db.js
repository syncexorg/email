import mongoose from 'mongoose';
import { config } from './config/env.js';

export async function connectDb() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  await mongoose.connect(config.mongodbUri);
  return mongoose.connection;
}
