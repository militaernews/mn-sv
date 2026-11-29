declare module 'html2canvas-pro';

declare module '*.md?raw' {
	const content: string;
	export default content;
}

// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Error {
			requestId?: string;
			isAdmin?: boolean;
			session?: { provider: string; name: string } | null;
			plan?: string;
			stack?: string;
			cause?: string;
		}
		interface Locals {
			requestId?: string;
		}
	}
}

export {};
