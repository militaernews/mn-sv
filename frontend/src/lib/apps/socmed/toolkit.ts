/** Public OSINT search tools, grouped by platform and rendered as native controls. */
import type { ToolkitPage } from './types.js';

export const TOOLKIT: ToolkitPage[] = [
	{
		id: 'Twitter',
		platform: 'social',
		title: 'Twitter',
		intro:
			'In order to use some of the tools, you must know the Twitter Account Name of the subject(s) you wish to research. A Twitter Account Name is normally displayed on a users profile after the \'@\' symbol. If it is not shown right click the page and select View Page Source from the list of options. While on the Source Page, press CTRL+F and search for the phrase "@", the subjects Twitter Account Name will be displayed after this symbol.',
		sections: [
			{
				title: 'Tools',
				tools: [
					{
						fields: [
							{
								name: 'man',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://twitter.com/search?q="{man}"%20',
						label: 'Posts based on keywords'
					},
					{
						fields: [
							{
								name: 'lat',
								placeholder: 'Lat'
							},
							{
								name: 'long',
								placeholder: 'Long'
							},
							{
								name: 'distance',
								placeholder: 'KM (Minimum 1)'
							}
						],
						url: 'https://twitter.com/search?q=geocode%3A{lat}%2C{long}%2C{distance}km&src=typd',
						label: 'Posts based on location'
					},
					{
						fields: [
							{
								name: 'tw5',
								placeholder: 'Name'
							}
						],
						url: 'https://twitter.com/search?mode=users&q={tw5}',
						label: 'Profile by real name'
					},
					{
						fields: [
							{
								name: 'tw20',
								placeholder: 'First Name'
							},
							{
								name: 'tw21',
								placeholder: 'Last Name'
							}
						],
						url: 'https://socialbearing.com/search/people/{tw20}%20{tw21}',
						label: 'Alternative by name'
					},
					{
						fields: [
							{
								name: 'tw2',
								placeholder: 'Account Name'
							}
						],
						url: 'https://twitter.com/{tw2}',
						label: 'Profile by account name'
					},
					{
						fields: [
							{
								name: 'tid1',
								placeholder: 'Account Name'
							}
						],
						url: 'http://gettwitterid.com/?user_name={tid1}&submit=GET+USER+ID',
						label: 'Twitter ID by account name'
					},
					{
						fields: [
							{
								name: 'ta8',
								placeholder: 'Account Name'
							}
						],
						url: 'http://bioischanged.com/{ta8}',
						label: 'Account bio changes'
					},
					{
						fields: [
							{
								name: 'tw022',
								placeholder: 'Account Name'
							}
						],
						url: 'https://www.google.co.uk/search?q=site:twitter.com+-inurl:status+%22{tw022}%22&gws_rd=cr&ei=d24fWIacDcGFgAbC_KGQBA',
						label: 'Account information via Google'
					},
					{
						fields: [
							{
								name: 'tw3',
								placeholder: 'Account Name'
							}
						],
						url: 'https://twitter.com/search?q=from%3A{tw3}&src=typd',
						label: 'Tweets by user'
					},
					{
						fields: [
							{
								name: 'ta5',
								placeholder: 'Name'
							},
							{
								name: 'ta6',
								placeholder: 'Start YYYY-MM-DD'
							},
							{
								name: 'ta7',
								placeholder: 'End YYYY-MM-DD'
							}
						],
						url: 'https://twitter.com/search?q=from%3A{ta5}%20since%3A{ta6}%20until%3A{ta7}&src=typd',
						label: 'Posts between specific dates'
					},
					{
						fields: [
							{
								name: 'tw4',
								placeholder: 'Account Name'
							}
						],
						url: 'https://twitter.com/search?q=to%3A{tw4}&src=typd',
						label: 'Tweets to user'
					},
					{
						fields: [
							{
								name: 'ta3',
								placeholder: 'Account Name'
							}
						],
						url: 'https://twitter.com/{ta3}/media/',
						label: 'Media posted'
					},
					{
						fields: [
							{
								name: 'ta4',
								placeholder: 'Account Name'
							}
						],
						url: 'http://twicsy.com/u/{ta4}',
						label: 'Photo(s) posted by user'
					},
					{
						fields: [
							{
								name: 'tps1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'http://twicsy.com/?search={tps1}',
						label: 'General picture search'
					},
					{
						fields: [
							{
								name: 'ta1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://socialbearing.com/search/general/{ta1}',
						label: 'Keyword analytics'
					},
					{
						fields: [
							{
								name: 'ta2',
								placeholder: 'Account Name'
							}
						],
						url: 'https://socialbearing.com/search/user/{ta2}',
						label: 'Account analytics'
					},
					{
						fields: [
							{
								name: 'one',
								placeholder: '1st Account'
							},
							{
								name: 'two',
								placeholder: '2nd Account'
							}
						],
						url: 'http://followerwonk.com/compare/{one}/{two}',
						label: 'Mutual follows - 2 accounts'
					},
					{
						fields: [
							{
								name: 'A',
								placeholder: '1st Account'
							},
							{
								name: 'B',
								placeholder: '2nd Account'
							},
							{
								name: 'C',
								placeholder: '3rd Account'
							}
						],
						url: 'http://followerwonk.com/compare/{A}/{B}/{C}',
						label: 'Mutual follows - 3 accounts'
					}
				]
			}
		]
	},
	{
		id: 'TwitterMonitor',
		platform: 'social',
		title: 'Twitter Monitoring',
		intro:
			'To use this tool please either type in a Twitter account name or search phrase into the relevant box below, excluding any @ or # symbols. After a short delay, the Search Output box, below, will display any results generated.',
		sections: [
			{
				title: 'Tools',
				tools: [
					{
						fields: [
							{
								name: 'cm1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://socialbearing.com/search/general/{cm1}theFrame',
						label: 'Keyword(s) or # search'
					},
					{
						fields: [
							{
								name: 'cm2',
								placeholder: 'Twitter Account Name'
							}
						],
						url: 'https://socialbearing.com/search/user/{cm2}theFrame',
						label: 'Account search'
					}
				]
			}
		]
	},
	{
		id: 'Facebook',
		platform: 'social',
		title: 'Facebook',
		intro: 'You must be logged into a Facebook account to use these tools.',
		sections: [
			{
				title: 'Tools',
				tools: [
					{
						fields: [
							{
								name: 'topic',
								placeholder: 'Keyword/Phrase'
							}
						],
						url: 'https://www.facebook.com/search/str/{topic}/stories-keyword',
						label: 'Posts based on topic'
					},
					{
						fields: [
							{
								name: 'topic1',
								placeholder: 'Keyword/Phrase'
							}
						],
						url: 'https://www.facebook.com/search/posts/?q={topic1}',
						label: 'Posts based on keywords'
					},
					{
						fields: [
							{
								name: 'name1',
								placeholder: 'Name'
							}
						],
						url: 'https://www.facebook.com/search/str/{name1}/users-named/intersect',
						label: 'Profile by name'
					},
					{
						fields: [
							{
								name: 'email',
								placeholder: 'Email Address'
							}
						],
						url: 'https://www.facebook.com/search.php?q={email}',
						label: 'Profile by email'
					},
					{
						fields: [
							{
								name: 'ID2',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/{ID2}',
						label: 'Profile by Account ID'
					},
					{
						fields: [
							{
								name: 'name2',
								placeholder: 'Name'
							},
							{
								name: 'number2',
								placeholder: 'Current Town/City'
							}
						],
						url: 'https://www.facebook.com/search/str/{name2}/users-named/intersect/str/{number2}/pages-named/residents/present/intersect',
						label: 'Profile by name & current location'
					},
					{
						fields: [
							{
								name: 'name3',
								placeholder: 'Name'
							},
							{
								name: 'number2',
								placeholder: 'Previous Town/City'
							}
						],
						url: 'https://www.facebook.com/search/str/{name3}/users-named/intersect/str/{number2}/pages-named/residents/past/intersect',
						label: 'Profile by name & past location'
					},
					{
						fields: [
							{
								name: 'tc1',
								placeholder: 'Lives in Town/City'
							},
							{
								name: 'tc2',
								placeholder: 'Visited Town/City'
							}
						],
						url: 'https://www.facebook.com/search/str/{tc1}/pages-named/residents/present/intersect/str/{tc2}/pages-named/visitors/intersect',
						label: 'Users who went somewhere'
					},
					{
						fields: [
							{
								name: 'number12',
								placeholder: 'Workplace'
							}
						],
						url: 'https://www.facebook.com/search/str/{number12}/pages-named/employees/present/intersect',
						label: 'Profile by current workplace'
					},
					{
						fields: [
							{
								name: 'number',
								placeholder: 'Past Workplace'
							}
						],
						url: 'https://www.facebook.com/search/str/{number}/pages-named/employees/past/intersect',
						label: 'Profile by past workplace'
					},
					{
						fields: [
							{
								name: 'fb23',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb23}/stories-by',
						label: 'Posts by user'
					},
					{
						fields: [
							{
								name: 'fb022',
								placeholder: 'Account ID'
							},
							{
								name: 'fb023',
								placeholder: 'Keyword/Phrase'
							}
						],
						url: 'https://www.facebook.com/search/str/{fb023}/stories-keyword/{fb022}/stories-by/intersect',
						label: 'Posts by user featuring keywords'
					},
					{
						fields: [
							{
								name: 'fb034',
								placeholder: 'Account ID'
							},
							{
								name: 'fb035',
								placeholder: 'Year'
							}
						],
						url: 'https://www.facebook.com/search/{fb034}/stories-by/{fb035}/date/stories/intersect',
						label: 'User posts during specific year'
					},
					{
						fields: [
							{
								name: 'FB26',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{FB26}/photos-by',
						label: 'Photo(s) posted by user'
					},
					{
						fields: [
							{
								name: 'FB25',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{FB25}/photos-of',
						label: 'Photo(s) of user'
					},
					{
						fields: [
							{
								name: 'FN1',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{FN1}/photos-interested',
						label: 'Photo(s) user interested in'
					},
					{
						fields: [
							{
								name: 'FN2',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{FN2}/photos-interacted',
						label: 'Photo(s) user interacted with'
					},
					{
						fields: [
							{
								name: 'FB35',
								placeholder: 'Keyword/Phrase'
							}
						],
						url: 'https://www.facebook.com/search/str/{FB35}/photos-keyword',
						label: 'Photo(s) featuring keywords'
					},
					{
						fields: [
							{
								name: 'fb2',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb2}/places-visited',
						label: 'Places visited by user'
					},
					{
						fields: [
							{
								name: 'fb4',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb4}/places-checked-in',
						label: 'Places checked-in by user'
					},
					{
						fields: [
							{
								name: 'FB27',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{FB27}/groups',
						label: 'Groups user is member of'
					},
					{
						fields: [
							{
								name: 'FB28',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{FB28}/videos',
						label: 'Video(s) posted by user'
					},
					{
						fields: [
							{
								name: 'FB29',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{FB29}/videos-of',
						label: 'Video(s) of user'
					},
					{
						fields: [
							{
								name: 'FB36',
								placeholder: 'Keyword/Phrase'
							}
						],
						url: 'https://www.facebook.com/search/str/{FB36}/videos-keyword',
						label: 'Videos featuring keywords'
					},
					{
						fields: [
							{
								name: 'FB30',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{FB30}/apps-used',
						label: 'Apps used by user'
					},
					{
						fields: [
							{
								name: 'fb24',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb24}/friends',
						label: 'Friends of user'
					},
					{
						fields: [
							{
								name: 'fb024',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb024}/friends/photos-liked',
						label: 'Photo(s) liked by friends'
					},
					{
						fields: [
							{
								name: 'fb025',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb025}/friends/photos-commented/',
						label: 'Friends photo comments'
					},
					{
						fields: [
							{
								name: 'fb026',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb026}/friends/photos-of/',
						label: 'Photo(s) of friends'
					},
					{
						fields: [
							{
								name: 'fb027',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb027}/friends/videos-liked/',
						label: 'Videos liked by friends'
					},
					{
						fields: [
							{
								name: 'fb028',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb028}/friends/videos-commented/',
						label: 'Friends video comments'
					},
					{
						fields: [
							{
								name: 'fb030',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb030}/friends/stories-by/',
						label: 'Posts by friends'
					},
					{
						fields: [
							{
								name: 'fb032',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb032}/friends/stories-tagged/',
						label: 'Posts by friends featuring others'
					},
					{
						fields: [
							{
								name: 'fb029',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb029}/friends/stories-commented/',
						label: 'Friends post comments'
					},
					{
						fields: [
							{
								name: 'fb031',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb031}/friends/apps/',
						label: 'Apps used by friends'
					},
					{
						fields: [
							{
								name: 'fb033',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fb033}/friends/places-checked-in/',
						label: 'Places friends checked-in'
					},
					{
						fields: [
							{
								name: 'number1',
								placeholder: '1st Account ID'
							},
							{
								name: 'number2',
								placeholder: '2nd Account ID'
							}
						],
						url: 'https://www.facebook.com/{number1}?and={number2}',
						label: 'When did they become friends'
					},
					{
						fields: [
							{
								name: 'number1',
								placeholder: '1st Account ID'
							},
							{
								name: 'number2',
								placeholder: '2nd Account ID'
							}
						],
						url: 'https://www.facebook.com/search/str/{number1}/friends/{number2}/friends/intersect/',
						label: 'Mutual Friends'
					},
					{
						fields: [
							{
								name: 'number1',
								placeholder: '1st Account ID'
							},
							{
								name: 'number2',
								placeholder: '2nd Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{number1}/places-visited/{number2}/places-visited/intersect',
						label: 'Comparison of places visited'
					},
					{
						fields: [
							{
								name: 'number1',
								placeholder: '1st Account ID'
							},
							{
								name: 'number2',
								placeholder: '2nd Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{number1}/photos-of/{number2}/photos-of/intersect',
						label: 'Photos featuring both users'
					},
					{
						fields: [
							{
								name: 'number1',
								placeholder: '1st Account ID'
							},
							{
								name: 'number2',
								placeholder: '2nd Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{number1}/events/{number2}/events/intersect',
						label: 'Common event(s)'
					},
					{
						fields: [
							{
								name: 'number1',
								placeholder: '1st Account ID'
							},
							{
								name: 'number2',
								placeholder: '2nd Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{number1}/groups/{number2}/groups/intersect',
						label: 'Common groups'
					},
					{
						fields: [
							{
								name: 'FB31',
								placeholder: 'Post ID Number'
							}
						],
						url: 'https://www.facebook.com/ufi/reaction/profile/browser/?ft_ent_identifier={FB31}&av=',
						label: 'Post likes'
					},
					{
						fields: [
							{
								name: 'FB33',
								placeholder: 'ID of Page'
							}
						],
						url: 'https://www.facebook.com/search/str/{FB33}/likers/intersect',
						label: 'Group likes'
					},
					{
						fields: [
							{
								name: 'FB34',
								placeholder: 'ID of page'
							}
						],
						url: 'https://www.facebook.com/browse/group_members/?gid={FB34}&edge=groups%3Amembers',
						label: 'Group Members'
					},
					{
						fields: [
							{
								name: 'fball',
								placeholder: 'Account ID'
							}
						],
						url: 'https://www.facebook.com/search/{fball}/places-visitedfb100window',
						label: 'Express Data Search'
					}
				]
			}
		]
	},
	{
		id: 'Instagram',
		platform: 'social',
		title: 'Instagram et al',
		intro:
			'In order to use some of the tools, you must know the Instagram Account Name of the subject(s) you wish to research.',
		sections: [
			{
				title: 'Instagram',
				tools: [
					{
						fields: [
							{
								name: 'I1',
								placeholder: 'Account Name'
							}
						],
						url: 'https://www.instagram.com/{I1}/',
						label: 'Profile by account name'
					},
					{
						fields: [
							{
								name: 'I2',
								placeholder: 'Keyword/Phrase'
							}
						],
						url: 'https://www.instagram.com/explore/tags/{I2}/',
						label: 'Keyword/hashtag search'
					},
					{
						fields: [
							{
								name: 'IG2',
								placeholder: 'Keyword/Phrase'
							}
						],
						url: 'http://www.mixagram.com/#{IG2}',
						label: 'Alternative keyword/hashtag search'
					},
					{
						fields: [
							{
								name: 'I3',
								placeholder: 'Account Name'
							}
						],
						url: 'https://www.google.co.uk/search?q=site:instagram.com/{I3}+inurl:max_id%3D&filter=0&gws_rd=cr&ei=LsxyV72SEcmSgAb79oLgBQ',
						label: 'Historical data search via Google'
					},
					{
						fields: [
							{
								name: 'FN3',
								placeholder: 'Account Name'
							}
						],
						url: 'https://www.google.co.uk/search?q=site:instagram.com+%22%40{FN3}%22+-site:instagram.com/{FN3}&gws_rd=cr&dcr=0&ei=0H5SWtSnFaTHgAbx54zYCw',
						label: 'Account mentions search via Google'
					},
					{
						fields: [
							{
								name: 'I4',
								placeholder: 'Name or Phrase'
							}
						],
						url: 'https://www.google.co.uk/search?q=site:twitter.com+%22{I4}%22+%22instagram.com/p%22&gws_rd=cr&ei=Fn6UV8vwPNKugAadyJ6gBA',
						label: 'Linked to Twitter?'
					},
					{
						fields: [
							{
								name: 'I5',
								placeholder: 'Account Name'
							}
						],
						url: 'https://websta.me/n/{I5}',
						label: 'Basic account analytics'
					},
					{
						fields: [
							{
								name: 'I6',
								placeholder: 'Account Name'
							}
						],
						url: 'https://socialblade.com/instagram/user/{I6}/monthly',
						label: 'Detailed account analytics'
					},
					{
						fields: [
							{
								name: 'I7',
								placeholder: '1st Account'
							},
							{
								name: 'I8',
								placeholder: '2nd Account'
							}
						],
						url: 'https://socialblade.com/instagram/compare/{I7}/{I8}',
						label: 'Compare 2 users'
					},
					{
						fields: [
							{
								name: 'I9',
								placeholder: '1st Account'
							},
							{
								name: 'I10',
								placeholder: '2nd Account'
							},
							{
								name: 'I11',
								placeholder: '3rd Account'
							}
						],
						url: 'https://socialblade.com/instagram/compare/{I9}/{I10}/{I11}',
						label: 'Compare 3 users'
					}
				]
			},
			{
				title: 'Reddit',
				tools: [
					{
						fields: [
							{
								name: 'RS1',
								placeholder: 'Account Name'
							}
						],
						url: 'https://www.reddit.com/user/{RS1}',
						label: 'Posts by user'
					},
					{
						fields: [
							{
								name: 'R1',
								placeholder: 'Account Name'
							}
						],
						url: 'https://api.pushshift.io/reddit/search/comment/?author={R1}&sort=asc&size=100',
						label: 'Posts by user via Pushshift'
					},
					{
						fields: [
							{
								name: 'R2',
								placeholder: 'Account Name'
							}
						],
						url: 'https://atomiks.github.io/reddit-user-analyser/#{R2}',
						label: 'User analytics via Atomiks'
					},
					{
						fields: [
							{
								name: 'R3',
								placeholder: 'Account Name'
							}
						],
						url: 'https://snoopsnoo.com/u/{R3}',
						label: 'User analytics via SnoopSnoo'
					},
					{
						fields: [
							{
								name: 'R4',
								placeholder: 'Keyword/Phrase'
							}
						],
						url: 'https://api.pushshift.io/reddit/search/comment/?q={R4}',
						label: 'Comments search via Pushshift'
					}
				]
			},
			{
				title: 'Snapchat',
				tools: [
					{
						fields: [
							{
								name: 'SC2',
								placeholder: 'Latitude'
							},
							{
								name: 'SC3',
								placeholder: 'Longitude'
							}
						],
						url: 'https://map.snapchat.com/@{SC2},{SC3},16.00zz',
						label: 'Video search by location'
					},
					{
						fields: [
							{
								name: 'user10',
								placeholder: 'Username'
							}
						],
						url: 'https://cse.google.com/cse?cx=010881655957307385441:hglwyhffcfu&q=a&oq=a&gs_l=partner.3...1729.1729.0.1807.1.1.0.0.0.0.0.0..0.0.gsnos%2Cn%3D13...0.0jj1..1ac.1.25.partner..1.0.0.#gsc.tab=0&gsc.q={user10}&gsc.sort=',
						label: 'Username search via Google'
					},
					{
						fields: [
							{
								name: 'user12',
								placeholder: 'Username'
							}
						],
						url: 'https://www.snapdex.com/imedbassmaster{user12}',
						label: 'Snapdex username search'
					}
				]
			}
		]
	},
	{
		id: 'GoogleBing',
		platform: 'search',
		title: 'Google & Bing',
		intro:
			'Google has a large library of search operators that can help with internet-based research, below is just a selection of them.',
		sections: [
			{
				title: 'Google',
				tools: [
					{
						fields: [
							{
								name: 'BES1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.google.co.uk/#q={BES1}',
						label: 'General search'
					},
					{
						fields: [
							{
								name: 'SE1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.google.co.uk/#q=%22{SE1}%22',
						label: 'Exact phrase search'
					},
					{
						fields: [
							{
								name: 'SE2',
								placeholder: '1st Phrase'
							},
							{
								name: 'SE3',
								placeholder: '2nd Phrase'
							}
						],
						url: 'https://www.google.com/?gfe_rd=cr&ei=BXoBV-HAHoOFaObuipAG#q={SE2}+OR+{SE3}',
						label: 'This or that'
					},
					{
						fields: [
							{
								name: 'SE4',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.google.com/?gfe_rd=cr&ei=Ee8BV5v1MNiFaPPmjJAF#q=allintext:+{SE4}',
						label: 'Words in text'
					},
					{
						fields: [
							{
								name: 'SE10',
								placeholder: 'Website'
							},
							{
								name: 'SE11',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.google.com/#q=site:{SE10}+"{SE11}"',
						label: 'Search within a website'
					},
					{
						fields: [
							{
								name: 'SE15',
								placeholder: 'Website'
							}
						],
						url: 'https://www.google.com/#q=link:{SE15}',
						label: 'Links to a site'
					},
					{
						fields: [
							{
								name: 'SE17',
								placeholder: 'Website'
							}
						],
						url: 'https://www.google.com/#q=related:{SE17}',
						label: 'Related sites'
					},
					{
						fields: [
							{
								name: 'BES2',
								placeholder: 'Website'
							}
						],
						url: 'https://www.google.co.uk/search?q=cache%3A{BES2}',
						label: 'Cached website view'
					},
					{
						fields: [
							{
								name: 'GT1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.google.co.uk/trends/explore?q={GT1}',
						label: 'General search of Google Trends'
					},
					{
						fields: [
							{
								name: 'GT2',
								placeholder: 'Phrase'
							},
							{
								name: 'GT3',
								placeholder: 'Start YYYY-MM-DD'
							},
							{
								name: 'GT4',
								placeholder: 'End YYYY-MM-DD'
							}
						],
						url: 'https://www.google.co.uk/trends/explore?date={GT3}%20{GT4}&q={GT2}',
						label: 'Specific search of Google Trends'
					},
					{
						fields: [
							{
								name: 'GT5',
								placeholder: '1st Term'
							},
							{
								name: 'GT6',
								placeholder: '2nd Term'
							}
						],
						url: 'https://www.google.co.uk/trends/explore?q={GT5},{GT6}',
						label: 'Compare 2 search terms'
					},
					{
						fields: [
							{
								name: 'GT7',
								placeholder: '1st Term'
							},
							{
								name: 'GT8',
								placeholder: '2nd Term'
							},
							{
								name: 'GT9',
								placeholder: '3rd Term'
							}
						],
						url: 'https://www.google.co.uk/trends/explore?q={GT7},{GT8},{GT9}',
						label: 'Compare 3 search terms'
					}
				]
			},
			{
				title: 'Bing:',
				tools: [
					{
						fields: [
							{
								name: 'BES200',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.bing.com/search?q={BES200}&go=Submit+Query&qs=bs&form=QBLH',
						label: 'General search'
					},
					{
						fields: [
							{
								name: 'SEB1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.bing.com/search?q=%E2%80%9C{SEB1}%E2%80%9D&go=Submit+Query&qs=ds&form=QBRE',
						label: 'Exact phrase search'
					},
					{
						fields: [
							{
								name: 'SEB7',
								placeholder: 'IP address'
							}
						],
						url: 'https://www.bing.com/search?q=ip%3A{SEB7}&go=Submit+Query&qs=ds&form=QBRE',
						label: 'Sites matching IP address'
					},
					{
						fields: [
							{
								name: 'SEB8',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.bing.com/search?q=feed%3A{SEB8}&go=Submit+Query&qs=bs&form=QBLH',
						label: 'Website feeds'
					}
				]
			}
		]
	},
	{
		id: 'Youtube',
		platform: 'video',
		title: 'YouTube et al',
		intro:
			'In order to use some of the tools, you must know the channel name of the subject(s) you wish to research. To identify a Youtube channel name you must load the Youtube Profile of your subject and right click the page before selecting View Page Source from the options list. While on the Source Page, press CTRL+F and search for the phrase: "channelId" content=", the subjects channel name will be after this phrase.',
		sections: [
			{
				title: 'Youtube',
				tools: [
					{
						fields: [
							{
								name: 'YT3',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.youtube.com/results?search_query={YT3}',
						label: 'General search'
					},
					{
						fields: [
							{
								name: 'YT1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.youtube.com/results?search_query=intitle%3A{YT1}',
						label: 'Title search'
					},
					{
						fields: [
							{
								name: 'YT2',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.youtube.com/results?search_query=%22{YT2}%22',
						label: 'Exact phrase search'
					},
					{
						fields: [
							{
								name: 'YT4',
								placeholder: 'Name'
							}
						],
						url: 'https://www.youtube.com/results?search_query={YT4}%2C+channel',
						label: 'Channel search'
					},
					{
						fields: [
							{
								name: 'YT20',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.youtube.com/results?q={YT20}&sp=EgIQAw%253D%253D',
						label: 'Playlist search'
					},
					{
						fields: [
							{
								name: 'YT6',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.youtube.com/results?q={YT6}&sp=CAI%253D',
						label: 'Search by upload date'
					},
					{
						fields: [
							{
								name: 'YT7',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.youtube.com/results?q={YT7}&sp=EgJAAQ%253D%253D',
						label: 'Live videos'
					},
					{
						fields: [
							{
								name: 'YT8',
								placeholder: 'Channel Name'
							}
						],
						url: 'http://socialblade.com/youtube/channel/{YT8}',
						label: 'Basic channel analytics'
					},
					{
						fields: [
							{
								name: 'YT9',
								placeholder: 'Channel Name'
							}
						],
						url: 'http://socialblade.com/youtube/channel/{YT9}/monthly',
						label: 'Detailed analytics'
					},
					{
						fields: [
							{
								name: 'YT10',
								placeholder: '1st Channel'
							},
							{
								name: 'YT11',
								placeholder: '2nd Channel'
							}
						],
						url: 'http://socialblade.com/youtube/compare/{YT10}/{YT11}',
						label: 'Comparison of 2 channels'
					},
					{
						fields: [
							{
								name: 'YT12',
								placeholder: '1st Name'
							},
							{
								name: 'YT13',
								placeholder: '2nd Name'
							},
							{
								name: 'YT14',
								placeholder: '3rd Name'
							}
						],
						url: 'http://socialblade.com/youtube/compare/{YT12}/{YT13}/{YT14}',
						label: 'Comparison of 3 channels'
					}
				]
			},
			{
				title: 'Periscope',
				tools: [
					{
						fields: [
							{
								name: 'peri3',
								placeholder: 'Word or phrase'
							}
						],
						url: 'https://www.periscope.tv/search?q={peri3}',
						label: 'General search'
					},
					{
						fields: [
							{
								name: 'peri2',
								placeholder: 'Account name'
							}
						],
						url: 'https://www.periscope.tv/{peri2}',
						label: 'Account search'
					},
					{
						fields: [
							{
								name: 'peri1',
								placeholder: 'Video ID'
							}
						],
						url: 'https://api.periscope.tv/api/v2/getBroadcastPublic?token={peri1}',
						label: 'Video metadata search'
					}
				]
			},
			{
				title: 'Twitch',
				tools: [
					{
						fields: [
							{
								name: 'TI1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://www.twitch.tv/communities/{TI1}',
						label: 'General community search'
					},
					{
						fields: [
							{
								name: 'TI2',
								placeholder: 'Channel name'
							}
						],
						url: 'https://www.twitch.tv/{TI2}',
						label: 'Channel (user) search'
					},
					{
						fields: [
							{
								name: 'TI3',
								placeholder: 'Channel name'
							}
						],
						url: 'https://www.twitch.tv/{TI3}/videos/all',
						label: 'Channel search - all videos'
					},
					{
						fields: [
							{
								name: 'TI4',
								placeholder: 'Channel name'
							}
						],
						url: 'https://socialblade.com/twitch/user/{TI4}/monthly',
						label: 'Detailed channel analytics'
					},
					{
						fields: [
							{
								name: 'TI5',
								placeholder: 'Channel name'
							}
						],
						url: 'https://www.twitch.tv/{TI5}/events',
						label: 'Channel events'
					},
					{
						fields: [
							{
								name: 'TI6',
								placeholder: 'Channel name'
							}
						],
						url: 'https://www.twitch.tv/{TI6}/followers',
						label: 'Channel followers'
					},
					{
						fields: [
							{
								name: 'TI7',
								placeholder: 'Channel name'
							}
						],
						url: 'https://www.twitch.tv/{TI7}/following',
						label: 'Channel(s) account follows'
					},
					{
						fields: [
							{
								name: 'TI8',
								placeholder: 'Video ID'
							}
						],
						url: 'https://player.twitch.tv/?video=v{TI8}',
						label: 'Basic video search'
					},
					{
						fields: [
							{
								name: 'TI9',
								placeholder: 'Video ID'
							}
						],
						url: 'https://www.twitch.tv/videos/{TI9}',
						label: 'Detailed video search'
					}
				]
			},
			{
				title: 'Dailymotion',
				tools: [
					{
						fields: [
							{
								name: 'DM1',
								placeholder: 'Channel name'
							}
						],
						url: 'https://www.dailymotion.com/{DM1}/videos',
						label: 'Channel (user) search'
					},
					{
						fields: [
							{
								name: 'DM2',
								placeholder: 'Channel name'
							}
						],
						url: 'https://socialblade.com/dailymotion/user/{DM2}/monthly',
						label: 'Detailed channel analytics'
					},
					{
						fields: [
							{
								name: 'DM3',
								placeholder: 'Word or phrase'
							}
						],
						url: 'https://www.dailymotion.com/search/{DM3}',
						label: 'General search'
					},
					{
						fields: [
							{
								name: 'DM4',
								placeholder: 'Video ID'
							}
						],
						url: 'https://www.dailymotion.com/video/{DM4}',
						label: 'Video search'
					}
				]
			}
		]
	},
	{
		id: 'G+Link',
		platform: 'social',
		title: 'Google+ & LinkedIn',
		intro:
			'In order to use some of the tools, you must know the Google+ Account ID of the subject(s) you wish to research.',
		sections: [
			{
				title: 'Google+',
				tools: [
					{
						fields: [
							{
								name: 'tw7',
								placeholder: 'Name'
							}
						],
						url: 'https://plus.google.com/s/{tw7}/people',
						label: 'Profile by account name'
					},
					{
						fields: [
							{
								name: 'tw14',
								placeholder: 'Topic'
							}
						],
						url: 'https://plus.google.com/s/{tw14}/collections',
						label: 'Search collections by topic'
					},
					{
						fields: [
							{
								name: 'tw15',
								placeholder: 'Topic'
							}
						],
						url: 'https://plus.google.com/s/{tw15}/communities',
						label: 'Search communities by topic'
					},
					{
						fields: [
							{
								name: 'tw6',
								placeholder: 'Account ID'
							}
						],
						url: 'https://plus.google.com/{tw6}',
						label: 'Profile by account number'
					},
					{
						fields: [
							{
								name: 'tw16',
								placeholder: 'Name/Keyword'
							}
						],
						url: 'https://plus.google.com/s/{tw16}/top',
						label: 'Express Data Search'
					}
				]
			},
			{
				title: 'LinkedIn:',
				tools: [
					{
						fields: [
							{
								name: 'MSMS1',
								placeholder: 'Forename'
							},
							{
								name: 'MSMS2',
								placeholder: 'Surname'
							}
						],
						url: 'https://www.linkedin.com/pub/dir/{MSMS1}/{MSMS2}',
						label: 'Profile by name'
					},
					{
						fields: [
							{
								name: 'MSMS3',
								placeholder: 'Job Title'
							}
						],
						url: 'https://www.linkedin.com/title/{MSMS3}',
						label: 'Find individual by job title'
					},
					{
						fields: [
							{
								name: 'MSMS4',
								placeholder: 'Company Name'
							}
						],
						url: 'https://www.linkedin.com/title/{MSMS4}',
						label: 'Who works at...'
					},
					{
						fields: [
							{
								name: 'LI1',
								placeholder: 'Company or Keyword'
							},
							{
								name: 'LI2',
								placeholder: 'Location'
							}
						],
						url: 'https://www.linkedin.com/jobs/search?keywords={LI1}&location={LI2}&locationId=&trk=jobs_jserp_search_button_execute&searchOrigin=JSERP',
						label: 'Searching by location'
					}
				]
			}
		]
	},
	{
		id: 'Misc',
		platform: 'other',
		title: 'Misc',
		intro: '',
		sections: []
	},
	{
		id: 'DocumentSearch',
		platform: 'search',
		title: 'Document Search',
		intro:
			'To use the document search tools, please insert a name or company into the relevant boxes below.',
		sections: [
			{
				title: 'Tools',
				tools: [
					{
						fields: [
							{
								name: 'ds1',
								placeholder: 'Name or Company'
							}
						],
						url: 'https://data.occrp.org/entities?q={ds1}',
						label: 'Investigative Dashboard search'
					},
					{
						fields: [
							{
								name: 'CH1',
								placeholder: 'First Name'
							},
							{
								name: 'CH2',
								placeholder: 'Last Name'
							}
						],
						url: 'https://beta.companieshouse.gov.uk/search/officers?q={CH1} {CH2}',
						label: 'Companies House person search'
					},
					{
						fields: [
							{
								name: 'CH3',
								placeholder: 'Company Name'
							}
						],
						url: 'https://beta.companieshouse.gov.uk/search/companies?q={CH3}',
						label: 'Companies House company search'
					},
					{
						fields: [
							{
								name: 'FCA1',
								placeholder: 'First Name'
							},
							{
								name: 'FCA2',
								placeholder: 'Last Name'
							}
						],
						url: 'https://register.fca.org.uk/shpo_searchresultspage?search={FCA1}+{FCA2}',
						label: 'Financial Conduct Authority search'
					},
					{
						fields: [
							{
								name: 'SEC2',
								placeholder: 'Company Name'
							}
						],
						url: 'https://www.sec.gov/cgi-bin/browse-edgar?company={SEC2}&owner=exclude&action=getcompany',
						label: "SEC's EDGAR search"
					},
					{
						fields: [
							{
								name: 'PB1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'http://pastebin.com/search?q=%22{PB1}%22',
						label: 'General Pastebin search'
					},
					{
						fields: [
							{
								name: 'PB8',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://cse.google.com/cse?cx=010881655957307385441:lfqfg6iddk0&q=a&oq=a&gs_l=partner.3...705.1113.0.1430.2.2.0.0.0.0.147.266.0j2.2.0.gsnos%2Cn%3D13...0.392j153664j2..1ac.1.25.partner..2.0.0.1CAJMIfcy5k#gsc.tab=0&gsc.q=%22{PB8}%22&gsc.sort=',
						label: 'Exact phrase Pastebin search'
					},
					{
						fields: [
							{
								name: 'ASE19',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://cse.google.com/cse?cx=001580308195336108602:hx9tv6r_od4&q=a&oq=a&gs_l=partner.12...0.0.3.1616.0.0.0.0.0.0.0.0..0.0.gsnos%2Cn%3D13...0.0jj1..1ac..25.partner..4.2.214.EosWW8s2U88#gsc.tab=0&gsc.q={ASE19}&gsc.sort=',
						label: 'General Document Storage search'
					},
					{
						fields: [
							{
								name: 'ASE20',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://cse.google.com/cse?cx=001580308195336108602:hx9tv6r_od4&q=a&oq=a&gs_l=partner.12...0.0.3.1616.0.0.0.0.0.0.0.0..0.0.gsnos%2Cn%3D13...0.0jj1..1ac..25.partner..4.2.214.EosWW8s2U88#gsc.tab=0&gsc.q=%22{ASE20}%22&gsc.sort=',
						label: 'Exact Document Storage search'
					},
					{
						fields: [
							{
								name: 'ER1',
								placeholder: 'First Name'
							},
							{
								name: 'ER2',
								placeholder: 'Last Name'
							},
							{
								name: 'ER3',
								placeholder: 'Postcode'
							}
						],
						url: 'https://www.searchelectoralroll.co.uk/Electoral_Roll_Index.asp?fn={ER1}%2C%2C{ER2}&fa={ER3}',
						label: 'Partial Electoral Roll search'
					},
					{
						fields: [
							{
								name: 'HF1',
								placeholder: 'Word or Phrase'
							}
						],
						url: 'https://cse.google.com/cse?cx=010881655957307385441:8cawofpromk&q=a&oq=a&gs_l=partner.3...3923.6352.0.6951.2.1.1.0.0.0.119.119.0j1.1.0.gsnos%2Cn%3D13...0.2437j4060249j3j1..1ac.1.25.partner..2.0.0.vJT5GYRZ8KU#gsc.tab=0&gsc.q={HF1}&gsc.sort=',
						label: 'General Hacker Forums search'
					},
					{
						fields: [
							{
								name: 'HF4',
								placeholder: 'Website or Phrase'
							}
						],
						url: 'https://www.exploit-db.com/google-hacking-database/?action=search&ghdb_search_cat_id=0&ghdb_search_text={HF4}',
						label: 'Google Hacking Database search'
					}
				]
			}
		]
	},
	{
		id: 'EmailUsername',
		platform: 'identity',
		title: 'Email & Username',
		intro:
			'In order to use these tools, please enter the username into the relevant box below, excluding any prefixed @ or # symbols.',
		sections: [
			{
				title: 'Username',
				tools: [
					{
						fields: [
							{
								name: 'user1',
								placeholder: 'Username'
							}
						],
						url: 'https://www.social-searcher.com/social-buzz/?q5={user1}',
						label: 'General search via Social Searcher'
					},
					{
						fields: [
							{
								name: 'user2',
								placeholder: 'Username'
							}
						],
						url: 'https://pipl.com/search/?q={user2}',
						label: 'General search via Pipl'
					},
					{
						fields: [
							{
								name: 'user3',
								placeholder: 'Username'
							}
						],
						url: 'http://www.uvrx.com/results-social/index.html?cx=008219812513279254587%3Ao2g7x-v-esw&cof=FORID%3A9&ie=UTF-8&q={user3}&sa=Search&siteurl=www.uvrx.com%2Fsocial.html&ref=www.razorsocial.com%2F4-great-tools-for-searching-social-media%2F&ss=2232j624704j11',
						label: 'General search via UVRX'
					},
					{
						fields: [
							{
								name: 'user4',
								placeholder: 'Username'
							}
						],
						url: 'https://usersearch.org/results_advanced.php?URL_username={user4}',
						label: 'General search via Usersearch'
					},
					{
						fields: [
							{
								name: 'user5',
								placeholder: 'Username'
							}
						],
						url: 'http://www.usersherlock.com/usersearch/{user5}',
						label: 'General search via Usersherlock'
					},
					{
						fields: [
							{
								name: 'user6',
								placeholder: 'Username/Keyword'
							}
						],
						url: 'http://search.carrot2.org/stable/search?query={user6}&results=200&source=web&algorithm=lingo&view=circles&skin=fancy-compact&EToolsDocumentSource.country=ALL&EToolsDocumentSource.language=ALL&EToolsDocumentSource.safeSearch=false',
						label: 'General search via Carrot2'
					},
					{
						fields: [
							{
								name: 'user7',
								placeholder: 'Username/Keyword'
							}
						],
						url: 'https://www.google.co.uk/search?source=hp&ei=AhdaWrCKIomagAas3IugBw&q=+site%3Ainstagram.com+OR+site%3Afacebook.com+OR+site%3Atwitter.com+OR+site%3Ayoutube.com+%22{user7}%22&oq=+site%3Ainstagram.com+OR+site%3Afacebook.com+OR+site%3Atwitter.com+OR+site%3Ayoutube.com+%22{user7}%22&gs_l=psy-ab.3...767.767.0.1513.1.1.0.0.0.0.85.85.1.1.0....0...1c.2.64.psy-ab..0.0.0....0.K9HaglWQMt4',
						label: 'Facebook, Instagram, Twitter & Youtube search'
					},
					{
						fields: [
							{
								name: 'user8',
								placeholder: 'Username/Keyword'
							}
						],
						url: 'https://cse.google.com/cse?cx=001580308195336108602:oyrkxatrfyq&q=a&oq=a&gs_l=partner.12...0.0.2.125378.0.0.0.0.0.0.0.0..0.0.gsnos%2Cn%3D13.1..0.0..1ac..25.partner..0.1.130.2OatXDD-DZs#gsc.tab=0&gsc.q={user8}&gsc.sort=',
						label: 'Facebook, Twitter, Google +, Instagram, LinkedIn, Youtube & Tumblr search'
					},
					{
						fields: [
							{
								name: 'user9',
								placeholder: 'Username/Keyword'
							}
						],
						url: 'https://cse.google.com/cse?cx=001580308195336108602:j448_obkzkc&q=a&oq=a&gs_l=partner.3...1540.4704.0.5055.8.7.1.0.0.0.280.1087.1j4j2.7.0.gsnos%2Cn%3D13...0.3182j1839448j10j3..1ac.1.25.partner..3.5.595.pFO8r6smEHc#gsc.tab=0&gsc.q={user9}&gsc.sort=',
						label: 'Match, POF, Meetup, OK Cupid, AYI, AshleyMadison, EHarmony & Spark search'
					},
					{
						fields: [
							{
								name: 'user10',
								placeholder: 'Username'
							}
						],
						url: 'https://cse.google.com/cse?cx=010881655957307385441:hglwyhffcfu&q=a&oq=a&gs_l=partner.3...1729.1729.0.1807.1.1.0.0.0.0.0.0..0.0.gsnos%2Cn%3D13...0.0jj1..1ac.1.25.partner..1.0.0.#gsc.tab=0&gsc.q={user10}&gsc.sort=',
						label: 'Skype, Kik, WhatsApp, Viber, Snapchat & Jabber search'
					},
					{
						fields: [
							{
								name: 'user11',
								placeholder: 'Username'
							}
						],
						url: 'https://kikusernames.com/user/{user11}',
						label: 'Kik username search'
					},
					{
						fields: [
							{
								name: 'user12',
								placeholder: 'Username'
							}
						],
						url: 'https://www.snapdex.com/imedbassmaster{user12}',
						label: 'Snapchat username search'
					},
					{
						fields: [
							{
								name: 'user13',
								placeholder: 'Channel'
							}
						],
						url: 'http://tsear.ch/go?s={user13}&st=1&sl=xx',
						label: 'Telegram channel search'
					}
				]
			},
			{
				title: 'Email:',
				tools: [
					{
						fields: [
							{
								name: 'email1',
								placeholder: 'Email'
							}
						],
						url: 'https://pipl.com/search/?q={email1}',
						label: 'General search via Pipl'
					},
					{
						fields: [
							{
								name: 'email2',
								placeholder: 'Email/Keyword'
							}
						],
						url: 'http://search.carrot2.org/stable/search?source=web&view=circles&skin=fancy-compact&query={email2}&results=200&algorithm=lingo&EToolsDocumentSource.country=ALL&EToolsDocumentSource.language=ALL&EToolsDocumentSource.customerId=&EToolsDocumentSource.safeSearch=false',
						label: 'General search via Carrot2'
					},
					{
						fields: [
							{
								name: 'email4',
								placeholder: 'Email/Keyword'
							}
						],
						url: 'https://www.google.co.uk/search?source=hp&ei=AhdaWrCKIomagAas3IugBw&q=+site%3Ainstagram.com+OR+site%3Afacebook.com+OR+site%3Atwitter.com+OR+site%3Ayoutube.com+%22{email4}%22&oq=+site%3Ainstagram.com+OR+site%3Afacebook.com+OR+site%3Atwitter.com+OR+site%3Ayoutube.com+%22{email4}%22&gs_l=psy-ab.3...767.767.0.1513.1.1.0.0.0.0.85.85.1.1.0....0...1c.2.64.psy-ab..0.0.0....0.K9HaglWQMt4',
						label: 'Facebook, Instagram, Twitter & Youtube search'
					},
					{
						fields: [
							{
								name: 'email5',
								placeholder: 'Email/Keyword'
							}
						],
						url: 'https://cse.google.com/cse?cx=001580308195336108602:hx9tv6r_od4&q=a&oq={email5}&gs_l=partner.12...0.0.3.1616.0.0.0.0.0.0.0.0..0.0.gsnos%2Cn%3D13...0.0jj1..1ac..25.partner..4.2.214.EosWW8s2U88#gsc.tab=0&gsc.q={email5}&gsc.sort=',
						label: 'Document Storage search'
					},
					{
						fields: [
							{
								name: 'email3',
								placeholder: 'Email'
							}
						],
						url: 'https://hacked-emails.com/api?q={email3}',
						label: 'Hacked email search'
					}
				]
			}
		]
	},
	{
		id: 'Bookmarks',
		platform: 'other',
		title: 'Bookmarks',
		intro:
			"The following tools (bookmarklets) allow you to conduct a range of searches / tasks, directly from your web browser, without needing to log into the OSINT Toolkit. To use any of the bookmarklets, below, simply drag the link(s) into your 'Bookmarks Toolbar'.",
		sections: [
			{
				title: 'Tools',
				tools: [
					{
						label: 'All Images',
						bookmarklet:
							"javascript:Ai7Mg6P='';for (i7M1bQz=0;i7M1bQz<document.images.length;i7M1bQz++){Ai7Mg6P+='<img src='+document.images[i7M1bQz].src+'><br>'};if(Ai7Mg6P!=''){document.write('<center>'+Ai7Mg6P+'</center>');void(document.close())}else{alert('No images!')}"
					},
					{
						label: 'Cluster Search',
						bookmarklet:
							"javascript:var d=document,w=window,e=w.getSelection,k=d.getSelection,x=d.selection,s=(e?e():(k)?k():(x?x.createRange().text:0));if(!s.length){s=prompt('Insert word or phrase below to search:','');}if(s){document.location.href='http://search.carrot2.org/stable/search?source=web&view=circles&skin=fancy-compact&query=\"'+escape(s)+'\"&results=100&algorithm=lingo&EToolsDocumentSource.country=ALL&EToolsDocumentSource.language=ALL&EToolsDocumentSource.customerId=&EToolsDocumentSource.safeSearch=false';}else{void(0);}"
					},
					{
						label: 'Display All Links',
						bookmarklet:
							"javascript:var a='';for(var ln=0;ln<document.links.length;ln++){var lk=document.links[ln];a+=ln+': <a href=\\''+lk+'\\' title=\\''+lk.text+'\\'>'+lk+'</a><br>\\n';}w=window.open('','Links','scrollbars,resizable,width=400,height=600');w.document.write(a);"
					},
					{
						label: 'Facebook (FB) Search',
						bookmarklet:
							"javascript:var d=document,w=window,e=w.getSelection,k=d.getSelection,x=d.selection,s=(e?e():(k)?k():(x?x.createRange().text:0));if(!s.length){s=prompt('Insert word or phrase to search Facebook (N.B. must be logged into FB to use):','');}if(s){document.location.href='https://www.facebook.com/search.php?q='+escape(s);}else{void(0);}"
					},
					{
						label: 'FB ID',
						bookmarklet:
							"javascript:if(top['bookmarklet-url@facebook.com']){top['bookmarklet-url@facebook.com'];}else{javascript:void function(){var t=function(t){for(var e=document.getElementsByTagName(\"meta\"),n=0;n<e.length;n++)if(t==e[n].name||t==e[n].getAttribute(\"property\"))return e[n].content;return!1}(\"al:android:url\");prompt('Facebook ID:',t.split('/').slice(-1)[0])}();}"
					},
					{
						label: 'FB Comment Expander',
						bookmarklet:
							'javascript:(function(bookmarklets){for(var i=0;i<bookmarklets.length;i++){var code=bookmarklets[i].url;if(code.indexOf("javascript:")!=-1){code=code.replace("javascript:","");eval(code)}else{code=code.replace(/^s+|s+$/g,"");if(code.length>0){window.open(code)}}}})([{title:"",url:"javascript:(function(){var todo=15;var EXPAND_POST=1;var EXPAND_COMMENTS=2;var EXPAND_REPLIES=4;var EXPAND_XLAT=8;var WAIT_TIME=100;var MAX_WAIT=20;var END_DELAY=2.5;var CSS_COMMENT_AREA=\\x22UFIList\\x22;var ATTR_SHOW_COMMENT_AREA=\\x22data-comment-prelude-ref\\x22;var CSS_SHOW_COMMENT_AREA=\\x22UFIBlingBox\\x22;var CSS_SHOW_COMMENT_AREA_2=\\x22uiBlingBox\\x22;var _NONE=\\x22no-value\\x22;var _COMMENTS=\\x22-comments\\x22;var _REPLIES=\\x22-replies\\x22;var CSS_CONTINUE_READING=\\x22text_exposed_link\\x22;var CSS_PAGER=\\x22UFIPagerLink\\x22;var CSS_VERIFIED=\\x22UFIReplySocialSentenceVerified\\x22;var CSS_LINK_TEXT=\\x22UFIReplySocialSentenceLinkText\\x22;var CSS_SEE_MORE=\\x22fss\\x22;var CSS_COMMENT=\\x22UFIComment\\x22;var CSS_REPLY_LIST=\\x22UFIReplyList\\x22;var CSS_XLAT_POST=\\x22_43f9\\x22;var CSS_XLAT_COMMENT=\\x22UFITranslateLink\\x22;var CSS_LOGIN_OVERLAY=\\x22_5hn6\\x22;var CSS_LOGIN_DIALOG=\\x22generic_dialog_modal\\x22;var CSS_PERMALINK=\\x22permalinkPost\\x22;function escapeClauseOn(){window.abortNow=false;document.addEventListener(\\x22keyup\\x22,docKeyUp);}function escapeClauseOff(){window.abortNow=true;document.removeEventListener(\\x22keyup\\x22,docKeyUp);}function docKeyUp(e){if(e.keyCode==27){myLog(\\x22Aborting...\\x22);window.abortNow=true;}}function showStatusWindow(){var WANT_W=300;var WANT_H=200;var sizer=document.getElementsByTagName(\\x22html\\x22)[0];var w=sizer.clientWidth;var h=sizer.clientHeight;var x=0;if(w>WANT_W){x=(w-WANT_W)/2;}var y=0;if(h>WANT_H){y=(h-WANT_H)/3;}var div=document.createElement(\\x22div\\x22);div.id=\\x22status-window\\x22;div.style.position=\\x22fixed\\x22;div.style.zIndex=\\x22999999\\x22;div.style.left=x+\\x22px\\x22;div.style.width=WANT_W+\\x22px\\x22;div.style.top=y+\\x22px\\x22;div.style.height=WANT_H+\\x22px\\x22;var container=document.body;container.insertBefore(div,container.firstChild);var edit=document.createElement(\\x22textarea\\x22);edit.style.width=\\x22100%\\x22;edit.style.height=\\x22100%\\x22;edit.style.color=\\x22#fff\\x22;edit.style.backgroundColor=\\x22#425f9c\\x22;div.appendChild(edit);window.g_logger=edit;escapeClauseOn();}function hideStatusWindow(){var div=document.getElementById(\\x22status-window\\x22);document.body.removeChild(div);g_logger=null;escapeClauseOff();}function myLog(s){console.log(s);window.g_logger.value=s+\\x22\\\\n\\x22+window.g_logger.value;}function endSession(){if(window.timeouts>0){myLog(window.timeouts+\\x22 timeout(s)\\x22);}var n=window.g_rootNode.getElementsByClassName(CSS_COMMENT).length;myLog(\\x22Number of comments and replies = \\x22+n);window.setTimeout(hideStatusWindow,END_DELAY*1000);}function determinePageType(){window.g_rootNode=document;var divs=document.getElementsByClassName(CSS_PERMALINK);if(divs.length===1){myLog(\\x22Expanding permalinked post only\\x22);window.g_rootNode=divs[0];}}function getDomSize(){return window.g_rootNode.getElementsByTagName(\\x22*\\x22).length;}function getStyle(node){return node.ownerDocument.defaultView.getComputedStyle(node,null);}function isHidden(node){return getStyle(node)[\\x22display\\x22]==\\x22none\\x22;}function getAncestorByType(node,type,deflt){while(node){node=node.parentNode;if(node&&node.nodeName==type){return node;}}return deflt;}function getAncestorByClass(node,className){while(node){node=node.parentNode;if(node&&node.className&&node.className.indexOf(className)!=-1){return node;}}return null;}function deleteOverlay(){var divs=document.getElementsByClassName(CSS_LOGIN_OVERLAY);if(divs.length===1){myLog(\\x22Removing Sign Up overlay\\x22);divs[0].parentNode.removeChild(divs[0]);}divs=document.getElementsByClassName(CSS_LOGIN_DIALOG);if(divs.length===1){myLog(\\x22Removing login dialog\\x22);divs[0].parentNode.removeChild(divs[0]);}}function ensureCommentsShowing(value,onDone){var byClass=(value!=null);var showers=byClass?window.g_rootNode.getElementsByClassName(value):window.g_rootNode.getElementsByTagName(\\x22A\\x22);var filter=[];for(var i=0;i<showers.length;i++){if(byClass||showers[i].getAttribute(ATTR_SHOW_COMMENT_AREA)){var root=getAncestorByType(showers[i],\\x22FORM\\x22,document);var area=root.getElementsByClassName(CSS_COMMENT_AREA);if(area.length==0){filter.push(showers[i]);}}}if(filter.length>0){myLog(\\x22Showing comments for \\x22+filter.length+\\x22 post(s)\\x22);clickAndWait(_NONE,onDone,filter,0);}else{if(onDone)onDone();}}function isHideReplies(value,link){if(value===CSS_LINK_TEXT&&link.children.length==0){return true;}if(value===CSS_VERIFIED&&isNaN(window.parseInt(link.textContent,10))){return true;}return false;}function newWindow(link){var anchors=link.getElementsByTagName(\\x22A\\x22);if(anchors.length>0){var target=anchors[0].getAttribute(\\x22target\\x22);if(target){myLog(\\x22New window: \\x22+anchors[0].textContent);var w=window.open(anchors[0].getAttribute(\\x22href\\x22),target);if(!w){myLog(\\x22New window was blocked!\\x22);}return true;}}return false;}function clickClass(value,onDone){if(window.abortNow){if(onDone)onDone();return;}var links=window.g_rootNode.getElementsByClassName(value);var filter=[];for(var i=0;i<links.length;i++){if(value===CSS_CONTINUE_READING){if(!isHidden(links[i])&&links[i].children.length>0){filter.push(links[i].children[0]);}continue;}if(value===CSS_XLAT_POST){if(links[i].children.length>0&&links[i].children[0].nodeName===\\x22A\\x22){filter.push(links[i].children[0]);}continue;}if(isHideReplies(value,links[i])){}else if(value===CSS_SEE_MORE&&links[i].nodeName===\\x22SPAN\\x22){continue;}else{if(!newWindow(links[i])){filter.push(links[i]);}}}if(filter.length>0){clickAndWait(value,onDone,filter,0);}else{if(onDone)onDone();}}function commentsOrReplies(comments,onDone){if(window.abortNow){if(onDone)onDone();return;}var links=window.g_rootNode.getElementsByClassName(CSS_PAGER);var filter=[];for(var i=0;i<links.length;i++){var isReply=getAncestorByClass(links[i],CSS_REPLY_LIST)!=null;if(comments&&!isReply){filter.push(links[i]);}else if(!comments&&isReply){filter.push(links[i]);}}if(filter.length>0){clickAndWait(comments?_COMMENTS:_REPLIES,onDone,filter,0);}else{if(onDone)onDone();}}function clickAndWait(value,onDone,links,i){if(window.abortNow){if(onDone)onDone();return;}var label=links[i].getAttribute(\\x22aria-label\\x22);if(!label){label=links[i].textContent;}myLog(\\x22click (\\x22+(links.length-i-1)+\\x22 left): \\x22+label);window.domChanged=true;links[i].click();var n=getDomSize()+(value===_NONE?20:0);var wait=value===CSS_SEE_MORE?0:MAX_WAIT;window.setTimeout(function(){waitHelper(value,onDone,links,i,n,wait);},WAIT_TIME);}function waitHelper(value,onDone,links,i,n,wait){if(wait===0||getDomSize()>n){if(++i<links.length){clickAndWait(value,onDone,links,i);}else{if(wait>0){if(value==_COMMENTS||value==_REPLIES){commentsOrReplies(value==_COMMENTS,onDone);}else{clickClass(value,onDone);}}else{window.timeouts++;if(onDone)onDone();}}return;}if(wait!=MAX_WAIT){}window.setTimeout(function(){waitHelper(value,onDone,links,i,n,--wait);},WAIT_TIME);}function setUpActions(){var actions=window.actions=[];actions.push(function(onDone){ensureCommentsShowing(null,onDone);});actions.push(function(onDone){ensureCommentsShowing(CSS_SHOW_COMMENT_AREA,onDone);});actions.push(function(onDone){ensureCommentsShowing(CSS_SHOW_COMMENT_AREA_2,onDone);});if((todo&EXPAND_POST)!=0){actions.push(function(onDone){clickClass(CSS_CONTINUE_READING,onDone);});}if((todo&EXPAND_COMMENTS)!=0){actions.push(function(onDone){commentsOrReplies(true,onDone);});}if((todo&EXPAND_REPLIES)!=0){actions.push(function(onDone){commentsOrReplies(false,onDone);});actions.push(function(onDone){clickClass(CSS_VERIFIED,onDone);});actions.push(function(onDone){clickClass(CSS_LINK_TEXT,onDone);});}if((todo&EXPAND_XLAT)!=0){actions.push(function(onDone){clickClass(CSS_XLAT_POST,onDone);});actions.push(function(onDone){clickClass(CSS_XLAT_COMMENT,onDone);});}actions.push(function(onDone){clickClass(CSS_SEE_MORE,onDone);});actions.push(function(onDone){window.setTimeout(endSession,window.domChanged?WAIT_TIME:0);});actions.push(null);window.timeouts=0;window.domChanged=false;}function doActions(i){deleteOverlay();if(window.actions[i]!=null){window.actions[i](function(){doActions(i+1);});}}if(window.g_logger){return;}showStatusWindow();determinePageType();setUpActions();doActions(0);})();"}])'
					},
					{
						label: 'FB Picture link downloader',
						bookmarklet:
							'javascript:(function(bookmarklets){for(var i=0;i<bookmarklets.length;i++){var code=bookmarklets[i].url;if(code.indexOf("javascript:")!=-1){code=code.replace("javascript:","");eval(code)}else{code=code.replace(/^s+|s+$/g,"");if(code.length>0){window.open(code)}}}})([{title:"FB",url:"javascript:x=document.getElementsByClassName(\\x27uiMediaThumbImg\\x27);w=window.open(\\x27\\x27,\\x27\\x27,\\x27width=1024,height=768\\x27);for(i=0;i<x.length;i++){w.document.write(x.item(i).getAttribute(\\x27style\\x27).replace(\\x27);\\x27,\\x27\\x27).replace(\\x27background-image: url(\\x27, \\x27\\x27));w.document.write(\\x22<br/>\\x22);}w.focus();"}])'
					},
					{
						label: 'Your Facebook History',
						bookmarklet:
							'javascript:(function(bookmarklets){for(var i=0;i<bookmarklets.length;i++){var code=bookmarklets[i].url;if(code.indexOf("javascript:")!=-1){code=code.replace("javascript:","");eval(code)}else{code=code.replace(/^s+|s+$/g,"");if(code.length>0){window.open(code)}}}})([{title:"FB",url:"javascript:function creator(e,t,n){var r=document.createElement(n);r.cellspacing=\\x223\\x22;var i=document.createTextNode(t);r.appendChild(i);e.appendChild(r)}function displayData(e){var t=document.createElement(\\x22table\\x22);var n=document.createElement(\\x22thead\\x22);t.appendChild(n);var r=document.createElement(\\x22tr\\x22);creator(r,\\x22Name\\x22,\\x22th\\x22);creator(r,\\x22Alias\\x22,\\x22th\\x22);creator(r,\\x22CityWork\\x22,\\x22th\\x22);creator(r,\\x22FBID\\x22,\\x22th\\x22);creator(r,\\x22Type\\x22,\\x22th\\x22);creator(r,\\x22Score\\x22,\\x22th\\x22);n.appendChild(r);var s=document.createElement(\\x22tbody\\x22);t.appendChild(s);for(i=0;i<e.length;i++){var o=e[i].type;var r=document.createElement(\\x22tr\\x22);creator(r,e[i][\\x22text\\x22],\\x22td\\x22);creator(r,e[i][\\x22alias\\x22],\\x22td\\x22);creator(r,e[i][\\x22non_title_tokens\\x22],\\x22td\\x22);creator(r,e[i][\\x22uid\\x22],\\x22td\\x22);creator(r,Object.keys(e[i][\\x22grammar_costs\\x22])[0].slice(0,-1).substring(1),\\x22td\\x22);creator(r,e[i][\\x22grammar_costs\\x22][Object.keys(e[i][\\x22grammar_costs\\x22])[0]],\\x22td\\x22);s.appendChild(r)}document.body.innerHTML=\\x22\\x22;document.body.appendChild(t)}id=require(\\x22CurrentUserInitialData\\x22)[\\x22USER_ID\\x22]||require(\\x22CurrentUserInitialData\\x22)[\\x22ACCOUNT_ID\\x22]||require(\\x22Env\\x22).user||requireDynamic(\\x22CurrentUserInitialData\\x22)[\\x22id\\x22];url=\\x22//www.facebook.com/ajax/typeahead/search/facebar/bootstrap/?viewer=\\x22+id+\\x22&__a=1\\x22;x=new XMLHttpRequest;x.onreadystatechange=function(){if(x.readyState==4&&x.status==200){srr=JSON.parse(x.responseText.substring(9)).payload.entries;displayData(srr)}};x.open(\\x22GET\\x22,url,true);x.send()"}])'
					},
					{
						label: 'Find on this Page',
						bookmarklet:
							"javascript:void(s=prompt('Insert word or phrase to be found:',''));s='('+s+')';x=new RegExp(s,'gi');rn=Math.floor(Math.random()*100);rid='z' + rn;b = document.body.innerHTML;b=b.replace(x,'<span name=' + rid + ' id=' + rid + ' style=\\'color:#000;background-color:yellow; font-weight:bold;\\'>$1</span>');void(document.body.innerHTML=b);alert('Found ' + document.getElementsByName(rid).length + ' matches.');window.scrollTo(0,document.getElementsByName(rid)[0].offsetTop);"
					},
					{
						label: 'Int / Ext Links',
						bookmarklet:
							'javascript:(function(){var i,x; for (i=0;x=document.links[i];++i)x.style.color=["blue","red","orange"][sim(x,location)]; function sim(a,b) { if (a.hostname!=b.hostname) return 0; if (fixPath(a.pathname)!=fixPath(b.pathname) || a.search!=b.search) return 1; return 2; } function fixPath(p){ p = (p.charAt(0)=="/" ? "" : "/") + p;/*many browsers*/ p=p.split("?")[0];/*opera*/ return p; } })()'
					},
					{
						label: 'Last Modified',
						bookmarklet:
							"javascript:(function() {d =document.lastModified;if (d==0){alert('Last modified date of '+location.href+' is not available');}else{alert('Last modified date of '+location.href+' is  : '+d);} }) ()"
					},
					{
						label: 'List Email Links',
						bookmarklet:
							'javascript:(function(bookmarklets){for(var i=0;i<bookmarklets.length;i++){var code=bookmarklets[i].url;if(code.indexOf("javascript:")!=-1){code=code.replace("javascript:","");eval(code)}else{code=code.replace(/^s+|s+$/g,"");if(code.length>0){window.open(code)}}}})([{title:"",url:"javascript:(function(){if(frames.length>1)alert(\\x27Sorry, frames detected.\\x27);else{wnd=open(\\x27\\x27,\\x27lnkswnd\\x27,\\x27width=400,height=600,top=0,left=0,scrollbars,resizable\\x27);lnks=document.links;with(wnd.document){writeln(\\x27<html>\\x27);for(var i=0;i<lnks.length;i++){if(lnks[i].href.toLowerCase().substring(0,7)==\\x27mailto:\\x27){writeln(\\x27<li><a href=\\\\\\x27\\x27+lnks[i].href+\\x27\\\\\\x27 onBlur=\\\\\\x27self.close()\\\\\\x27>\\x27+lnks[i].innerHTML+\\x27</a> (\\x27+lnks[i].href.substring(7)+\\x27)</li>\\x27);}}writeln(\\x27</html>\\x27);close();}}})()\\n"}])'
					},
					{
						label: 'Search Google Cache',
						bookmarklet:
							"javascript:var d=document,w=window,e=w.getSelection,k=d.getSelection,x=d.selection,s=(e?e():(k)?k():(x?x.createRange().text:0));if(!s.length){s=prompt('Enter a website below to search:','');}if(s){document.location.href='https://webcache.googleusercontent.com/search?q=cache:'+escape(s)+'';}else{void(0);}"
					},
					{
						label: 'Search Internet Archive',
						bookmarklet:
							"javascript:var d=document,w=window,e=w.getSelection,k=d.getSelection,x=d.selection,s=(e?e():(k)?k():(x?x.createRange().text:0));if(!s.length){s=prompt('Enter a website below to search:','');}if(s){document.location.href='https://web-beta.archive.org/web/*/'+escape(s);}else{void(0);}"
					},
					{
						label: 'Search Links',
						bookmarklet:
							'javascript:(function(bookmarklets){for(var i=0;i<bookmarklets.length;i++){var code=bookmarklets[i].url;if(code.indexOf("javascript:")!=-1){code=code.replace("javascript:","");eval(code)}else{code=code.replace(/^s+|s+$/g,"");if(code.length>0){window.open(code)}}}})([{title:"",url:"javascript:(function(){var x,n,nD,z,i; function htmlEscape(s){s=s.replace(/&/g,\\x27&\\x27);s=s.replace(/>/g,\\x27>\\x27);s=s.replace(/</g,\\x27<\\x27);return s;} function attrQuoteEscape(s){s=s.replace(/&/g,\\x27&\\x27); s=s.replace(/\\x22/g, \\x27"\\x27);return s;} x=prompt(\\x22Show links with this word/phrase in link text or target url (N.B blank entry will show all links):\\x22, \\x22\\x22); n=0; if(x!=null) { x=x.toLowerCase(); nD = window.open().document; nD.writeln(\\x27<html><head><title>Links containing \\x22\\x27+htmlEscape(x)+\\x27\\x22</title><base target=\\x22_blank\\x22></head><body>\\x27); nD.writeln(\\x27Links on <a href=\\x22\\x27+attrQuoteEscape(location.href)+\\x27\\x22>\\x27+htmlEscape(location.href)+\\x27</a><br> with link text or target url containing "\\x27 + htmlEscape(x) + \\x27"<br><hr>\\x27); z = document.links; for (i = 0; i < z.length; ++i) { if ((z[i].innerHTML && z[i].innerHTML.toLowerCase().indexOf(x) != -1) || z[i].href.toLowerCase().indexOf(x) != -1 ) { nD.writeln(++n + \\x27. <a href=\\x22\\x27 + attrQuoteEscape(z[i].href) + \\x27\\x22>\\x27 + (z[i].innerHTML || htmlEscape(z[i].href)) + \\x27</a><br>\\x27); } } nD.writeln(\\x27<hr></body></html>\\x27); nD.close(); } })();"}])'
					},
					{
						label: 'Search Popular Social Media',
						bookmarklet:
							"javascript:var d=document,w=window,e=w.getSelection,k=d.getSelection,x=d.selection,s=(e?e():(k)?k():(x?x.createRange().text:0));if(!s.length){s=prompt('Enter a word or phrase below to search:','');}if(s){document.location.href='https://cse.google.com/cse?cx=001580308195336108602:oyrkxatrfyq&q=a&oq=a&gs_l=partner.12...0.0.2.125378.0.0.0.0.0.0.0.0..0.0.gsnos,n=13.1..0.0..1ac..25.partner..0.1.130.2OatXDD-DZs#gsc.tab=0&gsc.q='+escape(s)+'&gsc.sort=';}else{void(0);}"
					},
					{
						label: 'Search Twitter',
						bookmarklet:
							"javascript:var d=document,w=window,e=w.getSelection,k=d.getSelection,x=d.selection,s=(e?e():(k)?k():(x?x.createRange().text:0));if(!s.length){s=prompt('Search Twitter:','');}if(s){document.location.href='https://twitter.com/search?q='+escape(s);}else{void(0);}"
					},
					{
						label: 'Twitter Analytics (keyword)',
						bookmarklet:
							"javascript:var d=document,w=window,e=w.getSelection,k=d.getSelection,x=d.selection,s=(e?e():(k)?k():(x?x.createRange().text:0));if(!s.length){s=prompt('Enter a word or phrase below to search:','');}if(s){document.location.href='https://socialbearing.com/search/general/'+escape(s);}else{void(0);}"
					},
					{
						label: 'Twitter Analytics (username)',
						bookmarklet:
							"javascript:var d=document,w=window,e=w.getSelection,k=d.getSelection,x=d.selection,s=(e?e():(k)?k():(x?x.createRange().text:0));if(!s.length){s=prompt('Enter an accountname below to search (N.B. do not include a @ symbol in your search):','');}if(s){document.location.href='https://socialbearing.com/search/user/'+escape(s);}else{void(0);}"
					},
					{
						label: 'Translate to English',
						bookmarklet:
							"javascript:q=location.href;void(location.href='http://translate.google.com/translate?u='+q);"
					},
					{
						label: 'View Selection',
						bookmarklet:
							'javascript:(function(bookmarklets){for(var i=0;i<bookmarklets.length;i++){var code=bookmarklets[i].url;if(code.indexOf("javascript:")!=-1){code=code.replace("javascript:","");eval(code)}else{code=code.replace(/^s+|s+$/g,"");if(code.length>0){window.open(code)}}}})([{title:"",url:"javascript:(function(){ var d=open().document; d.title=\\x22Selection\\x22; if (window.getSelection) { /*Moz*/ var s = getSelection(); for(i=0; i<s.rangeCount; ++i) { var a, r = s.getRangeAt(i); if (!r.collapsed) { var x = document.createElement(\\x22div\\x22); x.appendChild(r.cloneContents()); if (d.importNode) x = d.importNode(x, true); d.body.appendChild(x); } } } else { /*IE*/ d.body.innerHTML = document.selection.createRange().htmlText; } })();"}])'
					},
					{
						label: 'Website Information Search',
						bookmarklet:
							"javascript:var d=document,w=window,e=w.getSelection,k=d.getSelection,x=d.selection,s=(e?e():(k)?k():(x?x.createRange().text:0));if(!s.length){s=prompt('Enter a website below to search:','');}if(s){document.location.href='https://www.robtex.com/dns-lookup/'+escape(s);}else{void(0);}"
					},
					{
						label: 'Reverse Whois Search',
						bookmarklet:
							"javascript:var d=document,w=window,e=w.getSelection,k=d.getSelection,x=d.selection,s=(e?e():(k)?k():(x?x.createRange().text:0));if(!s.length){s=prompt('Enter a website below to search:','');}if(s){document.location.href='http://domainbigdata.com/'+escape(s);}else{void(0);}"
					},
					{
						label: 'Word Frequency',
						bookmarklet:
							'javascript:(function(bookmarklets){for(var i=0;i<bookmarklets.length;i++){var code=bookmarklets[i].url;if(code.indexOf("javascript:")!=-1){code=code.replace("javascript:","");eval(code)}else{code=code.replace(/^s+|s+$/g,"");if(code.length>0){window.open(code)}}}})([{title:"",url:"javascript:(function(){var T={},W=[],C=0,s,i; function F(n){var i,x,a,w,t=n.tagName;if(n.nodeType==3){a=n.data.toLowerCase().split(/[\\\\s\\\\(\\\\)\\\\:\\\\,\\\\.;\\\\<\\\\>\\\\&\\\\\\x27\\\\\\x22]/);for(i in a)if(w=a[i]){w=\\x22 \\x22+w;T[w]=T[w]?T[w]+1:1;++C;}}if(t!=\\x22SCRIPT\\x22&&t!=\\x22STYLE\\x22)for(i=0;x=n.childNodes[i];++i)F(x)}F(document);for(i in T)W.push([T[i],i]);W.sort(function(a,b){var x=b[0]-a[0];return x?x:((b[1]<a[1])?1:-1)}); s=\\x22<h3>\\x22+C+\\x22 words</h3>\\x22;for(i in W)s+=W[i][0]+\\x22:\\x22+W[i][1]+\\x22<br>\\x22;with(open().document){write(s);close()}})()"}])'
					},
					{
						label: 'Youtube Video Downloader',
						bookmarklet:
							'javascript:(function(){a=ytplayer.config.args.storyboard_spec;if(!a){alert("Sorry we cannot process this YouTube video. Please try another one");exit();}b=a.split("|");base=b[0].split("$")[0]+"2/M";c=b[3].split("#");sigh=c[c.length-1];var imgs="";t=ytplayer.config.args.length_seconds;n=Math.ceil(c[2]/(c[3]*c[4]));for(i=0;i<n;i++){imgs+="<PICTURE=\'"+base+i+".jpg?sigh="+sigh+"\'><br/>";}var title=ytplayer.config.args.title;msg="<body style=\'background-color:#444;color:#eee;margin:20px auto;width:90%;text-align:center\'><h2>TITLE</h2><div>IMAGES</div/body>";msg=msg.replace("TITLE",title).replace("IMAGES",imgs).replace(/PICTURE/g,"img src");var t=window.open();t.document.open();t.document.write(msg);t.document.close();})();'
					}
				]
			}
		]
	}
];
