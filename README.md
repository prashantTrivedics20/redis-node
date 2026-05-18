# Redis Message Queue System with BullMQ

A complete Redis-based message queue system with producer and consumer services built with Node.js and BullMQ. This system supports background job processing with multiple job types and provides a REST API for job management.

## Features

- **Producer Service**: REST API for creating and managing jobs
- **Consumer Service**: Background job processor with multiple job types
- **Redis Queue**: Reliable message queuing with BullMQ (modern Bull successor)
- **Docker Support**: Easy setup with Docker and Docker Compose
- **Job Types**: Email, Image Processing, Data Export, Notifications, Reports
- **Monitoring**: Queue statistics and job status tracking
- **Error Handling**: Retry mechanisms and failure tracking
- **Modern Architecture**: Uses BullMQ for better performance and TypeScript support

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Producer      │    │     Redis       │    │   Consumer      │
│   Service       │───▶│     Queue       │───▶│   Service       │
│   (Port 3001)   │    │   (Port 6379)   │    │   (Port 3002)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## Quick Start

### Option 1: Docker (Recommended)

1. **Start Redis only:**
   ```bash
   npm run docker:redis
   ```
   Then run services locally:
   ```bash
   npm install
   npm run dev:producer    # Terminal 1
   npm run dev:consumer    # Terminal 2
   ```

2. **Start everything with Docker:**
   ```bash
   npm run docker:full
   ```

### Option 2: Local Setup

1. **Install Redis locally** or use Docker:
   ```bash
   # Using Docker for Redis only
   docker run -d -p 6379:6379 --name redis redis:7-alpine
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start services:**
   ```bash
   npm run dev:producer    # Terminal 1
   npm run dev:consumer    # Terminal 2
   ```

## Services

### Producer Service (Port 3001)

REST API for job management:

- `GET /health` - Health check
- `GET /queue/stats` - Queue statistics
- `POST /jobs` - Add job to queue
- `POST /jobs/bulk` - Add multiple jobs
- `GET /jobs/:jobId` - Get job status
- `DELETE /jobs/:jobId` - Remove job
- `POST /jobs/email` - Queue email job
- `POST /jobs/image-processing` - Queue image processing job

### Consumer Service (Port 3002)

Background job processor with management endpoints:

- `GET /health` - Health check
- `GET /queue/stats` - Queue statistics
- `GET /jobs/active` - Get active jobs
- `GET /jobs/completed` - Get completed jobs
- `GET /jobs/failed` - Get failed jobs
- `POST /jobs/:jobId/retry` - Retry failed job
- `DELETE /jobs/completed` - Clean completed jobs
- `DELETE /jobs/failed` - Clean failed jobs
- `POST /queue/pause` - Pause queue processing
- `POST /queue/resume` - Resume queue processing

### Redis Commander (Port 8081)

Web-based Redis management interface available at http://localhost:8081

## Job Types

### 1. Email Jobs
```bash
curl -X POST http://localhost:3001/jobs/email \
  -H "Content-Type: application/json" \
  -d '{
    "to": "user@example.com",
    "subject": "Test Email",
    "body": "This is a test email from the queue system"
  }'
```

### 2. Image Processing Jobs
```bash
curl -X POST http://localhost:3001/jobs/image-processing \
  -H "Content-Type: application/json" \
  -d '{
    "imageUrl": "https://example.com/image.jpg",
    "operations": [
      {"type": "resize", "width": 800, "height": 600},
      {"type": "compress", "quality": 80}
    ]
  }'
```

### 3. Generic Jobs
```bash
curl -X POST http://localhost:3001/jobs \
  -H "Content-Type: application/json" \
  -d '{
    "type": "send-notification",
    "data": {
      "type": "push",
      "recipients": ["user1", "user2"],
      "message": "Hello from the queue!"
    }
  }'
```

### 4. Data Export Jobs
```bash
curl -X POST http://localhost:3001/jobs \
  -H "Content-Type: application/json" \
  -d '{
    "type": "export-data",
    "data": {
      "exportType": "users",
      "format": "csv",
      "filters": {"active": true}
    }
  }'
```

### 5. Report Generation Jobs
```bash
curl -X POST http://localhost:3001/jobs \
  -H "Content-Type: application/json" \
  -d '{
    "type": "generate-report",
    "data": {
      "reportType": "sales",
      "parameters": {"startDate": "2024-01-01", "endDate": "2024-12-31"},
      "format": "pdf"
    }
  }'
```

## Configuration

### Environment Variables

Create a `.env` file or set environment variables:

```env
# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Producer Service
PRODUCER_PORT=3001

# Consumer Service
CONSUMER_PORT=3002

# Queue Configuration
QUEUE_NAME=background-jobs
```

### Queue Options

Jobs support various options:

```javascript
{
  "type": "job-type",
  "data": { /* job data */ },
  "options": {
    "delay": 5000,        // Delay in milliseconds
    "priority": 10,       // Higher number = higher priority
    "attempts": 3,        // Number of retry attempts
    "removeOnComplete": 5 // Keep only 5 completed jobs
  }
}
```

## Monitoring

### Queue Statistics
```bash
curl http://localhost:3001/queue/stats
```

### Job Status
```bash
curl http://localhost:3001/jobs/{jobId}
```

### Active Jobs
```bash
curl http://localhost:3002/jobs/active
```

## Docker Commands

```bash
# Start Redis only
npm run docker:redis

# Start all services
npm run docker:full

# Stop all containers
npm run docker:stop

# View logs
npm run docker:logs

# View specific service logs
docker-compose logs -f producer
docker-compose logs -f consumer
docker-compose logs -f redis
```

## Development

### Adding New Job Types

1. **Create a processor** in `consumer/processors/`:
   ```javascript
   const myProcessor = async (job) => {
     const { data } = job.data;
     // Process the job
     job.progress(50);
     // Return result
     return { success: true, result: 'processed' };
   };
   ```

2. **Register the processor** in `consumer/server.js`:
   ```javascript
   jobQueue.process('my-job-type', 5, myProcessor);
   ```

3. **Add API endpoint** in `producer/server.js` (optional):
   ```javascript
   app.post('/jobs/my-job', async (req, res) => {
     // Add job to queue
   });
   ```

### Testing

Test the system by creating jobs and monitoring their progress:

```bash
# Create a test job
curl -X POST http://localhost:3001/jobs \
  -H "Content-Type: application/json" \
  -d '{"type": "send-email", "data": {"to": "test@example.com", "subject": "Test", "body": "Hello"}}'

# Check queue stats
curl http://localhost:3001/queue/stats

# Check job status
curl http://localhost:3001/jobs/{jobId}
```

## Troubleshooting

### Common Issues

1. **Redis Connection Failed**
   - Ensure Redis is running: `docker ps` or check local Redis service
   - Verify Redis host/port in `.env` file

2. **Jobs Not Processing**
   - Check consumer service logs
   - Verify queue connection in consumer service
   - Check if queue is paused: `POST /queue/resume`

3. **Port Already in Use**
   - Change ports in `.env` file
   - Kill existing processes: `lsof -ti:3001 | xargs kill -9`

### Logs

```bash
# Docker logs
docker-compose logs -f

# Local development
# Check console output in terminal windows
```

## Production Considerations

1. **Redis Persistence**: Enable AOF and RDB snapshots
2. **Scaling**: Run multiple consumer instances
3. **Monitoring**: Add proper logging and metrics
4. **Security**: Use Redis AUTH and secure network
5. **Error Handling**: Implement dead letter queues
6. **Resource Limits**: Set memory limits for Redis and Node.js processes

## License

MIT License