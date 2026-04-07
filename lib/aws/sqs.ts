// lib/aws/sqs.ts
// AWS SQS client — send scan jobs to the processing queue

import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import type { ScanJobPayload } from './types';

function getSQSClient() {
  return new SQSClient({
    region: process.env.AWS_REGION ?? 'us-east-1',
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    },
  });
}

/**
 * Queue a scan job on AWS SQS.
 * Returns the SQS Message ID for tracking.
 */
export async function queueScanJob(payload: ScanJobPayload): Promise<string> {
  const queueUrl = process.env.AWS_SQS_QUEUE_URL;
  if (!queueUrl) {
    throw new Error('AWS_SQS_QUEUE_URL is not configured');
  }

  const client = getSQSClient();

  const command = new SendMessageCommand({
    QueueUrl: queueUrl,
    MessageBody: JSON.stringify(payload),
    // FIFO queue: group by org so one org doesn't block another
    MessageGroupId: payload.orgId,
    // Dedup ID prevents duplicate messages within 5-minute window
    MessageDeduplicationId: `${payload.scanId}-${Date.now()}`,
  });

  const result = await client.send(command);
  return result.MessageId ?? '';
}
