/** Vercel Schedules fire hourly; jobs with a slower cadence guard their UTC slot here. */
export function cronSlot(hour: number, now = new Date()): boolean {
	return now.getUTCHours() === hour;
}
