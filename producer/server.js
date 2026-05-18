const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { createQueue, createQueueEvents } = require('../config/queue');
const { createRedisClient } = require('../config/redis');
require('dotenv').config();

const app = express();
const PORT = process.env.PRODUCER_PORT || 3001;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Initialize Redis client, queue, and events
let redisClient;
let jobQueue;
let queueEvents;

const initializeServices = async () => {
  try {
    // Initialize Redis client
    redisClient = createRedisClient();
    await redisClient.connect();

    // Initialize job queue and events
    jobQueue = createQueue();
    queueEvents = createQueueEvents();

    console.log('Producer services initialized successfully');
  } catch (error) {
    console.error('Failed to initialize services:', error);
    process.exit(1);
  }
};

// Job types
const JOB_TYPES = {
  EMAIL: 'send-email',
  IMAGE_PROCESSING: 'process-image',
  DATA_EXPORT: 'export-data',
  NOTIFICATION: 'send-notification',
  REPORT_GENERATION: 'generate-report',
};

// Routes

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'producer',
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

// Add a job to the queue
app.post('/jobs', async (req, res) => {
  try {
    const { type, data, options = {} } = req.body;

    if (!type || !data) {
      return res.status(400).json({
        error: 'Missing required fields: type and data',
      });
    }

    const jobId = uuidv4();
    const jobData = {
      id: jobId,
      type,
      data,
      createdAt: new Date().toISOString(),
    };

    // Add job to queue with options
    const job = await jobQueue.add(type, jobData, {
      jobId,
      delay: options.delay || 0,
      priority: options.priority || 0,
      ...options,
    });

    res.status(201).json({
      success: true,
      jobId: job.id,
      message: 'Job added to queue successfully',
      job: {
        id: job.id,
        name: job.name,
        data: jobData,
        options: job.opts,
      },
    });
  } catch (error) {
    console.error('Error adding job to queue:', error);
    res.status(500).json({
      error: 'Failed to add job to queue',
      message: error.message,
    });
  }
});

// Add bulk jobs
app.post('/jobs/bulk', async (req, res) => {
  try {
    const { jobs } = req.body;

    if (!Array.isArray(jobs) || jobs.length === 0) {
      return res.status(400).json({
        error: 'Jobs must be a non-empty array',
      });
    }

    const jobPromises = jobs.map(({ type, data, options = {} }) => {
      const jobId = uuidv4();
      const jobData = {
        id: jobId,
        type,
        data,
        createdAt: new Date().toISOString(),
      };

      return jobQueue.add(type, jobData, {
        jobId,
        delay: options.delay || 0,
        priority: options.priority || 0,
        ...options,
      });
    });

    const addedJobs = await Promise.all(jobPromises);

    res.status(201).json({
      success: true,
      message: `${addedJobs.length} jobs added to queue successfully`,
      jobs: addedJobs.map(job => ({
        id: job.id,
        name: job.name,
        options: job.opts,
      })),
    });
  } catch (error) {
    console.error('Error adding bulk jobs to queue:', error);
    res.status(500).json({
      error: 'Failed to add bulk jobs to queue',
      message: error.message,
    });
  }
});

// Get job status
app.get('/jobs/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await jobQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({
        error: 'Job not found',
      });
    }

    const state = await job.getState();
    
    res.json({
      job: {
        id: job.id,
        name: job.name,
        data: job.data,
        state,
        progress: job.progress,
        createdAt: new Date(job.timestamp).toISOString(),
        processedOn: job.processedOn ? new Date(job.processedOn).toISOString() : null,
        finishedOn: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
        failedReason: job.failedReason,
        returnvalue: job.returnvalue,
        attemptsMade: job.attemptsMade,
        attemptsMax: job.opts.attempts,
      },
    });
  } catch (error) {
    console.error('Error getting job status:', error);
    res.status(500).json({
      error: 'Failed to get job status',
      message: error.message,
    });
  }
});

// Remove a job
app.delete('/jobs/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await jobQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({
        error: 'Job not found',
      });
    }

    await job.remove();

    res.json({
      success: true,
      message: 'Job removed successfully',
    });
  } catch (error) {
    console.error('Error removing job:', error);
    res.status(500).json({
      error: 'Failed to remove job',
      message: error.message,
    });
  }
});

// Example job creation endpoints
app.post('/jobs/email', async (req, res) => {
  try {
    const { to, subject, body, priority = 0 } = req.body;

    const job = await jobQueue.add(JOB_TYPES.EMAIL, {
      id: uuidv4(),
      type: JOB_TYPES.EMAIL,
      data: { to, subject, body },
      createdAt: new Date().toISOString(),
    }, {
      priority,
    });

    res.status(201).json({
      success: true,
      jobId: job.id,
      message: 'Email job queued successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to queue email job',
      message: error.message,
    });
  }
});

app.post('/jobs/image-processing', async (req, res) => {
  try {
    const { imageUrl, operations, priority = 0 } = req.body;

    const job = await jobQueue.add(JOB_TYPES.IMAGE_PROCESSING, {
      id: uuidv4(),
      type: JOB_TYPES.IMAGE_PROCESSING,
      data: { imageUrl, operations },
      createdAt: new Date().toISOString(),
    }, {
      priority,
    });

    res.status(201).json({
      success: true,
      jobId: job.id,
      message: 'Image processing job queued successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to queue image processing job',
      message: error.message,
    });
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await queueEvents.close();
  await jobQueue.close();
  await redisClient.quit();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  await queueEvents.close();
  await jobQueue.close();
  await redisClient.quit();
  process.exit(0);
});

// Start server
const startServer = async () => {
  await initializeServices();
  
  app.listen(PORT, () => {
    console.log(`Producer service running on port ${PORT}`);
    console.log(`Available endpoints:`);
    console.log(`  GET  /health - Health check`);
    console.log(`  GET  /queue/stats - Queue statistics`);
    console.log(`  POST /jobs - Add job to queue`);
    console.log(`  POST /jobs/bulk - Add multiple jobs`);
    console.log(`  GET  /jobs/:jobId - Get job status`);
    console.log(`  DELETE /jobs/:jobId - Remove job`);
    console.log(`  POST /jobs/email - Queue email job`);
    console.log(`  POST /jobs/image-processing - Queue image processing job`);
  });
};

startServer().catch(console.error);