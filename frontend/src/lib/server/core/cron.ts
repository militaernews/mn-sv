import { error } from '@sveltejs/kit';
import { timingSafeEqual } from 'node:crypto';

/** Vercel Schedules fire hourly; jobs with a slower cadence guard their UTC slot here. */
export function cronSlot(hour: number, now = new Date()): boolean {
	return now.getUTCHours() === hour;
}

/** Reject anything but the platform scheduler, which sends `Bearer $CRON_SECRET`. */
export function requireCron(request: Request): void {
	const secret = process.env.CRON_SECRET ?? '';
	const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
	const a = Buffer.from(supplied);
	const b = Buffer.from(secret);
	if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) throw error(403, 'Cron only');
}
