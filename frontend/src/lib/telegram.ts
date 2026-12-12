/** Small wrapper around the Telegram WebApp SDK. Safe to call outside Telegram. */

interface TelegramWebApp {
	expand?: () => void;
	ready?: () => void;
	/** Bot API 7.7+: stops the swipe-down gesture from closing the Mini App. */
	disableVerticalSwipes?: () => void;
	openLink?: (url: string, options?: { try_instant_view?: boolean }) => void;
	openTelegramLink?: (url: string) => void;
	openInvoice?: (url: string, callback?: (status: string) => void) => void;
	initData?: string;
}

function app(): TelegramWebApp | undefined {
	if (typeof window === 'undefined') return undefined;
	return (window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
}

/** Signed init data inside the Mini App, for endpoints that accept it; empty elsewhere. */
export function telegramInitData(): string {
	return app()?.initData ?? '';
}

export function isTelegram(): boolean {
	return Boolean(app());
}

/** Fill the available height and hide the native browser chrome feel inside the WebView. */
export function startTelegram() {
	const tg = app();
	if (!tg) return;
	tg.expand?.();
	tg.ready?.();
	// Inside Telegram a pull-down closes the Mini App; the page keeps its own
	// scrolling and refresh instead. Outside Telegram nothing is touched, so
	// the browser's pull-to-refresh still works.
	tg.disableVerticalSwipes?.();
}

/** In Telegram, use the native link opener; elsewhere keep the normal new tab. */
export function openExternal(href: string) {
	if (!/^https?:\/\//i.test(href)) return;
	const tg = app();
	if (tg) {
		if (/^https?:\/\/(?:t\.me|telegram\.me)\//i.test(href)) {
			if (tg.openTelegramLink) {
				tg.openTelegramLink(href);
				return;
			}
		} else if (tg.openLink) {
			tg.openLink(href);
			return;
		}
	}
	window.open(href, '_blank', 'noopener');
}

export function getInitData(): string {
	return app()?.initData ?? '';
}

export function openInvoice(url: string, callback: (status: string) => void) {
	const tg = app();
	if (tg?.openInvoice) {
		tg.openInvoice(url, callback);
		return;
	}
	window.open(url, '_blank', 'noopener');
	callback('opened');
}
