// scan-lambda/handler.ts
// AWS Lambda entry point — triggered by SQS events

import type { SQSEvent, SQSRecord, Context } from 'aws-lambda';
import { processScanJob } from './engines/orchestrator';
import type { ScanJobPayload } from './types';

export const handler = async (event: SQSEvent, context: Context): Promise<void> => {
  console.log(`Lambda invoked: ${event.Records.length} records, requestId=${context.awsRequestId}`);

  for (const record of event.Records) {
    try {
      const job: ScanJobPayload = JSON.parse(record.body);
      console.log(`Processing scan: ${job.scanId} (project=${job.projectId})`);
      await processScanJob(job);
      console.log(`✓ Scan ${job.scanId} complete`);
    } catch (err: any) {
      // Log but don't re-throw — let SQS DLQ handle after max retries
      console.error(`✗ Scan processing failed for record ${record.messageId}:`, err.message);
      // Rethrow so SQS knows to retry/DLQ
      throw err;
    }
  }
};
