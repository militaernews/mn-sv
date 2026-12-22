// Talking-point keys. Each concept is a multilingual stem set: it records
// that a post raises the topic, not whether it endorses it. Endorsement is
// coded qualitatively on the sampled posts.

export type Concept = {
	id: string;
	label: string;
	theme: string;
	patterns: string[];
};

export const CONCEPTS: Concept[] = [
	{
		id: 'denazification',
		label: 'Denazification / neo-Nazi framing',
		theme: 'justification',
		patterns: [
			'денацифик',
			'денацифік',
			'denazif',
			'нацист',
			'нацизм',
			'nazi',
			'фашист',
			'fascist',
			'бандеров',
			'bandera',
			'бандер'
		]
	},
	{
		id: 'nato_expansion',
		label: 'NATO expansion / security guarantees',
		theme: 'justification',
		patterns: [
			'расширени[ея].*нато',
			'розширення.*нато',
			'nato expansion',
			'nato.*expand',
			'nato.*enlarg',
			'nato.*eastward',
			'nato.*ost.*erweiter',
			'вступ.*нато',
			'приближени.*нато',
			'наближення.*нато',
			'обещани.*нато',
			'обіцян.*нато'
		]
	},
	{
		id: 'biolabs',
		label: 'Biolabs / Pentagon laboratories',
		theme: 'justification',
		patterns: [
			'биолаборатор',
			'біолаборатор',
			'biolab',
			'биологическ.*лаборатор',
			'біологічн.*лаборатор',
			'лаборатори.*пентагон',
			'pentagon.*lab'
		]
	},
	{
		id: 'special_operation',
		label: '"Special operation" euphemism',
		theme: 'justification',
		patterns: [
			'\\bсво\\b',
			'спецоперац',
			'спеціальн.*операц',
			'special military operation',
			'special operation'
		]
	},
	{
		id: 'war_word',
		label: 'War / invasion / aggression wording',
		theme: 'justification',
		patterns: [
			'\\bвойн',
			'\\bвійн',
			'\\bwar\\b',
			'\\bwars\\b',
			'вторжени',
			'вторгнен',
			'invasion',
			'агресси',
			'агресі',
			'aggression'
		]
	},
	{
		id: 'donbas_genocide',
		label: 'Donbas / "8 years" / genocide claim',
		theme: 'justification',
		patterns: [
			'геноцид',
			'genocide',
			'8 лет',
			'восемь лет',
			'вісім років',
			'eight years',
			'жители донбасса',
			'мешканці донбасу',
			'донбасс.*геноцид',
			'донбас.*геноцид'
		]
	},
	{
		id: 'maidan_2014',
		label: 'Maidan / 2014 coup framing',
		theme: 'justification',
		patterns: ['майдан', 'maidan', 'госпереворот', 'держпереворот', 'coup', 'putsch']
	},
	{
		id: 'brother_nations',
		label: 'Brother nations / one people',
		theme: 'justification',
		patterns: [
			'братск',
			'братерськ',
			'братск',
			'brother.*people',
			'один народ',
			'один.*народ',
			'one people',
			'єдиний народ'
		]
	},
	{
		id: 'russian_world',
		label: 'Russian world / imperial framing',
		theme: 'justification',
		patterns: [
			'русский мир',
			'русского мира',
			'russian world',
			'импери',
			'імпері',
			'imperial',
			'новоросси',
			'малоросс',
			'малоросі'
		]
	},
	{
		id: 'kyiv_regime',
		label: '"Kyiv regime" / junta / puppet framing',
		theme: 'justification',
		patterns: [
			'киевский режим',
			'київський режим',
			'kyiv regime',
			'kiev regime',
			'хунта',
			'junta',
			'киев.*власт',
			'київ.*власт',
			'зеленск.*марионет',
			'zelensk.*puppet',
			'нацист.*власт'
		]
	},
	{
		id: 'bucha',
		label: 'Bucha',
		theme: 'events',
		patterns: ['буча', 'бучі', 'buche', 'bucha']
	},
	{
		id: 'mariupol_azovstal',
		label: 'Mariupol / Azovstal / Azov',
		theme: 'events',
		patterns: [
			'мариупол',
			'маріупол',
			'mariupol',
			'азовстал',
			'азовсталь',
			'azovstal',
			'\\bазов\\b',
			'\\bazov\\b'
		]
	},
	{
		id: 'civilian_casualties',
		label: 'Civilian casualties',
		theme: 'conduct',
		patterns: [
			'мирн[ыоа].*жител',
			'мирн[ыоа].*насел',
			'цивільн',
			'civilian',
			'погибш.*люд',
			'загинул',
			'killed.*civ',
			'жертв',
			'жертва'
		]
	},
	{
		id: 'ru_losses',
		label: 'Russian military losses',
		theme: 'conduct',
		patterns: [
			'потери.*росси',
			'потерь.*армии.*росси',
			'втрати.*росі',
			'russian losses',
			'потери.*рф',
			'втрати.*рф',
			'мясник',
			'мясо',
			"м\'ясорубк",
			'200-х',
			'груз 200',
			'вантаж 200'
		]
	},
	{
		id: 'ua_losses',
		label: 'Ukrainian military losses',
		theme: 'conduct',
		patterns: [
			'потери.*всу',
			'потери.*вс[уe]',
			'втрати.*зсу',
			'ukrainian losses',
			'потери.*украин',
			'втрати.*україн',
			'мобилизован.*украин',
			'мобілізован.*україн'
		]
	},
	{
		id: 'mobilization',
		label: 'Mobilization / recruitment',
		theme: 'society',
		patterns: [
			'мобилизац',
			'мобілізац',
			'mobiliz',
			'военкомат',
			'тцк',
			'влк',
			'повістк',
			'повестк',
			'призыв',
			'призов',
			'recruit',
			'рекрут'
		]
	},
	{
		id: 'desertion',
		label: 'Desertion / AWOL / draft dodging',
		theme: 'society',
		patterns: [
			'дезертир',
			'desert',
			'\\bсзов\\b',
			'\\bззов\\b',
			'awol',
			'уклон',
			'ухилянт',
			'беженец',
			'біженец'
		]
	},
	{
		id: 'western_aid',
		label: 'Western weapons and aid',
		theme: 'politics',
		patterns: [
			'himars',
			'химарс',
			'хаймарс',
			'atacms',
			'атакамс',
			'patriot',
			'патриот',
			'leopard',
			'леопард',
			'abrams',
			'абрамс',
			'bradley',
			'брэдли',
			'f-16',
			'f16',
			'таурус',
			'taurus',
			'оружи[ея]',
			'зброї',
			'weapon',
			'военн.*помощ',
			'військов.*допомог',
			'military aid',
			'пакет.*помощ',
			'пакет.*допомог'
		]
	},
	{
		id: 'negotiations',
		label: 'Negotiations / ceasefire / freeze',
		theme: 'politics',
		patterns: [
			'переговор',
			'negotiat',
			'перемир',
			'ceasefire',
			'заморозк',
			'freeze',
			'минск',
			'мінськ',
			'minsk',
			'стамбул',
			'istanbul',
			'мирн.*план',
			'мирн.*договор',
			'peace plan',
			'мирний план'
		]
	},
	{
		id: 'sanctions',
		label: 'Sanctions / frozen assets',
		theme: 'politics',
		patterns: [
			'санкц',
			'sanction',
			'sanktion',
			'заморожен.*актив',
			'frozen asset',
			'активов рф',
			'активів рф'
		]
	},
	{
		id: 'energy_grid',
		label: 'Energy grid / blackouts',
		theme: 'conduct',
		patterns: [
			'энергетик',
			'енергетик',
			'подстанц',
			'підстанц',
			'энергосистем',
			'енергосистем',
			'power grid',
			'блэкаут',
			'блекаут',
			'blackout',
			'веерн.*отключен',
			'відключ.*світл'
		]
	},
	{
		id: 'drone_war',
		label: 'Drones / UAVs / Shahed',
		theme: 'conduct',
		patterns: [
			'дрон',
			'дронів',
			'\\bбпла\\b',
			'\\bуав\\b',
			'\\buav\\b',
			'fpv',
			'шахед',
			'shahed',
			'герань',
			'geran',
			'ланцет',
			'lancet'
		]
	},
	{
		id: 'nuclear',
		label: 'Nuclear threats / red lines',
		theme: 'conduct',
		patterns: [
			'ядерн',
			'nuclear',
			'красн.*лини',
			'red line',
			'червон.*ліні',
			'тактическ.*ядерн',
			'тактичн.*ядерн'
		]
	},
	{
		id: 'zelensky',
		label: 'Zelensky',
		theme: 'actors',
		patterns: ['зеленск', 'zelensk', 'зеленськ']
	},
	{
		id: 'putin',
		label: 'Putin',
		theme: 'actors',
		patterns: ['путин', 'putin', 'путін']
	},
	{
		id: 'trump_us',
		label: 'Trump / US politics',
		theme: 'actors',
		patterns: [
			'трамп',
			'trump',
			'республиканц',
			'республіканц',
			'republican',
			'демократ.*сша',
			'демократ.*сша',
			'biden',
			'байден'
		]
	},
	{
		id: 'front_cities',
		label: 'Front cities (Pokrovsk, Bakhmut, Avdiivka, Kupyansk)',
		theme: 'events',
		patterns: [
			'покровск',
			'покровськ',
			'pokrovsk',
			'бахмут',
			'bakhmut',
			'авдеев',
			'avdiiv',
			'купянск',
			"куп\'янськ",
			'kupyansk',
			'соледар',
			'soledar',
			'торское',
			'торецьк',
			'лисичанск',
			'лисичанськ',
			'северодонецк',
			'сєвєродонецьк'
		]
	},
	{
		id: 'kursk',
		label: 'Kursk incursion',
		theme: 'events',
		patterns: ['курск', 'курськ', 'kursk']
	},
	{
		id: 'kharkiv',
		label: 'Kharkiv',
		theme: 'events',
		patterns: ['харьков', 'харків', 'kharkiv']
	},
	{
		id: 'kherson_crimea',
		label: 'Kherson / Crimea',
		theme: 'events',
		patterns: [
			'херсон',
			'kherson',
			'крым',
			'крим',
			'crimea',
			'мелитопол',
			'мелітопол',
			'бердянск',
			'бердянськ'
		]
	},
	{
		id: 'corruption',
		label: 'Corruption / governance',
		theme: 'society',
		patterns: [
			'коррупц',
			'корупц',
			'corruption',
			'korruption',
			'хищен',
			'хищени',
			'откат',
			'відкат',
			'растрат',
			'розкрад',
			'єрмак',
			'ермак',
			'татаров'
		]
	},
	{
		id: 'victory_liberation',
		label: 'Victory / liberation framing',
		theme: 'justification',
		patterns: [
			'освобожд',
			'звільнен',
			'liberat',
			'\\bпобеда\\b',
			'перемог',
			'victory',
			'денацифицир',
			'демілітариз',
			'демилитариз'
		]
	},
	{
		id: 'terrorism',
		label: 'Terrorism label',
		theme: 'actors',
		patterns: ['терроризм', 'тероризм', 'terroris', 'теракт', 'терорист', 'terror attack', 'террор']
	},
	{
		id: 'pow_exchange',
		label: 'POWs / exchanges',
		theme: 'conduct',
		patterns: [
			'\\bплен\\b',
			'\\bплену\\b',
			'\\bпленных\\b',
			'\\bполон\\b',
			'\\bполонен',
			'\\bpow\\b',
			'обмен.*плен',
			'обмін.*полон',
			'gefangenenaustausch',
			'kriegsgefangene'
		]
	},
	{
		id: 'children_deportation',
		label: 'Children / deportation',
		theme: 'conduct',
		patterns: [
			'депорт',
			'deport',
			'вывоз.*дет',
			'вивіз.*діт',
			'украден.*дет',
			'викраден.*діт',
			'abducted.*child'
		]
	},
	{
		id: 'orthodox_church',
		label: 'Orthodox church / UOC-MP',
		theme: 'society',
		patterns: [
			'\\bупа\\b',
			'\\bупц\\b',
			'\\bмитрополит',
			'лавр',
			'\\bлава',
			'раскольник',
			'розкольник',
			'church',
			'церкв',
			'кирилл.*патриарх',
			'кирило.*патріарх'
		]
	},
	{
		id: 'language_culture',
		label: 'Language / culture / identity',
		theme: 'society',
		patterns: [
			'украинизац',
			'українізац',
			'русскоязычн',
			'російськомовн',
			'языков.*закон',
			'мовн.*закон',
			'бандеровц',
			'бандер'
		]
	},
	{
		id: 'proxy_war',
		label: 'Proxy-war framing',
		theme: 'justification',
		patterns: [
			'прокси',
			'proxy',
			'руками запада',
			'руками заходу',
			'запад.*воюет',
			'захід.*вою',
			'чужими руками',
			'чужими руками',
			'до последнего украинца',
			'до останнього українця'
		]
	}
];

// German surface forms, needed for the MNChat community chat. They are
// appended after the Russian/Ukrainian/English stems so both corpora share
// the same concept ids.
const GERMAN: Record<string, string[]> = {
	denazification: ['entnazifiz', 'nazi', 'faschist'],
	biolabs: ['biowaffen', 'biolabor'],
	special_operation: ['militäroperation'],
	war_word: ['\\bkrieg', 'invasion', 'angriffskrieg'],
	donbas_genocide: ['völkermord'],
	maidan_2014: ['putsch'],
	brother_nations: ['brudervolk'],
	russian_world: ['russische welt', 'imperial'],
	kyiv_regime: ['kiewer regime', 'junta'],
	bucha: ['butscha'],
	civilian_casualties: ['zivilisten', 'zivilbevölkerung', 'getötet'],
	ru_losses: ['russische verluste'],
	ua_losses: ['ukrainische verluste'],
	mobilization: ['mobilmachung', 'mobilisierung'],
	desertion: ['deserteur', 'fahnenflucht', 'wehrdienstverweiger'],
	western_aid: ['waffenlieferung', 'waffen', 'waffenhilfe', 'militärhilfe'],
	negotiations: ['verhandlung', 'waffenstillstand', 'frieden'],
	sanctions: ['sanktion'],
	energy_grid: ['stromnetz', 'blackout', 'energieinfrastruktur', 'energieversorgung'],
	drone_war: ['drohne'],
	nuclear: ['atomwaffe', 'nuklear', 'atomkraft'],
	zelensky: ['selenskyj'],
	putin: ['putin'],
	trump_us: ['trump'],
	front_cities: ['bachmut', 'awdijiwka', 'pokrowsk'],
	kharkiv: ['charkiw'],
	kherson_crimea: ['cherson', 'krim'],
	corruption: ['korruption'],
	victory_liberation: ['befreiung', '\\bsieg'],
	terrorism: ['terror', 'terroranschlag'],
	pow_exchange: ['kriegsgefangene', 'gefangenenaustausch'],
	children_deportation: ['verschleppung', 'deportation'],
	orthodox_church: ['kirche', 'orthodox'],
	language_culture: ['sprache', 'russischsprachig'],
	proxy_war: ['stellvertreterkrieg', 'proxy']
};
for (const c of CONCEPTS) c.patterns.push(...(GERMAN[c.id] ?? []));

const compiled = CONCEPTS.map((c) => ({
	id: c.id,
	res: c.patterns.map((p) => new RegExp(p, 'iu'))
}));

export function matchConcepts(lowerText: string): string[] {
	const hits: string[] = [];
	for (const c of compiled) {
		for (const re of c.res) {
			if (re.test(lowerText)) {
				hits.push(c.id);
				break;
			}
		}
	}
	return hits;
}
