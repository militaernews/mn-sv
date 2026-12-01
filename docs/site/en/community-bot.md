---
title: Community bot
description: Karma, moderation, captcha and link whitelists in the group
section: bots
order: 3
icon: users
bot: mn_manager_bot
avatar: /img/bots/ptb-mnchat.webp
---

The community bot looks after the MilitärNews discussion group. It protects the group from spam, keeps statistics and karma and gives admins moderation tools.

## Protecting the group

- **Captcha:** new members solve a picture captcha after joining by tapping four correct symbols. Admins then check the profile.
- **Link whitelist:** only links from approved domains are allowed. All others are deleted automatically. `/whitelist` shows the list.
- **Log:** joins, leaves and admin actions go to a separate log chat, together with the message concerned.

## Karma and statistics

For every member the bot counts messages, words and characters. **Karma** comes from other members' reactions to your messages. `/info` shows karma, message count, averages, warnings and join date. As a reply to a message, `/info` shows that member's figures.

## Commands for everyone

When you send a command as a reply to a message, the bot answers the other member directly.

| Command               | Reply                                                      |
| --------------------- | ---------------------------------------------------------- |
| `/cmd`, `/start`      | Command overview                                           |
| `/rules`              | Group rules                                                |
| `/whitelist`          | Allowed link domains                                       |
| `/info`               | Karma and statistics                                       |
| `/bingo`              | Current bullshit bingo score                               |
| `/maps`               | Current maps of Russia's war of aggression against Ukraine |
| `/loss`               | Databases of equipment losses in Ukraine                   |
| `/donbas`, `/genozid` | Facts against common false claims about the Donbas         |
| `/short`              | List of abbreviations                                      |
| `/peace`              | Overview of Russian wars                                   |
| `/bias`               | Where MilitärNews stands on neutrality                     |
| `/fact`               | German group only                                          |

There are also reaction images for recurring discussion patterns such as whataboutism or weak arguments: `/sofa`, `/bot`, `/mimimi`, `/maul`, `/duden`, `/argu`, `/vs`, `/disso`, `/front`, `/deutsch`, `/wissen`, `/hominem`.

## Bullshit bingo

`/bingo` shows a board of buzzwords that keep coming up in discussions, such as "wonder weapon" or "bio lab". When a whole row of them comes up, the group wins a round.

## Commands for admins

Commands marked `*` need a reply to the member's message **or** their user ID as an argument.

| Command                               | Purpose                                              |
| ------------------------------------- | ---------------------------------------------------- |
| `/warn`\*, `/unwarn`\*                | Give or remove a warning                             |
| `/ban`\*                              | Ban a member                                         |
| `/report`\*                           | Report a member to [Tartaros](more-bots.md#tartaros) |
| `/whitelist_admin`                    | Manage the link whitelist                            |
| `/add_whitelist`, `/remove_whitelist` | Allow or remove a domain                             |
| `/reset_bingo`                        | Reset the bingo board                                |
| `/add_advertisement`                  | Create an advert (as in the posting bot)             |
| `/promo`, `/clear_promo`              | Start or reset an invite campaign                    |

## Moderation tips

- Point to `/rules` instead of repeating the rules by hand.
- Warn with `/warn` as a reply to the offending message, so the log shows what it was about.
- Escalate step by step: warn first; after three warnings, restrict or ban.

## Troubleshooting

| Problem                        | Fix                                                                |
| ------------------------------ | ------------------------------------------------------------------ |
| A message was deleted          | It probably contained a link that is not in `/whitelist`.          |
| Stuck at the captcha           | All four correct symbols must be selected at the same time.        |
| `/warn` or `/ban` does nothing | It needs a reply to the member or their user ID, and admin rights. |
