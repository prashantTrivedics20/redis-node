/**
 * Email processor for handling email sending jobs
 */
const emailProcessor = async (job) => {
  const { data } = job.data;
  const { to, subject, body } = data;

  try {
    console.log(`Processing email job ${job.id}`);
    
    // Update progress
    await job.updateProgress(10);
    
    // Simulate email validation
    if (!to || !subject || !body) {
      throw new Error('Missing required email fields: to, subject, or body');
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to)) {
      throw new Error('Invalid email format');
    }

    await job.updateProgress(30);

    // Simulate email service connection
    console.log(`Connecting to email service...`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    await job.updateProgress(50);

    // Simulate email sending
    console.log(`Sending email to: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body: ${body.substring(0, 100)}...`);
    
    // Simulate processing time
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await job.updateProgress(80);

    // Simulate email delivery confirmation
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    await job.updateProgress(100);

    console.log(`Email sent successfully with message ID: ${messageId}`);

    return {
      success: true,
      messageId,
      to,
      subject,
      sentAt: new Date().toISOString(),
      processingTime: '3 seconds',
    };

  } catch (error) {
    console.error(`Email job ${job.id} failed:`, error.message);
    throw error;
  }
};

module.exports = emailProcessor;