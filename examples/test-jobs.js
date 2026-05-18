/**
 * Test script to create various types of jobs
 * Run with: node examples/test-jobs.js
 */

const axios = require('axios');

const PRODUCER_URL = 'http://localhost:3001';

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function createTestJobs() {
  console.log('Creating test jobs...\n');

  try {
    // 1. Email Job
    console.log('1. Creating email job...');
    const emailJob = await axios.post(`${PRODUCER_URL}/jobs/email`, {
      to: 'test@example.com',
      subject: 'Test Email from Queue',
      body: 'This is a test email sent through the Redis queue system.',
      priority: 5
    });
    console.log(`✓ Email job created: ${emailJob.data.jobId}\n`);

    // 2. Image Processing Job
    console.log('2. Creating image processing job...');
    const imageJob = await axios.post(`${PRODUCER_URL}/jobs/image-processing`, {
      imageUrl: 'https://example.com/sample-image.jpg',
      operations: [
        { type: 'resize', width: 800, height: 600 },
        { type: 'compress', quality: 80 },
        { type: 'filter', filter: 'blur' }
      ],
      priority: 3
    });
    console.log(`✓ Image processing job created: ${imageJob.data.jobId}\n`);

    // 3. Notification Job
    console.log('3. Creating notification job...');
    const notificationJob = await axios.post(`${PRODUCER_URL}/jobs`, {
      type: 'send-notification',
      data: {
        type: 'push',
        recipients: ['user1@example.com', 'user2@example.com', 'user3@example.com'],
        message: 'Hello! This is a test notification from the queue system.',
        channels: ['push', 'email'],
        priority: 'high'
      },
      options: {
        priority: 8
      }
    });
    console.log(`✓ Notification job created: ${notificationJob.data.jobId}\n`);

    // 4. Data Export Job
    console.log('4. Creating data export job...');
    const exportJob = await axios.post(`${PRODUCER_URL}/jobs`, {
      type: 'export-data',
      data: {
        exportType: 'users',
        format: 'csv',
        filters: {
          active: true,
          createdAfter: '2024-01-01',
          department: 'engineering'
        },
        destination: 'https://storage.example.com/exports/'
      },
      options: {
        priority: 2
      }
    });
    console.log(`✓ Data export job created: ${exportJob.data.jobId}\n`);

    // 5. Report Generation Job
    console.log('5. Creating report generation job...');
    const reportJob = await axios.post(`${PRODUCER_URL}/jobs`, {
      type: 'generate-report',
      data: {
        reportType: 'sales',
        parameters: {
          startDate: '2024-01-01',
          endDate: '2024-12-31',
          region: 'North America',
          includeCharts: true
        },
        format: 'pdf',
        schedule: 'monthly'
      },
      options: {
        priority: 1
      }
    });
    console.log(`✓ Report generation job created: ${reportJob.data.jobId}\n`);

    // 6. Bulk Jobs
    console.log('6. Creating bulk jobs...');
    const bulkJobs = await axios.post(`${PRODUCER_URL}/jobs/bulk`, {
      jobs: [
        {
          type: 'send-email',
          data: {
            to: 'bulk1@example.com',
            subject: 'Bulk Email 1',
            body: 'This is bulk email #1'
          }
        },
        {
          type: 'send-email',
          data: {
            to: 'bulk2@example.com',
            subject: 'Bulk Email 2',
            body: 'This is bulk email #2'
          }
        },
        {
          type: 'send-notification',
          data: {
            type: 'sms',
            recipients: ['+1234567890'],
            message: 'Bulk SMS notification'
          }
        }
      ]
    });
    console.log(`✓ Bulk jobs created: ${bulkJobs.data.jobs.length} jobs\n`);

    // 7. Delayed Job
    console.log('7. Creating delayed job...');
    const delayedJob = await axios.post(`${PRODUCER_URL}/jobs`, {
      type: 'send-notification',
      data: {
        type: 'email',
        recipients: ['delayed@example.com'],
        message: 'This notification was delayed by 10 seconds'
      },
      options: {
        delay: 10000 // 10 seconds delay
      }
    });
    console.log(`✓ Delayed job created: ${delayedJob.data.jobId} (will execute in 10 seconds)\n`);

    // Wait a moment then check queue stats
    console.log('Waiting 2 seconds before checking queue stats...');
    await delay(2000);

    const stats = await axios.get(`${PRODUCER_URL}/queue/stats`);
    console.log('Queue Statistics:');
    console.log(`  Waiting: ${stats.data.stats.waiting}`);
    console.log(`  Active: ${stats.data.stats.active}`);
    console.log(`  Completed: ${stats.data.stats.completed}`);
    console.log(`  Failed: ${stats.data.stats.failed}\n`);

    console.log('✅ All test jobs created successfully!');
    console.log('Check the consumer service logs to see job processing.');
    console.log('Visit http://localhost:8081 for Redis Commander interface.');

  } catch (error) {
    console.error('❌ Error creating test jobs:', error.response?.data || error.message);
  }
}

// Run the test
createTestJobs();