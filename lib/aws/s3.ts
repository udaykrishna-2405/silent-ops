// lib/aws/s3.ts
// AWS S3 client — store scan artifacts and downloads

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'stream';

function getS3Client() {
  return new S3Client({
    region: process.env.AWS_REGION ?? 'us-east-1',
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    },
  });
}

const BUCKET = () => process.env.AWS_S3_BUCKET ?? 'silentops-scan-artifacts';

/**
 * Upload a buffer to S3 at the given key.
 */
export async function uploadToS3(
  key: string,
  body: Buffer | string,
  contentType = 'application/octet-stream'
): Promise<void> {
  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: BUCKET(),
      Key: key,
      Body: body,
      ContentType: contentType,
    })
  );
}

/**
 * Download an object from S3 and return as Buffer.
 */
export async function downloadFromS3(key: string): Promise<Buffer> {
  const client = getS3Client();
  const response = await client.send(
    new GetObjectCommand({ Bucket: BUCKET(), Key: key })
  );

  const stream = response.Body as Readable;
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

/**
 * Delete a single object from S3.
 */
export async function deleteFromS3(key: string): Promise<void> {
  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({ Bucket: BUCKET(), Key: key })
  );
}

/**
 * Delete all objects under a prefix (e.g. clean up an entire scan).
 */
export async function deleteS3Prefix(prefix: string): Promise<void> {
  const client = getS3Client();

  let continuationToken: string | undefined;
  do {
    const list = await client.send(
      new ListObjectsV2Command({
        Bucket: BUCKET(),
        Prefix: prefix,
        ContinuationToken: continuationToken,
      })
    );

    if (list.Contents && list.Contents.length > 0) {
      await client.send(
        new DeleteObjectsCommand({
          Bucket: BUCKET(),
          Delete: {
            Objects: list.Contents.map((o) => ({ Key: o.Key! })),
          },
        })
      );
    }

    continuationToken = list.NextContinuationToken;
  } while (continuationToken);
}

/**
 * Generate a pre-signed download URL (default 1 hour).
 */
export async function getPresignedUrl(
  key: string,
  expiresIn = 3600
): Promise<string> {
  const client = getS3Client();
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: BUCKET(), Key: key }),
    { expiresIn }
  );
}

/** S3 key helpers */
export const s3Keys = {
  scanSource: (scanId: string, filePath: string) =>
    `scans/${scanId}/source/${filePath}`,
  scanReport: (scanId: string, format: string) =>
    `scans/${scanId}/reports/report.${format}`,
  scanScreenshot: (scanId: string, page: string, viewport: number) =>
    `scans/${scanId}/screenshots/${page}/${viewport}.png`,
  scanDiff: (scanId: string, page: string, viewport: number) =>
    `scans/${scanId}/diffs/${page}/${viewport}.png`,
  scanZipUpload: (orgId: string, projectId: string, filename: string) =>
    `uploads/${orgId}/${projectId}/${filename}`,
};
