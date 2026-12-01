/** Storage figures for the admin health page. */
import { ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { logError } from '#lib/server/core/errorLog.js';

export function formatBytes(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
	const units = ['B', 'KB', 'MB', 'GB', 'TB'];
	const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
	const value = bytes / 1024 ** index;
	return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export interface S3Usage {
	bucket: string;
	objects: number;
	bytes: number;
	pretty: string;
}

/** Total size of the configured bucket, summed across all object versions listed. */
export async function s3Usage(): Promise<S3Usage | null> {
	const bucket = process.env.S3_BUCKET ?? '';
	if (!bucket) return null;
	try {
		const client = new S3Client({
			endpoint: process.env.S3_ENDPOINT || undefined,
			region: process.env.S3_REGION || 'us-east-1',
			credentials: {
				accessKeyId: process.env.S3_ACCESS_KEY ?? '',
				secretAccessKey: process.env.S3_SECRET_KEY ?? ''
			},
			forcePathStyle: true
		});
		let token: string | undefined;
		let objects = 0;
		let bytes = 0;
		do {
			const page = await client.send(
				new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token })
			);
			objects += page.KeyCount ?? page.Contents?.length ?? 0;
			bytes += (page.Contents ?? []).reduce((sum, item) => sum + (item.Size ?? 0), 0);
			token = page.IsTruncated ? page.NextContinuationToken : undefined;
		} while (token);
		return { bucket, objects, bytes, pretty: formatBytes(bytes) };
	} catch (err) {
		logError('S3 health check failed', err);
		return null;
	}
}
