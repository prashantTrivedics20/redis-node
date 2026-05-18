const { Queue, QueueEvents } = require('bullmq');
const { redisConfig } = require('./redis');
require('dotenv').config();

const QUEUE_NAME = process.env.QUEUE_NAME || 'background-jobs';

// Create queue instance
const createQueue = (queueName = QUEUE_NAME) => {
  const queue = new Queue(queueName, {
    connection: {
      host: redisConfig.host,
      port: redisConfig.port,
      password: redisConfig.password,
    },
    defaultJobOptions: {
      removeOnComplete: 10, // Keep only 10 completed jobs
      removeOnFail: 5,      // Keep only 5 failed jobs
      attempts: 3,          // Retry failed jobs 3 times
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    },
  });

  return queue;
};

// Create queue events listener
const createQueueEvents = (queueName = QUEUE_NAME) => {
  const queueEvents = new QueueEvents(queueName, {
    connection: {
      host: redisConfig.host,
      port: redisConfig.port,
      password: redisConfig.password,
    },
  });

  // Queue event listeners
  queueEvents.on('waiting', ({ jobId }) => {
    console.log(`Job ${jobId} is waiting`);
  });

  queueEvents.on('active', ({ jobId, prev }) => {
    console.log(`Job ${jobId} started processing`);
  });

  queueEvents.on('completed', ({ jobId, returnvalue }) => {
    console.log(`Job ${jobId} completed with result:`, returnvalue);
  });

  queueEvents.on('failed', ({ jobId, failedReason }) => {
    console.error(`Job ${jobId} failed:`, failedReason);
  });

  queueEvents.on('progress', ({ jobId, data }) => {
    console.log(`Job ${jobId} progress: ${data}%`);
  });

  queueEvents.on('error', (error) => {
    console.error('Queue events error:', error);
  });

  return queueEvents;
};

module.exports = {
  createQueue,
  createQueueEvents,
  QUEUE_NAME,
};