/** Short texts that belong to the data itself, such as place names, in the site's languages. */
export type Words = Record<'en' | 'de' | 'uk', string>;

export const word = (words: Words, lang: string) => words[lang as keyof Words] ?? words.en;
