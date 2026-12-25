# 10 — Gaetano & Story

> **Scope**
> - **MVP:** Gaetano (Offer, Booth, dawn table), Stan at the Bar (tag reads S.TAN), Sal, Countess Valentina, Carmine in his mob-boss form, corruption stages 0–1, former players with simple lines, about 15 encounters, the basic shrine hub, all endings except Restoration.
> - **Later:** corruption stages 2–5, Stan's tag reveal, the secret act and Restoration ending, Repeat Offenders, alternate bosses, infernal encounter variants.
> - **Expands via:** encounters, bosses, former-player lines, corruption stages, Repeat Offenders. See [14](14-expansion-points.md).

## The setup

Every run is a new sucker: a random person who is hopelessly underwater and has just lost their house. Nothing about them carries over. The story lives in the Havoc itself and in two men who share a name.

San Gaetano (Saint Cajetan) is traditionally a patron saint of gamblers. Desperate gamblers light candles to him. In this game, the wrong one answers.

## The two Gaetanos

### Gaetano (the impostor)

A devil wearing the saint's name. He is working toward taking over the Havoc Casino completely.

- Late 60s, immaculate charcoal suit, a pinky ring, reading glasses he never seems to need.
- Speaks softly, compliments the sucker, knows their name before they say it.
- Never threatens. He makes offers that are generous up front.
- **His plan**: every sucker he helps walk out a winner is a signed contract. Their luck was on loan, and each one gives him a little more of the casino. Losers are small change to him; winners are what he's after.
- Early on he reads as a charming mobster. The tells grow with corruption: he's never seen arriving, the candles lean toward him, his marker ink is a little too red, the dealers start to look like him.

### Stan (the real one)

The real San Gaetano, working at the Havoc as a service worker.

**His name tag is a slow reveal.** It reads "S. GAETANO" (S. for San), but it's folded over, and the visible part changes with corruption:

| Corruption | Tag shows | What players think |
|------------|-----------|--------------------|
| 0–2 | **S.TAN**, so everyone calls him Stan | A red herring. "S-TAN... Satan?" Suspicious players will distrust the one honest man in the building |
| 3–4 | **S.TANO** (the fold slips) | Something doesn't add up |
| 5 | **S. GAETANO** (he unfolds it himself) | The reveal |

- **Runs the Bar** (the rest node). Also turns up around the floor: sweeping near the slots, restocking the gift shop, handing out towels in the Act 3 restroom.
- **Gives honest advice**: real odds, which table is cold, and the line the game keeps coming back to: *"Sooner or later the house wins. Stop while you're ahead."*
- **Small honest help**: cheaper Heat reduction at the Bar, a free Strategy Card on the tutorial run, the occasional warning before a bad node.
- **He never sells power.** The Gift Shop has its own clerk.

Why the Bar instead of the Gift Shop: the Bar is the rest stop, where a sucker cools off and could decide to go home. That fits a saint telling people to quit. A saint selling cheat charms works against his own message. He can still be seen restocking the shop as a cameo.

## Corruption

The Havoc changes across runs. **Corruption** is a meta counter. Winners are what Gaetano wants most; losers are small change, but change all the same:

| Run result | Corruption |
|------------|------------|
| Sucker walks out a winner (past Sal, or beating Gaetano at dawn) | +6 |
| Any losing run at a house above the Starter Home | +1 |
| A losing run at the Starter Home ($250k) | 0 |

| Stage | Corruption | The Havoc looks like | What changes |
|-------|------------|----------------------|--------------|
| 0 Opening Night | 0 | 90s teal-and-purple swizzle, chrome, neon | — |
| 1 Renovations | 6 | Red creeping into accents. A dealer's nails are a little long | New encounters, Gaetano's first odd tell |
| 2 Under New Management | 20 | Red and gold replace teal. Candles in the sconces | Made items appear. Stan gets more direct |
| 3 Hot Streak | 40 | Gold leaf, heat shimmer. Did that blackjack dealer have horns? | Infernal rig items join the pool. Boss alt forms. Stan's tag slips |
| 4 The Lower Floors | 70 | Flames behind the glass, red felt, smoking chips | Gaetano's true form flickers at his table |
| 5 Hell Itself | 110 | Full inferno | Secret Act available |

- Corruption changes art, music, text and the content pool. It doesn't raise difficulty by itself; house tiers and Terms do that.
- Thresholds are first guesses. A player winning about a quarter of their runs reaches stage 5 around run 50. A player who has lost 20 in a row and won once sits at stage 2, so the casino still moves.

**As built (M4).** The profile counts corruption (+6 a win; +1 a loss at house tier 2 and up, nothing for a Starter Home loss; the tutorial adds nothing). So the first change waits for the first winner. The look follows the stage, capped at Stage 1 until later stages are built; Options can preview stages 0, 1 and 5. Stage 1 adds the Renovations encounter and Gaetano's first tells in his shrine and Offer lines.

**As built (M5): stages 2–5.** Every stage is now built; the look follows the profile's stage up to 5.
- **Lines:** Gaetano's shrine and Offer lines, Stan's greeting and Carmine's opener have per-stage pools (`stage2`…`stage5` in `lines.js`). `talk()` reads the current stage's pool, falling back stage by stage to the plain one.
- **Stage 2:** Made items (four Family-only charms with a real cost each) sell at the Booth, one a visit, $8,000 at the base price. New encounter *Under New Management*.
- **Stage 3:** five infernal rig items (one per game, rare, +1 Heat whenever they trigger) join the pool. Stan's plaque reads S.TANO. New encounter *Horns*.
- **Stage 4:** the Back Office game is Three Card Brimstone. Gaetano's true form flickers over his portrait at Sette e Mezzo. New encounter *Behind the Glass* (an infernal item for +10 Heat) and Carmine's scene *The Devil's Accountant*.
- **Stage 5:** Stan's plaque reads S. GAETANO, and the secret ending is live.
- **Left:** boss alt forms at stage 3: the alternate bosses in [Bosses](#bosses) (Big Lou, The Twins, Mama Gaetano) taking an act's boss seat some nights. Their portraits for stages 3–5 are in (`portrait.biglou`, `portrait.twins`, `portrait.mama`); their games are not built.

### Secret ending

At stage 5, Stan unfolds his name tag. He stakes the sucker for one game against the impostor at his own table, for the Havoc itself. Winning restores the casino to Opening Night (with a small memorial plaque that stays), and corruption starts again from 0. Gaetano, being what he is, starts over.

**As built (M5).** At stage 5, any night that ends with the house won (a Turn Back past Sal or a win at dawn) goes to *One More Game* first. Stan offers a stake of 20× the table minimum (the minimum is the house price ÷ 250, at least $100), not your money, for 8 hands of Sette e Mezzo against Gaetano, with no cheats. Finish ahead and the night ends as **Restoration**: corruption goes back to 0, and the sucker's name joins a plaque on the shrine (saved in the profile as `restorations`). Finish behind, or turn him down, and the night ends as it would have; your own winnings are safe either way. The tutorial never offers it.

**For now** the loop is the payoff. **Later** the ending should get something unique (an epilogue, a permanent change to the shrine, a new mode) while still letting the devil corrupt everything again.

## Character scenes

The first time you meet each character, a short scene plays: three to five click-through pages of narration and dialogue over the screen where you meet them. Content in `src/content/scenes.js`; the overlay in `src/ui/scene.js`.

| Scene | Plays on | Gives |
|-------|----------|-------|
| Frankie's Night | The tutorial map | Who Frankie is, the trailer, why the Havoc |
| Gaetano | The Shrine (or the tutorial's Offer) | The saint he's named after, what he knows about you, the offer of help |
| Stan | Stan's Bar | The folded tag, free water, the advice to walk out while ahead |
| Sal | His Act 1 table, or the Walk Out | Who he is, his rules, that he'll be at the door |
| Countess Valentina | Her Act 2 table | Her voided number, her opinion of Gaetano's opinions |
| Gaetano's Table | The dawn table | Sette e Mezzo as a family game, the charm he holds each hand |
| Carmine | Every Back Office visit | The long scene once, then one of four short ones (one needs Stage 1) |

- Scenes use the sucker's name, job, house and how they lost it.
- Seen scenes are saved in the profile. Title screen and Options: **Replay character scenes** plays each one again the first time you meet that character each night.
- Click, Enter or Space for the next page; Skip or Escape ends it.
- Art: the existing portraits. Scene art can come later.

## Gaetano's role in a run

| Moment | What he does |
|--------|--------------|
| 7:45 PM, the Shrine | Already waiting when the sucker lights a candle |
| 8 PM | Gaetano's Offer: pick 1 of 3 opening deals |
| Booths | Markers, Favors, Heat clearing |
| Velvet Ropes | Covers your shortfall, for a price |
| Encounters | Errands, tests, small talk that's never small |
| Heat 100 | Sends Carmine to deal with you in the Back Office (below) |
| Sal's Walk Out at the top mood | Takes over from Sal |
| Act 3 boss | Sette e Mezzo at his private table |
| Dawn | Collects. Comments on the night |

### Gaetano's Offer (sample pool)

Three are drawn each run. The Family branch adds a fourth.

| Offer | Effect |
|-------|--------|
| A Little Something | +$5,000 marker at 0% vig for Act 1 |
| My Lucky Ring | Random rare charm; +10 Heat |
| Introductions | First High Roller table's reward is Legendary |
| Old Friend's Shoe | 3 random Shoe Cards |
| The Wheel Remembers | 2 Magnets on a number of your choice |
| A Clean Slate | Remove your archetype's drawback for this run; lose $2,000 |
| Trust Me | Swap your starting bankroll for a random amount between $5,000 and $20,000 |
| On the House | 3 free drinks |

### Respect

Gaetano's opinion, carried across runs. He remembers every sucker.

| Respect | Unlocks |
|---------|---------|
| 10 | A note tucked behind a shrine candle, addressed to nobody in particular |
| 25 | Family branch of the Black Book |
| 40 | Made items appear in shops |
| 50 | Gaetano's Nephew (archetype) |

The story beats that used to sit at higher Respect now come from corruption stages.

## The Back Office (Heat 100)

When Heat hits 100, security doesn't throw you out. You're dragged to a back office to face **Carmine**, Gaetano's enforcer. Gaetano himself stays out of it. Mechanics in [02](02-run-structure.md) and [07](07-more-games.md).

**Spoiler guard:** a new player can hit Heat 100 on their third run, long before the reveal should land. So Carmine and his game change with corruption:

| Corruption | Carmine | His game is called |
|------------|---------|--------------------|
| 0–1 | A mob boss behind a desk. Cigar, ledger, two large men by the door | Three Card Poker |
| 2–3 | Same desk, but the room is too warm and his shadow is wrong | Three Card Poker |
| 4–5 | A full devil. The desk is on fire | A new name, to be chosen (Between the Horns went with In-Between to Sal) |

## Former players

Past suckers show up now and then as regulars: on the next stool at the Bar, at the slot beside you, in line at the cage. What they say depends on how their night ended. They're built from your run history, so the names are ones you played.

| Their ending | Sample line |
|--------------|-------------|
| Busted | "I may live under a bridge now, but my big break is coming up any day." |
| Cut Off by Sal | "I had it. I was at the door. I could see the parking lot." |
| Collected | (staring at nothing) "He said it was a loan. It's always a loan." |
| Scrammed | "Got the house back. Bought a boat. Came back to win a bigger boat." |
| Home Again | "Beat him at his own table. Don't know why I came back." |

- About one appearance per act, at Bar, Slots or Encounter nodes.
- Usually just a line. Sometimes a small tip or a trade.
- Their name, archetype and ending come from the profile's run history.

**As built (M4).** The profile keeps the last 20 suckers. Each night picks from them: at most one appearance an act, each sucker once a night. Chances: 60% at the Bar, 40% at a slot bank (a plaque at the next machine), plus the Familiar Face encounter. Lines only, by ending (`former.*` in `src/content/lines.js`). Tips and trades wait.

## Repeat Offenders (post-MVP)

Repeat Offenders are a separate feature from former-player cameos: special, hand-written suckers you can play again.

- **Rare.** They appear at the shrine as an occasional alternative to a random sucker. Not every run.
- **Authored.** Each matches an archetype with a small twist and a story that moves forward ("Won back the trailer. Bought a ranch house. Lost the ranch house.").
- **The tutorial sucker is the first one.** After a few runs they come back, having blown their winnings.
- Not in the first version.

## Endings

| Ending | Trigger |
|--------|---------|
| Home Again | Beat Gaetano's table at dawn with the house price |
| Scrammed | Get past Sal's Walk Out |
| Cut Off | Fail Sal's Walk Out |
| Collected | Can't cover markers at dawn |
| Busted | Ran out of money |
| Restoration | Secret ending (stage 5) |

Each ending has a short illustrated card with the sucker's name and story, and a line from Gaetano, or from Stan if the sucker took his advice.

## Bosses

Each boss's rule can change from night to night ([02](02-run-structure.md#boss-twists)). The table lists the original rules.

| Boss | Act | Personality | Mechanic |
|------|-----|-------------|----------|
| Sal, the Pit Boss | 1 + Walk Out | Sweaty, suspicious, has seen it all | Act 1: blackjack, reshuffles every hand, hits soft 17. Exit: the Walk Out, In-Between at the door ([02](02-run-structure.md)) |
| Countess Valentina | 2 | European aristocrat, possibly fake | Roulette. Each spin she voids one pocket (shown before betting) |
| Big Lou | 2 (alt) | Whale who plays the slots for fun | Slots race: beat his total over 20 pulls |
| The Twins | 2 (alt) | Identical dealers, one honest | Blackjack with two dealers; guess which one deals |
| Gaetano | 3 | Calm, generous, ruthless at cards | Sette e Mezzo. Steals one rig effect per round unless Respect is high |
| Mama Gaetano | 3 (alt) | His "mother". Worse | Sette e Mezzo with a deck she brought from home |
| The Chairman | 4 | The Havoc's human owner, losing his grip | Rotates games every 3 rounds. At stage 4+ Gaetano sits in his chair |

## Encounters (sample pool)

Short text events with 2–4 choices. Many offer items, cash, Heat changes, or Respect.

| Encounter | Gist |
|-----------|------|
| The Bachelor Party | Ten drunk groomsmen want you to bet for them. Win: cash and a friend. Lose: they blame you |
| The Lucky Old Lady | She lets you rub her lucky troll doll. Or buy it |
| Bathroom Card Mechanic | A man in a stall sells marked cards. Shoe Cards with Cheat tags, cheap |
| Stan With a Towel | Act 3 restroom. A towel and a piece of advice that turns out to be right |
| The Lounge Singer | Request a song: drinks, Heat drop, or a tip about a hot table |
| Security Sweep | Pay, bluff, or ditch a Cheat item |
| The ATM | Withdraw from your overdraft. Fee is ridiculous |
| Gaetano's Errand | Carry a bag to the parking garage. Don't look inside |
| The Elvis Impersonator | Wants to marry you. Or bet against you. Or both |
| A Call from Home | Someone who loves the sucker knows where they are. Hang up, or listen |
| The Fortune Teller Machine | Pay $50 to reveal the croupier bias at every roulette table this act |
| Buffet Line | Free food. +1 drink slot this act |
| The Whale's Wife | Asks you to lose a hand to her husband on purpose |
| Lost Chip | A $5,000 chip on the floor. Pocket it (Heat) or return it (Respect) |
| The Pawn Shop | Pawn a charm for cash, or buy something odd |
| The Wedding Chapel | Gamble on love: a random Legendary or a random curse |
| Rooftop | Gaetano shows you the city. Big risk, big reward |
| A Familiar Face | A former player (see above) |

Encounters scale by act and by corruption stage; later stages add infernal variants.

## Writing guidelines

- Short. Most encounter text fits in 2–3 sentences.
- The sucker never speaks in full lines; choices are short actions ("Take the bag", "Walk away").
- Gaetano gets the best lines. Use them sparingly. Stan says less, and means it.
- Jokes come from situations. One pun per act, maximum.
- Gambling is the joke, never the gambler's family.
- Handle the saint with care. San Gaetano is a real figure people pray to, so the villain is an impostor and the real saint stays kind.
