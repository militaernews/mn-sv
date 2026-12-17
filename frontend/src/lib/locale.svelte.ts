import { getLocale, isLocale, setLocale as setParaglideLocale } from './paraglide/runtime.js';

/** Reactive mirror of Paraglide's locale, so components follow the language setting. */
export const localeState = $state({ value: getLocale() });

/**
 * Language for content that is written in German and English only (tool texts, docs,
 * legal pages). Ukrainian uses the Paraglide UI and falls back to English here.
 */
export function contentLang(value: string): 'de' | 'en' {
	return value === 'de' ? 'de' : 'en';
}

export function changeLocale(locale: string) {
	if (!isLocale(locale)) return;
	setParaglideLocale(locale);
	localeState.value = getLocale();
}
