const express = require('express');
const { Worker } = require('bullmq');
const { createQueue, createQueueEvents } = require('../config/queue');
const { createRedisClient } = require('../config/redis');
const jobProcessors = require('./processors');
require('dotenv').config();

const app = express();
const PORT = process.env.CONSUMER_PORT || 3002;

// Middleware
app.use(express.json());

// Initialize Redis client, queue, worker, and events
let redisClient;
let jobQueue;
let queueEvents;
let worker;

const initializeServices = async () => {
  try {
    // Initialize Redis client
    redisClient = createRedisClient();
    await redisClient.connect();

    // Initialize job queue and events
    jobQueue = createQueue();
    queueEvents = createQueueEvents();

    // Initialize worker
    worker = new Worker('background-jobs', async (job) => {
      console.log(`Processing job ${job.id} of type ${job.name}`);
      
      // Route job to appropriate processor
      switch (job.name) {
        case 'send-email':
          return await jobProcessors.emailProcessor(job);
        case 'process-image':
          return await jobProcessors.imageProcessor(job);
        case 'export-data':
          return await jobProcessors.dataExportProcessor(job);
        case 'send-notification':
          return await jobProcessors.notificationProcessor(job);
        case 'generate-report':
          return await jobProcessors.reportProcessor(job);
        default:
          throw new Error(`Unknown job type: ${job.name}`);
      }
    }, {
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
      },
      concurrency: 10, // Process up to 10 jobs concurrently
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    // Worker event listeners
    worker.on('completed', (job, returnvalue) => {
      console.log(`✅ Job ${job.id} completed successfully`);
    });

    worker.on('failed', (job, err) => {
      console.error(`❌ Job ${job?.id} failed:`, err.message);
    });

    worker.on('progress', (job, progress) => {
      console.log(`🔄 Job ${job.id} progress: ${progress}%`);
    });

    worker.on('error', (err) => {
      console.error('Worker error:', err);
    });

    console.log('Consumer services initialized successfully');
  } catch (error) {
    console.error('Failed to initialize services:', error);
    process.exit(1);
  }
};

// Routes

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'consumer',
    timestamp: new Date().toISOString(),
  });
});

// Get queue statistics
app.get('/queue/stats', async (req, res) => {
  try {
    const waiting = await jobQueue.getWaiting();
    const active = await jobQueue.getActive();
    const completed = await jobQueue.getCompleted();
    const failed = await jobQueue.getFailed();

    res.json({
      stats: {
        waiting: waiting.length,
        active: active.length,
        completed: completed.length,
        failed: failed.length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get queue stats',
      message: error.message,
    });
  }
});

// Get active jobs
app.get('/jobs/active', async (req, res) => {
  try {
    const activeJobs = await jobQueue.getActive();
    
    res.json({
      activeJobs: activeJobs.map(job => ({
        id: job.id,
        name: job.name,
        data: job.data,
        progress: job.progress,
        createdAt: new Date(job.timestamp).toISOString(),
        processedOn: job.processedOn ? new Date(job.processedOn).toISOString() : null,
      })),
      count: activeJobs.length,
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get active jobs',
      message: error.message,
    });
  }
});

// Get completed jobs
app.get('/jobs/completed', async (req, res) => {
  try {
    const completedJobs = await jobQueue.getCompleted();
    
    res.json({
      completedJobs: completedJobs.map(job => ({
        id: job.id,
        name: job.name,
        data: job.data,
        returnvalue: job.returnvalue,
        createdAt: new Date(job.timestamp).toISOString(),
        finishedOn: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
      })),
      count: completedJobs.length,
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get completed jobs',
      message: error.message,
    });
  }
});

// Get failed jobs
app.get('/jobs/failed', async (req, res) => {
  try {
    const failedJobs = await jobQueue.getFailed();
    
    res.json({
      failedJobs: failedJobs.map(job => ({
        id: job.id,
        name: job.name,
        data: job.data,
        failedReason: job.failedReason,
        createdAt: new Date(job.timestamp).toISOString(),
        failedOn: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
        attemptsMade: job.attemptsMade,
        attemptsMax: job.opts.attempts,
      })),
      count: failedJobs.length,
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get failed jobs',
      message: error.message,
    });
  }
});

// Retry failed job
app.post('/jobs/:jobId/retry', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await jobQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({
        error: 'Job not found',
      });
    }

    await job.retry();

    res.json({
      success: true,
      message: 'Job retried successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to retry job',
      message: error.message,
    });
  }
});

// Clean completed jobs
app.delete('/jobs/completed', async (req, res) => {
  try {
    await jobQueue.clean(0, 100, 'completed');
    
    res.json({
      success: true,
      message: 'Completed jobs cleaned successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to clean completed jobs',
      message: error.message,
    });
  }
});

// Clean failed jobs
app.delete('/jobs/failed', async (req, res) => {
  try {
    await jobQueue.clean(0, 100, 'failed');
    
    res.json({
      success: true,
      message: 'Failed jobs cleaned successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to clean failed jobs',
      message: error.message,
    });
  }
});

// Pause queue
app.post('/queue/pause', async (req, res) => {
  try {
    await jobQueue.pause();
    
    res.json({
      success: true,
      message: 'Queue paused successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to pause queue',
      message: error.message,
    });
  }
});

// Resume queue
app.post('/queue/resume', async (req, res) => {
  try {
    await jobQueue.resume();
    
    res.json({
      success: true,
      message: 'Queue resumed successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to resume queue',
      message: error.message,
    });
  }
});

// Get worker information
app.get('/worker/info', (req, res) => {
  res.json({
    isRunning: worker.isRunning(),
    concurrency: worker.opts.concurrency,
    name: worker.name,
    id: worker.id,
  });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await worker.close();
  await queueEvents.close();
  await jobQueue.close();
  await redisClient.quit();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  await worker.close();
  await queueEvents.close();
  await jobQueue.close();
  await redisClient.quit();
  process.exit(0);
});

// Start server
const startServer = async () => {
  await initializeServices();
  
  app.listen(PORT, () => {
    console.log(`Consumer service running on port ${PORT}`);
    console.log(`Available endpoints:`);
    console.log(`  GET  /health - Health check`);
    console.log(`  GET  /queue/stats - Queue statistics`);
    console.log(`  GET  /jobs/active - Get active jobs`);
    console.log(`  GET  /jobs/completed - Get completed jobs`);
    console.log(`  GET  /jobs/failed - Get failed jobs`);
    console.log(`  POST /jobs/:jobId/retry - Retry failed job`);
    console.log(`  DELETE /jobs/completed - Clean completed jobs`);
    console.log(`  DELETE /jobs/failed - Clean failed jobs`);
    console.log(`  POST /queue/pause - Pause queue processing`);
    console.log(`  POST /queue/resume - Resume queue processing`);
    console.log(`  GET  /worker/info - Get worker information`);
  });
};

startServer().catch(console.error);