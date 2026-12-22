/** The AI providers a person can bring their own key for.
 *
 * Shared by the profile card (which stores a key) and the geolocation tool
 * (which spends it). Nothing here is secret: the key itself only ever lives in
 * the server-side key store.
 */
export type AiProvider = 'openrouter' | 'anthropic' | 'google' | 'openai';

export interface AiProviderMeta {
	id: AiProvider;
	label: string;
	/** Where a key is created or managed. */
	keyUrl: string;
	/** Placeholder showing the usual key shape - never a real key. */
	keyPlaceholder: string;
	/** A vision-capable starting model; every provider lets it be changed. */
	defaultModel: string;
}

/** A stored AI provider key as the browser may see it: the key itself never. */
export interface AiKeySummary {
	provider: AiProvider;
	hint: string;
	model: string;
	createdAt: number;
	updatedAt: number;
	lastUsedAt: number | null;
}

export const AI_PROVIDERS: readonly AiProviderMeta[] = [
	{
		id: 'openrouter',
		label: 'OpenRouter',
		keyUrl: 'https://openrouter.ai/keys',
		keyPlaceholder: 'sk-or-v1-…',
		defaultModel: 'google/gemini-2.5-flash'
	},
	{
		id: 'anthropic',
		label: 'Anthropic',
		keyUrl: 'https://console.anthropic.com/settings/keys',
		keyPlaceholder: 'sk-ant-…',
		defaultModel: 'claude-sonnet-4-5'
	},
	{
		id: 'google',
		label: 'Google AI Studio',
		keyUrl: 'https://aistudio.google.com/apikey',
		keyPlaceholder: 'AIza…',
		defaultModel: 'gemini-2.5-flash'
	},
	{
		id: 'openai',
		label: 'OpenAI',
		keyUrl: 'https://platform.openai.com/api-keys',
		keyPlaceholder: 'sk-…',
		defaultModel: 'gpt-4o'
	}
];

export function providerMeta(id: string): AiProviderMeta | undefined {
	return AI_PROVIDERS.find((provider) => provider.id === id);
}

/** Whose key this is, by the way it begins. The more specific beginnings come first. */
export function providerOfKey(key: string): AiProvider | undefined {
	const typed = key.trim();
	if (typed.startsWith('sk-or-')) return 'openrouter';
	if (typed.startsWith('sk-ant-')) return 'anthropic';
	if (typed.startsWith('AIza')) return 'google';
	return typed.startsWith('sk-') ? 'openai' : undefined;
}

export function isAiProvider(id: unknown): id is AiProvider {
	return typeof id === 'string' && AI_PROVIDERS.some((provider) => provider.id === id);
}
