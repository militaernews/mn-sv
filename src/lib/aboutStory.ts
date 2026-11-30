/** Editorial mission statement for /about, in both site languages. */

export interface StorySection {
	title: string;
	paragraphs: string[];
}

export const ABOUT_STORY: Record<
	'de' | 'en',
	{ headline: string; lead: string; sections: StorySection[] }
> = {
	de: {
		headline: '🕊 Täglich grüßt der Propaghandi',
		lead: 'MilitärNews sortiert das, was von der Wahrheit übrig bleibt – und macht es nutzbar.',
		sections: [
			{
				title: 'Warum wir das tun',
				paragraphs: [
					'Beide Seiten verbreiten Propaganda, beschönigen eigene Verluste („Rückzug um zu Kesseln“) und überhöhen eigene Erfolge. Die Wahrheit ist in großen Teilen längst tot, aber mit dem, was übrig ist, kann man gut dagegen ankämpfen.',
					'Es ist wichtig, sich umfassend zu informieren und Quellen gegenzuprüfen. Berichte, Videos und Augenzeugen stellen oftmals sehr subjektive Erfahrungen dar. Wenn die Quelllage unzureichend ist, kennzeichnen wir das in der Nachricht mit „anscheinend“, „soll“ oder ähnlichen Formulierungen.'
				]
			},
			{
				title: 'Wie wir arbeiten',
				paragraphs: [
					'Unsere Redaktion bündelt Fakten aus Militär, Wirtschaft und Politik, prüft Quellen gegeneinander und veröffentlicht, was nachvollziehbar ist. Wo die Lage unklar bleibt, kennzeichnen wir das ausdrücklich – lieber einmal zu vorsichtig als zu schnell.',
					'Unsere Stärke ist Fachwissen: Expertinnen und Experten für Finanzen, Rüstungsproduktion, IT und Politik helfen uns, Meldungen einzuordnen und Hintergründe zu liefern. Berechtigte konstruktive Kritik nehmen wir ernst und verbessern unsere Posts entsprechend.'
				]
			}
		]
	},
	en: {
		headline: '🕊 Daily greetings from the propaganda machine',
		lead: 'MilitärNews sorts out what remains of the truth – and makes it useful.',
		sections: [
			{
				title: 'Why we do it',
				paragraphs: [
					'Both sides spread propaganda, gloss over their own losses (“a withdrawal to encircle”) and inflate their own successes. Much of the truth is already dead, but with what is left you can still fight back.',
					'It matters to read widely and cross-check sources. Reports, videos and eyewitness accounts are often highly subjective. When the source situation is weak, we mark it in the post with “apparently”, “reportedly” or similar wording.'
				]
			},
			{
				title: 'How we work',
				paragraphs: [
					'We at MN also cannot always report the full truth when verifiable facts are scarce, but we try to limit the risk of false reports. My posts may step on some toes when I report “against” one side. In the end, most of it leaves me cold – there is nothing I can change about it anyway.',
					'Sadly, nobody sponsors our work. What drives me personally is an interest in the situation and the will to explain what really happens within this channel’s topics (military, protest, economy). Fair, constructive criticism matters to us, and we revise posts accordingly.'
				]
			}
		]
	}
};
