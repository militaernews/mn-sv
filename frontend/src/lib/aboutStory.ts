/** Editorial mission statement for /about, in both site languages. */

export interface Story {
	headline: string;
	lead: string;
	who: string[];
	what: string[];
	why: string[];
}

export const ABOUT_STORY: Record<'de' | 'en', Story> = {
	de: {
		headline: 'Täglich grüßt der Propaghandi',
		lead: 'MilitärNews sortiert das, was von der Wahrheit übrig bleibt – und macht es nutzbar.',
		who: [
			'MilitärNews ist ein mehrsprachiges Nachrichtennetzwerk: eine Redaktion, die Meldungen aus Militär, Wirtschaft und Politik zusammenträgt und für viele Länder und Themen aufbereitet.',
			'Unsere Stärke ist Fachwissen: Expertinnen und Experten für Finanzen, Rüstungsproduktion, IT und Politik helfen uns, Meldungen einzuordnen und Hintergründe zu liefern. Berechtigte konstruktive Kritik nehmen wir ernst und verbessern unsere Posts entsprechend.'
		],
		what: [
			'Unsere Redaktion bündelt Fakten aus Militär, Wirtschaft und Politik, prüft Quellen gegeneinander und veröffentlicht, was nachvollziehbar ist. Wo die Lage unklar bleibt, kennzeichnen wir das ausdrücklich – lieber einmal zu vorsichtig als zu schnell.'
		],
		why: [
			'Beide Seiten verbreiten Propaganda, beschönigen eigene Verluste („Rückzug um zu Kesseln“) und überhöhen eigene Erfolge. Die Wahrheit ist in großen Teilen längst tot, aber mit dem, was übrig ist, kann man gut dagegen ankämpfen.',
			'Es ist wichtig, sich umfassend zu informieren und Quellen gegenzuprüfen. Berichte, Videos und Augenzeugen stellen oftmals sehr subjektive Erfahrungen dar. Wenn die Quelllage unzureichend ist, kennzeichnen wir das in der Nachricht mit „anscheinend“, „soll“ oder ähnlichen Formulierungen.'
		]
	},
	en: {
		headline: 'Daily greetings from the propaganda machine',
		lead: 'MilitärNews sorts out what remains of the truth – and makes it useful.',
		who: [
			'MilitärNews is a multilingual news network: one editorial team that gathers reports from the military, the economy and politics and prepares them for many countries and topics.',
			'Our strength is expertise: specialists in finance, defence production, IT and politics help us put reports in context and explain the background. We take fair, constructive criticism seriously and improve our posts accordingly.'
		],
		what: [
			'Our editors gather facts from the military, the economy and politics, check sources against each other and publish what can be traced. Where the picture stays unclear we say so explicitly – better too careful once than too fast.'
		],
		why: [
			'Both sides spread propaganda, gloss over their own losses (“a withdrawal to encircle”) and inflate their own successes. Much of the truth is already dead, but with what is left you can still fight back.',
			'It matters to read widely and cross-check sources. Reports, videos and eyewitness accounts are often highly subjective. When the source situation is weak, we mark it in the post with “apparently”, “reportedly” or similar wording.'
		]
	}
};
