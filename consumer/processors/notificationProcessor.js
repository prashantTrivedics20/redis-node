/**
 * Notification processor for handling notification sending jobs
 */
const notificationProcessor = async (job) => {
  const { data } = job.data;
  const { type, recipients, message, channels, priority } = data;

  try {
    console.log(`Processing notification job ${job.id}`);
    
    // Update progress
    await job.updateProgress(10);
    
    // Validate input
    if (!type || !recipients || !message) {
      throw new Error('Missing required fields: type, recipients, or message');
    }

    if (!Array.isArray(recipients) || recipients.length === 0) {
      throw new Error('Recipients must be a non-empty array');
    }

    const supportedTypes = ['push', 'sms', 'email', 'in-app'];
    if (!supportedTypes.includes(type.toLowerCase())) {
      throw new Error(`Unsupported notification type: ${type}. Supported types: ${supportedTypes.join(', ')}`);
    }

    await job.updateProgress(20);

    // Simulate notification service connection
    console.log(`Connecting to ${type} notification service...`);
    await new Promise(resolve => setTimeout(resolve, 800));
    
    await job.updateProgress(30);

    // Process notifications for each recipient
    const results = [];
    const totalRecipients = recipients.length;
    
    for (let i = 0; i < totalRecipients; i++) {
      const recipient = recipients[i];
      console.log(`Sending ${type} notification to recipient ${i + 1}/${totalRecipients}: ${recipient}`);
      
      try {
        // Simulate notification sending
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // Simulate delivery confirmation
        const deliveryId = `delivery_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        
        results.push({
          recipient,
          status: 'delivered',
          deliveryId,
          sentAt: new Date().toISOString(),
        });
        
        console.log(`Notification delivered to ${recipient} with ID: ${deliveryId}`);
        
      } catch (recipientError) {
        console.error(`Failed to send notification to ${recipient}:`, recipientError.message);
        results.push({
          recipient,
          status: 'failed',
          error: recipientError.message,
          attemptedAt: new Date().toISOString(),
        });
      }
      
      // Update progress
      const progress = 30 + ((i + 1) / totalRecipients) * 60;
      await job.updateProgress(Math.round(progress));
    }

    await job.updateProgress(95);

    // Generate summary
    const delivered = results.filter(r => r.status === 'delivered').length;
    const failed = results.filter(r => r.status === 'failed').length;
    
    console.log(`Notification batch completed: ${delivered} delivered, ${failed} failed`);
    
    await job.updateProgress(100);

    return {
      success: true,
      type,
      message: message.substring(0, 100) + (message.length > 100 ? '...' : ''),
      channels: channels || [type],
      priority: priority || 'normal',
      summary: {
        total: totalRecipients,
        delivered,
        failed,
      },
      results,
      processingTime: `${Date.now() - job.timestamp}ms`,
      completedAt: new Date().toISOString(),
    };

  } catch (error) {
    console.error(`Notification job ${job.id} failed:`, error.message);
    throw error;
  }
};

module.exports = notificationProcessor;