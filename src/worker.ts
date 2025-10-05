// worker.js
import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bot from './bot';

dotenv.config();

(async () => {
  try {
    // 1️⃣ Connect to MongoDB first
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI!, {
      serverSelectionTimeoutMS: 10000, // fail fast if can't connect
    });
    console.log('✅ MongoDB connected');
  } catch (err) {
    console.error('❌ Failed to connect to MongoDB:', err);
    process.exit(1); // exit worker if DB connection fails
  }

  // 2️⃣ Setup Redis connection
  const connection = new IORedis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: null,
    tls: {}, // required for rediss:// URLs
  });

  // 3️⃣ Start BullMQ worker after DB is ready
  const worker = new Worker(
    'registration',
    async job => {
      const { update } = job.data;
      await bot.handleUpdate(update);
    },
    { connection }
  );

  worker.on('completed', job => console.log(`✅ Job ${job.id} completed!`));
  worker.on('failed', (job, err) =>
    console.error(`❌ Job ${job?.id} failed:`, err)
  );

  console.log('🚀 Worker started and waiting for jobs...');
})();
