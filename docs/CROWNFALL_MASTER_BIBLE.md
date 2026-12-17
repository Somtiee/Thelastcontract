# THE LAST CONTRACT: CROWNFALL — MASTER BIBLE

**FIVE CONTRACTS. ONE CITY. NO INNOCENT DECISIONS.**

Version 1.3 · Written 17 Dec 2026 · Revised 17 Dec 2026 (consistency pass; execution library; audit fixes)

Companion files: `docs/CROWNFALL_EXECUTION_PROMPTS.md` (the 12 build prompts), `docs/CROWNFALL_PROMPT_INDEX.md` (order and status), `docs/HANDOFF.md` (live build status, created by Prompt 01), `docs/ASSET_LEDGER.md` (asset provenance). · Status: **CANON**. This is the single source of truth. Every execution prompt, every line of dialogue, every lore page and every asset follows this document. If something here conflicts with a later idea, change this file first and then build the idea.

Labels used in this document:
- **[ASSUMPTION]**: something we assume but have not checked. Check it before relying on it.
- **[UNRESOLVED]**: a decision still open, with a recommended default.
- **[VERIFIED]**: confirmed from an official OpenGame source (see §0.1).
- **[CUT-LINE]**: the first thing to drop if the schedule slips.

---

## 0. Jam reality and compliance (read first)

### 0.1 Where the rules came from
On 17 Dec 2026 the official pages were read **live**: https://opengame.io/rules (last updated 15 Dec 2026, which governs if it and the jam page disagree), https://opengame.io/jam, https://docs.opengame.io/reference/limits (limits file version 2026-10), https://opengame.io/create?guide=advanced, https://opengame.io/for-agents.md, https://docs.opengame.io/llms.txt and the Three.js SDK and troubleshooting docs. Facts from OpenGame's npm skills package (`@opengamehq/skills` 1.12.2) are used only where the live pages are silent. Where the two disagreed (the age rule), the live rules page wins. The rules version on screen when you submit is recorded with your entry.

### 0.2 Deadline (hard constraint)

| | |
|---|---|
| Jam kickoff | 17 Nov 2026, 9:00 PM PT (= 18 Nov, 06:00 WAT) [VERIFIED live] |
| Entries close | **Fri 18 Dec 2026, 11:59 PM PT** [VERIFIED] |
| PT offset in December | PST = UTC−8 (no daylight saving) |
| In UTC | Sat 19 Dec 2026, 07:59 UTC |
| **In Nigeria (WAT, UTC+1, no DST)** | **Sat 19 Dec 2026, 08:59 AM WAT** |
| Time left when this was written | ~42 hours (written Thu 17 Dec, 15:00 WAT) |

What happens at the close [VERIFIED, rules §02 and §09]: OpenGame's server clock is official. **An update counts if its deploy *started* before 11:59 PM PT.** It may then finish uploading, pass review and go live within the 24 hours after the close, and that version is the one judged. If no on-time deploy goes live within those 24 hours, the version live at the close is judged. An entry with no published version is not judged, and a private preview is not an entry. Entries can be replaced as often as you like before the close, and each replacement goes through review again. **Publish early, then update.** Review takes an unknown amount of time, so the **first approved deploy** is due **Fri 18 Dec, 19:00 WAT**, with publication as soon as review passes (target 21:00, **hard latest Sat 00:00 WAT**). Every later build improves a game that is already entered. The last update deploy should start by **Sat 07:00 WAT** (hard latest start **08:30 WAT**, leaving a margin before 08:59).

Other limits [VERIFIED, limits page]: **5 deploys** per account in any rolling 24 hours; **5 submissions per UTC day** (counting reviews that deploys start); **10 bot playtest runs per 24 hours**; 30 deploys an hour; 3 upload attempts per deploy; a private preview link lasts 1 day. Always run `opengame check . --build --json` locally first. Each person has **2 jam entries**, and a deploy of a new game uses one.

### 0.3 Compliance checklist

| # | Rule | Source | How we comply |
|---|---|---|---|
| C1 | Individual creators only, no teams | VERIFIED | Sole entrant. AI tools are allowed and are disclosed in "Models used". |
| C2 | Age: **13 or older; under-18 entrants need a parent or guardian to read and agree to the rules and terms first.** One OpenGame account of your own. Not open in sanctioned regions (rules §04). | VERIFIED live | The creator confirms their own eligibility. The agent never asks for their age. (An older skill file said 18+; the live rules page governs.) |
| C3 | The game must be made during the jam (after 18 Nov). Earlier libraries and boilerplate are fine; an earlier prototype of this game is not. | VERIFIED | The repo starts empty on 17 Dec 2026, so git history proves it. |
| C4 | Any engine with a static web export | VERIFIED | Three.js + Vite static build. |
| C5 | Runs in a desktop browser with nothing to install, and **responds to resize** | VERIFIED | Resize handler on renderer, camera and UI. Tested at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 (the sizes the checker uses). |
| C6 | Mouse and keyboard play | brief / VERIFIED (desktop) | Full M+KB design (§10.6). Gamepad is optional. |
| C7 | No account, sign-in or email wall | VERIFIED | None. Saves go to localStorage. |
| C8 | No payments, tips, donations, crypto, wallets, tokens, ads, ad pixels or session recording | VERIFIED | None. No third-party analytics at all. |
| C9 | The first frame draws **offline** (review runs without internet) | VERIFIED | All fonts, images and audio are self-hosted in the bundle. No CDN. No runtime AI calls. |
| C10 | No iframing other sites, posting forms or opening popups. External links go through `og.openLink`. | VERIFIED | Credits are plain text with no outbound links (or `og.openLink` if we add any). |
| C11 | We own or licence every asset (art, audio, models, fonts, code) | VERIFIED | Asset ledger `docs/ASSET_LEDGER.md`: every file gets source, licence and tool. Only OFL fonts, CC0 assets or assets we generated. |
| C12 | Complete, playable game; not a mod or decomp | VERIFIED | `opengame.json` has `kind: game`. Full campaign with endings. |
| C13 | Hard limits: 4 GiB zipped, 5 GiB unpacked, 1 GiB per file, 25,000 files, compression ratio ≤ 200:1; no native programs or installers; `.heic`, `.heif`, `.jxl`, `.psd` and KTX1 ETC/PVRTC textures fail packaging. | VERIFIED live | Target: under 120 MiB and 400 files; KTX2 only. |
| C14 | Warnings, not refusals: more than 50 MiB downloaded before the first playable frame; time to playable over 10 s (measured from page load to `og.ready()`, menu time included); peak memory over 1.2 GiB in a three-minute run; median FPS under 45 at 1080p on a known GPU; not filling all five window sizes. Hard: **a first frame within 30 s.** | VERIFIED live | Our targets are stricter (§12). |
| C15 | `index.html` at the root of the build output | VERIFIED | Vite `dist/index.html`. |
| C16 | No API keys in the bundle | VERIFIED | Generation happens offline. Keys live only in an untracked local `.env.local` (the advanced guide's convention; `.env*` is git-ignored). **The source repository is public by the creator's choice**, so nothing secret may ever be committed: no keys, no private emails, no unreleased third-party assets. The secret scan in `npm run verify` covers the git diff as well as `dist/`. |
| C17 | Saves in localStorage/IndexedDB under a fixed key with no build ID in it | VERIFIED | `crownfall.save.v1`. |
| C18 | Sponsor tracks are *earned*: you list a sponsor's model under "Models used" and give the email of the sponsor account you used. **Meshy's track also requires an X post** (a video of the game and the Meshy workflow, tagging @MeshyAI). | VERIFIED | We only claim a sponsor if we actually used it (§9.6). The creator posts and gives the details; the agent never does. |
| C19 | Judging criteria: **creativity & originality, depth, fun, performance, visual fidelity**, equally weighted | VERIFIED | §1.3 maps each one to features. |
| C20 | Genre track: one per entry | VERIFIED | Choose the RPG track (the creator confirms the exact track name from `opengame jams --json`). |
| C21 | Wording: no realistic weapon instructions, no graphic violence | brief | All enemies are machines. The action is "resonance" energy. Nothing graphic (§8.4). |
| C22 | Automated review plays the game: a **bot playtest (20 s)** "gets past your menu and plays with the controls", then an **AI agent playtest (1 min)** "judges its depth and effort". Content, declared engine, originality and IP must pass at review. "A complete game … cohesive, polished … not one-shot generations." | VERIFIED live | Title: Enter or a click on New Game starts play immediately (no difficulty screen; difficulty lives in Settings). **Wraith is under player control within 5 s of New Game.** The first minute shows traversal, an ability, a short fight and a story hook (§5.3). |
| C23 | Page metadata: title 3–40 characters; tagline ≤ 140; description 40–1,000. Media: banner 16:9 (1920×1080 to 3840×2160, ≤ 12 MB, 3.4% top/bottom safe area); share image 1200×630; up to 10 gallery images; up to 4 gallery videos of **5–60 s**, 16:9, ≥ 1080p, ≥ 24 fps, ≤ 100 MB, title cards ≤ 25% of the running time. | VERIFIED live | "The Last Contract: Crownfall" is 28 characters. Media made in Prompts 11 and 12. |
| C24 | The OpenGame SDK: call `og.ready()` after the first frame the player can control; follow `og.onPause` and `og.audio.onHostMute`; `og.init()` handshake is 4 s. | VERIFIED live (Three.js SDK doc) | `@opengamehq/sdk` added in Prompt 01, never blocking the first frame. `og.ready()` is sent when the title menu first accepts input. Host pause stops the simulation; host mute silences the master bus. |

---

## 1. Final game vision

### 1.1 One-sentence pitch
A third-person neo-noir action RPG set in a rain-drenched megacity. A legendary operative who was declared dead receives five contracts, each a person who holds a piece of a buried conspiracy. How he settles each one decides who rules the city. The sixth name on the list is his own.

### 1.2 Experience pillars
1. **Every contract is a person, not a target.** Each contract is settled through a conversation and a choice: *Deliver* (to the Directorate), *Surrender* (to the Dominion) or *Shelter* (protect them and keep their testimony for the city). Nobody on the list is killed by the player.
2. **Movement is the joy.** Dashing, vaulting and gliding across wet neon rooftops must feel good within the first 10 seconds.
3. **Short, sharp, stylish action.** Resonance combat against machine enforcers: readable tells, a parry, a big pulse. Encounters last 30–90 seconds.
4. **The city remembers.** Faction reputation and public trust visibly change the districts (lights, crowds, banners, patrol density).
5. **A real book.** *The Veyra Archives* is a finished piece of fiction you can read from the title screen.

### 1.3 How this targets the judging criteria
| Criterion | Our answer |
|---|---|
| Creativity & originality | Three-way contract resolution; a hit list that turns out to be about you; an in-game literary book. |
| Depth | 3 reputations, 6 relationships, a 9-node ability tree, 5 contracts × 3 outcomes, 3 endings plus epilogue variations. |
| Fun | Responsive traversal, parry-and-pulse combat, puzzles that use your abilities, choices that pay off. |
| Performance | Tight budgets (§12), instancing, title screen in under 3 s. |
| Visual fidelity | A controlled neo-noir grade, rain, wet reflections, a colour key for each district, editorial UI. |

### 1.4 Target experience length
First playthrough: **15–20 minutes**. Prologue 2 min, five contracts at ~2.5–3.5 min each, finale 3 min. A replay to reach another ending takes ~12 min with skip-seen-dialogue.

---

## 2. Canon timeline and world history

All dates use the Veyran Civic Calendar (VC). The present day is **VC 214**.

| Year | Event |
|---|---|
| VC 0 | Veyra is founded as a free port on the delta of the river Sel. Three settlements grow together: the trading quay (later **Old Veyra**), the tunnels under the old aqueducts (later **the Underline**) and the hill of the assay houses (later the **Glass District**). |
| VC 0–150 | The Charter of Three Lamps: each district elects a Lamp-Warden, and the three govern together. Veyra prospers and grows vertical. |
| VC 151 | **The Drowning Year.** A storm surge floods Old Veyra and the Underline. The Glass District, on high ground, survives intact. The Lamp councils collapse, and the Glass District's finance houses form the **Civic Directorate** to "coordinate recovery". |
| VC 152–180 | The Directorate centralises power. Old Veyra is rebuilt cheaply and late. The Underline is never fully drained, and an economy of smugglers, pump-crews and night markets grows there. |
| VC 183 | The Directorate founds the **Night Division**, a small elite unit for "continuity operations" in districts it cannot police openly. |
| VC 189 | **Lucien Vale**, a pump-crew boss's son, unites the Underline crews into **the Dominion**. It runs pumps, clinics and power where the Directorate does not, and charges for it in loyalty. |
| VC 196 | **Wraith** (birth name withheld in canon; see §4.1) is recruited into the Night Division at 19. **Mara Voss** is his handler. **Nera Quill** becomes his field partner in VC 199. |
| VC 204 | Systems architect **Dr. Sera Venn** designs **Crownfall**: a distributed resilience grid that lets each district run its own power, water and comms if central government fails, so that no future Drowning Year can collapse the city again. Its central concept: *a crown with no single head.* |
| VC 207 | The Directorate secretly amends Crownfall and adds the **Crown Key**, a single master override that lets whoever holds it take control of every district system and every civic camera. Sera objects and is reassigned. |
| VC 209 | **The Emergency Continuity Charter** is drafted. Minister **Anika Rusk** signs it into law. It allows the Crown Key to be activated during a "declared civic emergency". The Night Division provides the operational framework. **Wraith, as its senior field officer, signs the operational approval**, believing the key is a sealed disaster-only failsafe. |
| VC 211, night of 3 Frost | **The Night of Glass.** A wave of unrest across Old Veyra. The Glass District's smart façades turn black and opaque in lockdown, which gives the night its name. The Crown Key is activated. Old Veyra's power is cut for three days. The canon toll is 37 people lost, mostly to the blackout's cold and to the collapse of the overloaded Sel footbridge (never shown, only reported). |
| Truth, revealed in the game | The unrest was **manufactured**. Rusk's office used Mara Voss's Night Division channels to pay Dominion crews, through a deal Lucien Vale accepted, to start riots. The emergency would justify activating the Crown Key, and a follow-up "ratification" would make the key's authority permanent. Lucien took the payment to win Underline autonomy, and he believed the riots would stay small. |
| VC 211, 4 Frost | Wraith finds out during the operation. He refuses to sign the **Ratification Order**, the document that would make the Crown Key permanent and unaccountable. Without the field officer's countersignature, the order is invalid under the Charter's own clause 14. Wraith **steals the Key's physical authorisation core (the "Crown Shard")** and disappears. |
| VC 211, 9 Frost | Mara Voss declares Wraith **dead**: "lost in the Sel collapse". The Directorate blames the Night of Glass on "Dominion insurgents" and a "rogue operative". The cover-up names Wraith's signature on the original framework as proof that he was the architect of the disaster. |
| VC 211 | Nera Quill is told Wraith sold the city out and died. She finds the VC 209 approval bearing his signature. She leaves the Night Division and vanishes. |
| VC 211–214 | Journalist **Ivo Sen** investigates the Night of Glass and is discredited. The Crown Key sits half-active: the Directorate can use its surveillance but not its full override without the Shard. The Dominion grows stronger in the vacuum. |
| **VC 214, 1 Thaw** | **The game begins.** An anonymous sender calling itself **HOLLOW** sends Wraith five dossiers, *the Hollow List*, and a single line: *"Finish what you signed."* In the same week, Mara and Lucien both learn Wraith is alive, and both make him an offer. |

### 2.1 Core facts (never contradict)
- Wraith **signed the operational approval (VC 209)** and **refused the Ratification Order (VC 211)**. He is complicit and he is also the reason the coup failed. Both are true.
- The **Crown Shard** has been in Wraith's possession, hidden, for three years. He has never used it. (The player learns this in Contract 005. Before that, Wraith's dialogue avoids the subject; that is foreshadowing.)
- Nobody on the Hollow List is assassinated. "Contract" in Veyra's underworld slang means *a person to be brought in*. What Wraith "brings in", and to whom, is the choice.
- Nera Quill is HOLLOW. She did not know until Contract 005 that Wraith refused the Ratification.
- There is no magic. "Resonance" is a fictional technology: Night Division operatives wear **Resonance harnesses**, kinetic-sonic field emitters that are the reason for every ability.

---

## 3. Factions and places

### 3.1 The Directorate
- **What they claim:** order, safety, continuity. "Never another Drowning Year."
- **What's true:** most of its people (clerks, engineers, Wardens' maintenance crews) are decent. Its leadership has turned emergency powers into a way of life.
- **Symbols:** a white circle crossed by a horizontal line ("the Horizon"). Colours: glacier white, steel blue, cyan light.
- **Presence in the game:** **Warden** drones and frames (enemy units); checkpoint gates; broadcast screens.
- **Voice:** calm, procedural, euphemistic ("civic stabilisation", "continuity event").

### 3.2 The Dominion
- **What they claim:** we look after our own when no one else will.
- **What's true:** they keep the Underline alive with pumps, clinics and power, and they charge for it in dependence and silence. They took Directorate money to start the Night of Glass.
- **Symbols:** an open hand holding a flame, gold on oxblood. Colours: crimson, magenta neon, amber.
- **Presence in the game:** **Hounds**, Warden frames stolen and repainted red with crude rewiring, which fight more erratically. Dominion "Stewards" (non-combat NPCs) run the night markets.
- **Voice:** warm, familial, transactional ("we take care of debts, friend").

### 3.3 The Night Division
A Directorate special unit that is now a shell. Officially "restructured" after VC 211. Mara Voss still commands what remains. Its operatives wear Resonance harnesses. Its symbol is a crescent eclipsing a line.

### 3.4 The people of Veyra (Public Trust)
There is no faction, only neighbourhoods: Old Veyra's tenants' councils, pump-crews who want out of the Dominion, the Lamp-Warden revival movement (murals of three lamps). They are the third path.

### 3.5 Districts
| District | Identity | Colour key | Signature spaces |
|---|---|---|---|
| **Glass District** | Power, money, surveillance. Mirrored towers, sky-bridges, clean rain. | Cold cyan #7FD8FF, white #EAF4FF, steel #1B2A3A | The Meridian Ministry atrium, sky-bridge, the Night Division rooftop hangar |
| **The Underline** | Dominion territory: flooded tunnels turned into night markets, neon over water. | Magenta #FF3D8B, crimson #B0123A, amber #FFB547 on black-violet #120A14 | Velvet Lock club (Lucien's court), the pump cathedral, canal markets |
| **Old Veyra** | Neglected, human, resilient. Tenements, laundry lines, shrine-lamps, broken trams. | Sodium orange #FF9A3C, verdigris teal #2F8F83, brick #4A2A22 | Sel footbridge memorial, Sera's flooded archive, Ivo's printworks |
| **Crownfall Spire** (finale) | The old Lamp Tower, where the three districts meet; Crownfall's core sits inside it. | Bone white #F3EEE4, gold #D8B25A, deep night blue #0B1020 | Spiral stair, the Crown Chamber |

---

## 4. Characters

Every character has a **voice signature**: a rhythm, vocabulary and verbal tic that the writing must keep.

### 4.1 WRAITH (player character)
- **Age 37.** Former senior field officer of the Night Division. Declared dead three years ago. Real name **withheld throughout the game and book**. Nera calls him only "you", until the finale where she says it, and the audio ducks out (a deliberate stylistic choice).
- **Look:** tall, lean; a long charcoal coat with a high collar; Resonance harness lines glowing faint white-blue along the spine and forearms; a half-mask visor that slides down in combat. His silhouette must read from 50 m: coat, collar and the glowing spine line.
- **Personality:** composed, intelligent, dry; charisma that comes from economy. Sarcasm as armour. He hates speeches. He doesn't lie, but he leaves things out, and the leaving-out is the story.
- **Voice signature:** short declaratives. He answers questions with questions when cornered. His dry humour lands on the last word. Never more than two sentences unless the subject is Nera.
  - *"Everyone in this city wants to save it. That's the problem."*
  - *"I've been dead three years. It's mostly paperwork."*
- **Arc:** from "I walked away clean" to owning that he signed the thing that broke the city, and choosing what that obliges him to do.
- **Foreshadowing beats:** he deflects when the VC 209 framework comes up (C001, C004). A scar on his signing hand is visible in his portrait. He knows Spire codes he shouldn't (C003 environmental puzzle). Mara: "You always did read the fine print *after*."

### 4.2 NERA QUILL / HOLLOW
- **Age 35.** Wraith's former partner. Night Division signal and infiltration specialist. Believes Wraith designed the Night of Glass.
- **Look:** a close-cropped silver-dyed undercut; a battered grey Night Division flight jacket with the insignia cut off; a single brass lamp pendant (a Lamp-Warden revival symbol). As HOLLOW she is only a voice: a granular, pitch-shifted radio voice, and a glyph of an empty circle.
- **Personality:** precise, wounded, morally relentless; funny when she forgets to be angry.
- **Voice signature as HOLLOW:** clipped, archival, third person: *"Contract 002. The Kingmaker. He will offer you the city. Ask him what it cost."* **As Nera:** warmer and faster, sentences that run on when she is emotional, and she still finishes Wraith's sentences.
- **What she wants:** the truth made public, and Wraith either redeemed or exposed. She has an "Account" (Subject 006's dossier) ready to publish to every screen in Veyra if he fails.
- **Clue trail:** HOLLOW's briefings reuse Night Division radio phrasing ("clear and quiet"). C003: Ivo mentions "a woman with a lamp pendant" who funded him. C005: Mara says "Quill never accepted your death." The radio glyph is the same empty circle Nera carved into their old locker (shown in the prologue).

### 4.3 CONTRACT 001 — THE ARCHITECT: Dr. Sera Venn
- **Age 58.** Designer of Crownfall. Hiding in the flooded basement archive of the old Civic Records Hall in Old Veyra, guarded by tenants who owe her for fixing their power.
- **Look:** small, grey braids; oversized engineer's coat covered in hand-written tags; reading glasses on a chain; hands always holding a tool.
- **Personality:** brilliant, impatient, guilt-ridden, wry. She speaks of Crownfall like a child that was kidnapped.
- **Voice signature:** precise technical metaphors, sudden tenderness, corrects people mid-sentence. *"It was a crown with no head. They gave it one. That's not an upgrade, that's a guillotine turned upside down."*
- **Knows:** what Crownfall was designed for; that the Crown Key exists; that the Key is incomplete without its authorisation core ("someone walked out with the heart of it").
- **Revelation:** the Night of Glass activation logs show the Key was triggered **before** the riots started, so the emergency was pre-planned.

### 4.4 CONTRACT 002 — THE KINGMAKER: Lucien Vale
- **Age 46.** Leader of the Dominion. Holds court in the Velvet Lock, a drained canal lock turned into a jazz club.
- **Look:** immaculate oxblood three-piece suit; open collar; rings shaped like little hands; a cane he doesn't need. Warm brown eyes. Smiles too long.
- **Personality:** charismatic, genuinely protective of his people, and utterly transactional. He believes power must be held by someone who loves the city, and he believes that's him.
- **Voice signature:** long, warm, musical sentences; calls everyone "friend"; tells parables. *"The Directorate builds walls and calls them order. I build pumps, friend, and I keep the water out of children's beds. Tell me which of us the city should fear."*
- **Offer to Wraith:** become his "Right Hand", with influence over the whole city once the Directorate falls.
- **Revelation:** he admits the Dominion took Directorate money to start the VC 211 unrest. He thought it would be a show. "Thirty-seven people taught me what a show costs." He has a **ledger of payments** that implicates Rusk's office.

### 4.5 CONTRACT 003 — THE WITNESS: Ivo Sen
- **Age 41.** Investigative journalist, disgraced, now running an illegal printworks under a laundromat in Old Veyra. Has been hunted by both factions.
- **Look:** thin, jittery; a reporter's vest full of film canisters; a camera on his chest; ink-stained fingers; a cheap umbrella fixed with tape.
- **Personality:** paranoid, funny, brave in short bursts, morally serious. Talks too fast. Believes in paper because "paper can't be overwritten from a ministry".
- **Voice signature:** run-on sentences, self-interruptions, journalistic attribution ("according to—well, according to me, which nobody believes"). *"I've been right for three years and it's done wonders for my career."*
- **Knows:** he has **photographs from the Sel footbridge** that show Night Division uniforms directing crowds *toward* the barricade, and a witness list. He has received money from an anonymous backer ("a woman with a lamp pendant").
- **Revelation:** one photo shows Wraith on the night, **pulling people away** from the bridge, against orders. The first evidence that Wraith tried to stop it.

### 4.6 CONTRACT 004 — THE MINISTER: Anika Rusk
- **Age 54.** Minister for Civic Continuity. Signed the Emergency Continuity Charter. Faces a closed-door inquiry she has arranged to fail.
- **Look:** sharp grey bob; ivory high-necked suit; a Directorate Horizon pin; tired eyes; perfectly still hands.
- **Personality:** cold, controlled, believes in the state more than in people. Not a monster: she sincerely thinks the Crown Key would prevent another Drowning Year. She is also covering for herself.
- **Voice signature:** formal, subordinate clauses, legalese as a shield, never says "I", always "the office". *"The office acted within the Charter. That the Charter was insufficient is a matter for historians."*
- **Revelation:** she shows Wraith the VC 209 framework with **his signature**, and the Ratification Order **missing his countersignature**. "Your signature started it. Your refusal is the only reason it isn't finished. Which man are you today?" This is the first time the player sees Wraith's complicity in writing.

### 4.7 CONTRACT 005 — THE HANDLER: Mara Voss
- **Age 52.** Commander of the remnant Night Division. She declared Wraith dead. Mentor, almost a parent, and the person who ran the payments channel.
- **Look:** tall; a long military greatcoat in midnight blue; a cybernetic left eye with a soft amber ring; grey-black hair tied tight. She moves like someone who used to fight.
- **Personality:** loyal to the institution, haunted, the most sympathetic antagonist. She believes she protected Wraith by declaring him dead (otherwise he would have been "disappeared" for real).
- **Voice signature:** short military clauses, old in-jokes, sudden silences. Calls him "Kid" once, at the worst moment. *"I didn't bury you. I hid you. There's a difference, and it's the only good thing I did that year."*
- **Offer:** come back, become Director of a "reformed" Night Division, and use the Shard to *finish Crownfall properly*: stability under a better hand.
- **Revelation:** Mara confirms she ran the channel on Rusk's orders, that she declared him dead to save him, and that **Nera Quill never believed he was dead**. She knows Wraith still has the Shard. She asks for it.

### 4.8 Supporting cast (minimal)
- **Tamsin Oyelaran**, Old Veyra tenants' council speaker. Delivers Public Trust beats and the Free City epilogue.
- **"Ledger"**, Lucien's deadpan Dominion accountant. Exposition in the Underline.
- **The Broadcast**, the Directorate announcer's voice (synthetic, cheerful, sinister).
- **Warden units** do not speak; they emit tonal "procedure chimes".

---

## 5. Narrative structure and contract-by-contract design

### 5.1 The contract resolution system
Each contract ends in one of three **Resolutions**, chosen in the final conversation:

| Resolution | What it means | Effect |
|---|---|---|
| **DELIVER** | Hand the person and their evidence to the Directorate (Mara's network). | Directorate +2, Public −1, relationship with the person −1 to −2 |
| **SURRENDER** | Give them and their evidence to the Dominion (Lucien's Stewards). | Dominion +2, Public −1, relationship −1 to −2 |
| **SHELTER** | Hide them with Old Veyra's councils and keep their testimony for the public. | Public +2, both factions −1, relationship +2, **rel.nera +1** (HOLLOW is watching). **Grants Testimony.** |

Exceptions: in Contract 002 the person *is* the Dominion's leader, and in 004 the person is a Directorate minister, so those contracts have custom options (below). **Every custom option is a variant of DELIVER, SURRENDER or SHELTER and is stored as that resolution:** Accept His Hand = SURRENDER; Deliver Him = DELIVER; Shelter the Ledger = SHELTER. In C004: Deliver to inquiry = DELIVER; Surrender = SURRENDER; Shelter the Order = SHELTER. Unless an option lists its own Public effect, it uses the table's: SHELTER Public +2, DELIVER or SURRENDER Public −1. **Every SHELTER, custom ones included, gives rel.nera +1.**

**Who receives:** DELIVER always means Mara Voss's Night Division network. SURRENDER always means the Dominion: Lucien in person if he is free, or his accountant **Ledger** if Lucien was delivered in C002. Each contract also has an **Insight** (✦) dialogue option that unlocks extra information or a better outcome. It appears if the player has **MIND II** *or* has found that option's linked clue (§5.10), so clue-hunters without MIND II are never locked out. Unless a contract says otherwise (C002 and C004 have custom effects), every SHELTER also gives rel.nera +1; DELIVER and SURRENDER leave rel.nera unchanged.

### 5.2 Hidden state (everything tracked)
```
rep.directorate   -10..+10  start 0
rep.dominion      -10..+10  start 0
rep.public        -10..+10  start 0
rel.sera, rel.lucien, rel.ivo, rel.rusk, rel.mara, rel.nera   -3..+3 start 0 (nera starts -2)
testimony[]       set of {sera_logs, lucien_ledger, ivo_photos, rusk_order, mara_confession}
clues[]           optional environmental clues (12 total, see §5.10)
resolutions{c1..c5}  DELIVER | SURRENDER | SHELTER | (custom)
shard_revealed    bool (set in C5)
```

### 5.3 PROLOGUE — "Dead Men Don't Get Mail" (≈2 min)
- **Location:** Old Veyra rooftops in rain; Wraith's hideout, a disused tram signal box.
- **Beats:**
  1. Cold open (≤ 4 s, skippable): rain and the HOLLOW voice: *"Six names. Five you'll recognise. Finish what you signed."* The line plays over the first gameplay frame, and **the player has control within 5 s of New Game** (rule C22).
  2. Wraith in the signal box. On the wall, an old locker door with an **empty-circle glyph** carved into it (foreshadowing Nera). The player is taught: look, move, interact (read the dossier).
  3. Movement tutorial across 3 rooftops: sprint, jump, **Phase Dash**, a ledge vault. (Order for the automated one-minute playtest: control at once, rooftops by 30 s, the first drone fight by about 60 s, the signal-box story beats after that. Tutorial hints are on-screen key prompts, never modal text boxes.)
  4. Two offers arrive on a rooftop broadcast screen: **Mara** (Directorate, a clean voice transmission) and **Lucien** (Dominion, a handwritten card delivered by a Steward with an umbrella). The player isn't asked to choose yet.
  5. First combat: two Warden drones on a patrol. Teaches **Pulse Strike** and **Aegis** parry.
  6. The Hollow List UI opens. Contract 001 is marked.

### 5.4 CONTRACT 001 — THE ARCHITECT (Old Veyra, ≈3 min)
- **Intro (HOLLOW):** *"Contract 001. Dr. Sera Venn. She built a crown with no head. Ask her who gave it one."*
- **Objective:** reach the flooded Civic Records Hall; get past the tenants' watch (non-hostile; use **Echo Sense** to find the service route, or talk your way in: an ordinary dialogue option with no ability gate); restore the pump power (an environmental puzzle: three valves, timed with Phase Dash); find Sera.
- **Encounter:** Warden drones arrive halfway, tracking Wraith's harness signature. A short fight in the flooded hall (shallow water, splashes, flickering lights).
- **Conversation highlights:**
  - Sera recognises Wraith from his voice. *"The ghost. You were on the approvals. Don't look at me like that, I read everything."* (First hint of complicity; Wraith deflects: *"I read less."*)
  - Explains Crownfall's original purpose.
  - **Revelation:** the activation logs show the Key fired **before** the unrest (03:12 vs 03:40).
  - ✦ Insight option (MIND II or clue 3, the tenant's diary): *"Who else knew the timing?"* → she names "a minister's continuity office", which leads to C004.
- **Decision:** DELIVER (Directorate wants her back to "finish" Crownfall) / SURRENDER (Lucien wants her to rewire the Underline grid) / SHELTER (tenants hide her; Testimony: `sera_logs`).
- **Consequence:** If SHELTER, Old Veyra's streetlights stay on in later visits (Sera repairs them). If DELIVER, Directorate checkpoints in Old Veyra double. If SURRENDER, red Dominion lanterns spread into Old Veyra.

### 5.5 CONTRACT 002 — THE KINGMAKER (The Underline, ≈3.5 min)
- **Intro (HOLLOW):** *"Contract 002. Lucien Vale. He will offer you the city. Ask him what it cost."*
- **Objective:** travel the canal market to the Velvet Lock. Hound units ambush near the pump cathedral; the attackers turn out to be **renegade Hounds a Directorate agent hijacked** (evidence on a defeated unit: the Horizon serial under red paint). Then a non-combat audience with Lucien.
- **Conversation highlights:**
  - Lucien's offer: become his Right Hand.
  - His parable of the pumps.
  - **Revelation:** he admits taking Directorate money for the VC 211 unrest. He has the **ledger**.
  - ✦ Insight option (MIND II or clue 5, the Horizon serial): *"Your Hounds were hijacked tonight. Someone in the Directorate wants you to blame me."* → Lucien trusts Wraith more (+1 rel).
- **Decision (custom):**
  - **ACCEPT HIS HAND** [= SURRENDER] (Dominion +3, rel.lucien +2, Directorate −2, Public −1; Lucien hands over a ledger *copy*, but it's edited to hide his own name. MIND reveals this.)
  - **DELIVER HIM** [= DELIVER] (bring him in to Mara: Directorate +3, Dominion −3, rel −3, Public −1; a short combat escape with his bodyguard Hounds; the ledger goes to the Directorate.)
  - **SHELTER (THE LEDGER, NOT THE MAN)** [= SHELTER] (persuade him to give the full original ledger to the public in exchange for amnesty for his crews; needs rel.lucien ≥ 1 **or** the Horizon-serial clue. Public +2, Dominion −1, rel.lucien +1, rel.nera +1, Testimony `lucien_ledger`.) If neither condition is met, this option shows locked with its requirement.
- **Consequence:** the Underline's crowds cheer, ignore or flee Wraith according to Dominion rep; Velvet Lock is open or closed in the finale route.

### 5.6 CONTRACT 003 — THE WITNESS (Old Veyra → Underline edge, ≈3 min)
- **Intro (HOLLOW):** *"Contract 003. Ivo Sen. He has kept the night on paper. Both of them want the paper. So does someone else."*
- **Objective:** Ivo's printworks has been raided. Follow his trail with **Echo Sense** (residual heat footprints and dropped film canisters: a 3-stop investigation), then a **rooftop chase**: Ivo flees across Old Veyra's laundry-line roofs (a traversal showcase with glide). Corner him at the Sel footbridge memorial.
- **Encounter:** a Directorate Warden squad and Dominion Hounds arrive at the same time and **fight each other** as well as you: a three-way skirmish.
- **Conversation highlights:**
  - Ivo is terrified, then furious: *"You. You were there."*
  - **Revelation:** the photographs show Night Division uniforms directing crowds *toward* the barricade, and Wraith pulling people *away*. Ivo: *"You were the only uniform going the wrong way."*
  - He mentions his backer: "a woman with a lamp pendant". (Nera clue.)
  - ✦ Insight option (MIND II or clue 3, the tenant's diary): notice the photo timestamp matches Sera's log (03:12). This binds the evidence together and records clue 8 if it wasn't already found.
- **Decision:** DELIVER / SURRENDER / SHELTER (Testimony `ivo_photos`).
- **Consequence:** if sheltered, Ivo's broadsheet appears pasted on walls across all districts (public posters you can read). If delivered or surrendered, posters of "the rogue operative" (Wraith) appear instead.

### 5.7 CONTRACT 004 — THE MINISTER (Glass District, ≈3.5 min)
- **Intro (HOLLOW):** *"Contract 004. Anika Rusk. She signed the law. Ask her who signed the rest."*
- **Objective:** infiltrate the Meridian Ministry during a storm. **Ghost path** (Shadow Step past Warden scans along the outer sky-bridge) or **Resonance path** (fight through the atrium: the biggest combat set piece, a Warden Sentinel mini-boss). Reach Rusk's office at the top.
- **Conversation highlights:**
  - Rusk is unafraid: *"The office expected you. The office expected you three years ago."*
  - **Revelation:** she puts the VC 209 framework on the desk, signed by Wraith. Then the Ratification Order: **his countersignature blank.**
  - Wraith's first unguarded line: *"I signed it because they told me it was a lock. I found out it was a key."*
  - ✦ Insight option (MIND II or clue 9, the Ministry memo): get her to admit the payments channel went through "continuity liaison", meaning Mara.
- **Decision (custom):**
  - **DELIVER (to her own inquiry, under guard)** [= DELIVER]: Directorate +2, rel.rusk +1, Public −1, the inquiry will bury it. Effectively she walks.
  - **SURRENDER (to the Dominion)** [= SURRENDER]: Dominion +3, Directorate −3, Public −1. The Dominion will use her as leverage.
  - **SHELTER (take her signed Order to the public)** [= SHELTER]: needs at least one prior Testimony, or the ✦ Insight option above, to convince her she's finished. Public +2, Directorate −2, rel.nera +1, Testimony `rusk_order`. She resigns live on the broadcast screens (a visible city change).
- **Consequence:** Glass District façades flicker between Directorate propaganda and Ivo's posters, depending on outcomes.

### 5.8 CONTRACT 005 — THE HANDLER (Night Division rooftop hangar, Glass District, ≈3 min)
- **Intro (HOLLOW, voice glitching, more personal):** *"Contract 005. Mara Voss. She put you in the ground. Ask her why you're still breathing."*
- **Objective:** climb the hangar tower (vertical traversal showcase). Mara waits on the landing deck in the rain. **A duel of harnesses**: Mara also wears a Resonance harness, and every strike lands on her **harness field**, a visible shell of light around her, never on her body. A stylised one-on-one with 2 phases. She parries and taunts. When the field is at 50% she lowers it herself: *"Enough. I didn't come here to win."*
- **Conversation highlights:**
  - Mara: she declared him dead to keep him alive.
  - **Revelation 1:** she ran the payment channel on Rusk's orders.
  - **Revelation 2:** *"You still have it, don't you? The Shard."* The player learns Wraith has carried the Crown Shard all along (`shard_revealed = true`). Wraith: *"I didn't steal it to use it. I stole it so nobody could."*
  - **Revelation 3:** *"Quill never accepted your death. She's been building something. A list."*
  - Offer: return, lead a "reformed" Night Division, finish Crownfall under good hands.
- **Decision:** DELIVER (Mara goes back to command and you agree to report: Directorate +2, rel.mara +2) / SURRENDER (give Mara to the Dominion: Dominion +2, rel.mara −3) / SHELTER (Mara gives a recorded confession for the public: Public +2, Directorate −2, Testimony `mara_confession`; needs rel.mara ≥ 0 **or** 2+ Testimonies).
- **Transition:** the sixth dossier arrives on Wraith's display as the rain stops.

### 5.9 CONTRACT 006 — SUBJECT 006: WRAITH (Crownfall Spire, ≈3 min)
- **Reveal moment:** the Hollow List UI shows a new card that slides in, and its portrait is Wraith's own. *"Contract 006. Subject: Wraith. Charge: Crownfall. Status: unfinished."* Then a single coordinate: the Spire.
- **Objective:** ascend the Spire. Whichever faction has the **lowest** rep sends forces to stop Wraith; both send forces if both are ≤ 0. Final combat runs up the spiral (escalating waves, finishing with a Warden Sentinel or a Hound Alpha).
- **The Crown Chamber:** Nera waits by the Crownfall core, which is dormant and needs the Shard.
- **Conversation (the emotional climax):**
  - Nera reveals herself as HOLLOW. *"Five people who knew pieces. I needed you to hear all of them before you heard me."*
  - She has Subject 006's dossier: Wraith's signature, ready to broadcast. *"I thought you built it. Then Ivo showed me a photograph of you going the wrong way."*
  - Wraith owns it: *"I signed it. I'd sign it again if they'd told me the truth, and they didn't, and I still signed it. That's mine."*
  - Relationship branch: rel.nera rises through the choices (each SHELTER gives +1 Nera, because she's watching through HOLLOW). At rel.nera ≥ 1 she says his real name (the audio ducks out).
- **The final choice: what to do with the Crown Shard.** See §6.

### 5.10 Environmental clues (12)
Clues are optional. Every 3 clues found give +1 Insight point (§8.5), and some clues unlock ✦ Insight dialogue options (§5.1). Every clue is a readable object with a one- to three-sentence text.
1. The empty-circle glyph on the locker (Prologue). Nera.
2. A Sel footbridge memorial plaque listing 37 names (Old Veyra).
3. A tenant's diary: "the lights went before the shouting" (C001). Timing.
4. A Crownfall design sketch: "no single head" (C001).
5. A Horizon serial under red paint (C002). Hijacked Hounds.
6. A Dominion Steward's payslip with a Directorate bank stamp (C002).
7. A lamp-pendant receipt in Ivo's printworks (C003). Nera.
8. A photo timestamp of 03:12 (C003). Binds the evidence.
9. A Ministry memo: "Ratification pending field countersignature" (C004).
10. A Night Division roster with Wraith's name stamped DECEASED and Nera's stamped RESIGNED, in Mara's ink (C005).
11. Mara's locker holding a photo of Wraith, Nera and Mara, young (C005).
12. A three-lamp mural with fresh paint (Old Veyra, any visit). Free City.

### 5.11 Foreshadowing map for the sixth-contract reveal (so it feels earned)
| Beat | Where | Points to |
|---|---|---|
| "Finish what you signed." | Prologue | Wraith's complicity |
| Empty-circle glyph = HOLLOW glyph | Prologue / every briefing | Nera is HOLLOW |
| Sera: "You were on the approvals." | C001 | Complicity |
| Sera: "Someone walked out with the heart of it." | C001 | Wraith has the Shard |
| Wraith knows Spire maintenance codes | C003 puzzle | His Crownfall history |
| "A woman with a lamp pendant" | C003 | Nera |
| Photo of Wraith going the wrong way | C003 | His refusal |
| The signed framework, the blank countersignature | C004 | Complicity *and* refusal |
| "Quill never accepted your death." | C005 | Nera |
| "You still have it." | C005 | The Shard |

---

## 6. Ending logic

### 6.1 The final choice
In the Crown Chamber the player chooses what to do with the **Crown Shard**:

| Ending | Action | Requirement to appear |
|---|---|---|
| **A. THE GUARDIAN OF VEYRA** | Give the Shard to the Directorate. Wraith takes command of the reformed Night Division and uses the Key "only in emergencies". | Always available. |
| **B. THE SOVEREIGN OF VEYRA** | Bring the Shard to Lucien. The Dominion seizes the Key; Wraith becomes the hand above the hand. | Always available. |
| **C. THE FREE CITY** (secret) | Split the Shard into three district keys and broadcast every Testimony on the Spire's own channel. Crownfall becomes what Sera designed: a crown with no head. | **Hidden** unless *all* of: `rep.public ≥ 4`, **≥ 3 Testimonies**, and `rel.nera ≥ 1`. |

If C is not available, the third option shows as a locked, blurred line, *"[There may have been another way]"*. It tells replayers that it exists without spoiling how to reach it.

Why the conditions reach C naturally: Shelter is the only way to get Testimony, and each Shelter also raises Public and Nera. Three Shelters and two other resolutions bring Public to exactly 4 (+6 −2); a fourth Shelter makes the path comfortable. The secret ending therefore depends on choices across the whole campaign, not on one final line.

### 6.2 Endings in brief
- **A — Guardian.** The Spire lights in white. Wraith on the Ministry rooftop in his new uniform as Director of the reformed Night Division (if Mara was DELIVERED in C005, she serves as his deputy; otherwise the post was empty). The city is safer and quieter, and fewer people speak in the streets. Nera leaves: "*Look after it. I'll be watching you look after it.*" Tone: bittersweet order. Music: an orchestral version of the theme in a major key, slightly too clean.
- **B — Sovereign.** The Spire lights in crimson. The Velvet Lock is packed, Lucien raises a glass, and Wraith sits *behind* Lucien's chair in the shadow. (If Lucien was DELIVERED in C002, his chair is empty, Ledger pours one glass, and Wraith takes the chair himself.) The broadcast screens show Dominion pumps on in Old Veyra, and Dominion Stewards at every checkpoint. Nera publishes Subject 006's file; the city calls him "the Sovereign". Tone: seductive, ominous. Music: the theme as a slow, sultry jazz version.
- **C — Free City.** The Spire's lamp splits into three lights: white, crimson, orange. Ivo's broadcast plays everywhere; Tamsin's councils take over district systems; the people Wraith sheltered testify on the broadcast, and those he delivered or surrendered are named in it; Lucien (if free) gets an amnesty for his crews and is furious and impressed. Wraith and Nera on the Sel footbridge at dawn, the first sunrise of the game. She says his name. Tone: earned hope. Music: the theme on a solo piano, swelling to the full ensemble.

### 6.3 Epilogue slides (variation)
After the ending, there are 5 short epilogue cards, one per contract person, chosen from their resolution × ending (3 × 3 = up to 45 one-line variants; write the 15 resolution-only variants first and add ending-specific ones if time allows [CUT-LINE]). Then a "City Ledger" summary: reputations, testimonies, clues found, abilities, time, and "Endings discovered: X/3".

### 6.4 Cast-state rule and build tiers
**Cast-state rule:** every ending and epilogue line must agree with where each contract person ended up: sheltered, in Directorate custody or with the Dominion. A person in custody never appears free in an ending. Epilogue cards carry the specifics, and ending sequences show only people whose state allows it.

**Build tiers:**
- **Tier 1 (must ship in the first publish):** a distinct, in-engine final frame for each ending (A: the Ministry rooftop in white light; B: the Velvet Lock in crimson; C: dawn on the Sel footbridge), plus ending text, music cue, epilogue cards, City Ledger and credits.
- **Tier 2 (update):** authored camera paths and character staging for each sequence.

---

## 7. Dialogue and voice direction

### 7.1 Dialogue system
- Branching graph stored as JSON (`/src/content/dialogue/*.json`). Nodes have: speaker, line, VO file (optional), conditions, effects and choices.
- **2–4 choices** at a time. Choices show their **tone** as a small icon: ◇ Measured, ◆ Pressing, ✦ Insight (MIND), ◯ Silent.
- Insight options show what unlocked them: *"✦ [Mind II] Who else knew the timing?"* or *"✦ [Clue: Tenant's diary] Who else knew the timing?"*
- Wraith's lines are spoken only after the player picks the option; the option text is a short paraphrase, not the exact line.
- Conversations are cinematic: two-shot camera, a shallow depth-of-field effect (cheap: blur the background UI layer, or skip [CUT-LINE]), subtitles always on, letterbox bars, the speaker's portrait panel.
- Each conversation lasts 60–120 seconds of reading.
- Skip/advance: click, Space or E. Hold Esc to skip seen dialogue.

### 7.2 Voice direction (casting brief for synthesis or actors)
| Character | Voice | Accent texture | Pace | Reference adjectives |
|---|---|---|---|---|
| Wraith | Low baritone, dry, close-mic | Neutral, slight rasp | Slow, unhurried | Composed, sardonic, tired |
| HOLLOW / Nera | HOLLOW: processed alto, granular radio filter. Nera: warm alto. | Light, quick | HOLLOW slow & clipped; Nera fast | Precise, hurt, wry |
| Sera Venn | Older mezzo, crisp | Academic | Quick bursts, then pauses | Brilliant, guilty, impatient |
| Lucien Vale | Rich warm baritone, smiling | Velvet, musical | Slow, savouring | Charming, paternal, dangerous |
| Ivo Sen | Light tenor, nasal edge | Fast urban | Very fast, breathless | Nervous, funny, brave |
| Anika Rusk | Contralto, flat affect | Formal, clipped | Measured | Cold, controlled, tired |
| Mara Voss | Low alto, gravel | Military | Short clauses, long silences | Stern, maternal, haunted |
| Broadcast | Bright synthetic announcer | Corporate | Even | Cheerful, sinister |

**Radio treatment:** a band-pass (300 Hz–3.4 kHz), light distortion and a 30 ms pre-roll burst of static (WebAudio filter chain at runtime, so one source file works clean or as radio).

### 7.3 VO scope (realistic)
- **Tier 1 (must):** HOLLOW briefings (6), one signature line per character on meeting them (6), the reveal & ending lines (~12). **About 25 lines.**
- **Tier 2 (should):** Wraith barks (combat, traversal, ~10), the key revelation line of each contract (5). **About 15 lines.**
- **Tier 3 [CUT-LINE]:** full VO for all conversations.
- Every line without VO is shown as text with a character-specific "voice texture" (a short breath/murmur sound on each line, plus a typewriter speed tuned to the character's pace).

---

## 8. Core gameplay

### 8.1 Core loop
**Briefing → traverse the district → investigate (Echo Sense, clues) → encounter (combat or stealth) → conversation → Resolution choice → the city changes → spend Insight → next contract.**

### 8.2 Moment-to-moment feel targets
| Action | Target |
|---|---|
| Input → movement response | Within 1 frame; acceleration 0 → run in 0.12 s |
| Run speed / sprint | 6 m/s / 9.5 m/s |
| Jump | Apex 1.6 m; coyote time 120 ms; jump buffer 120 ms |
| Phase Dash | 6 m in 0.18 s, i-frames 0.15 s, cooldown 0.8 s, a white-blue streak trail |
| Ledge vault | Auto when running at a ledge ≤ 1.8 m high |
| Glide (Ghost II) | Hold Space in the air: fall speed capped at 2.5 m/s, coat flares |
| Camera | Third-person over the shoulder; 4.2 m distance, 1.6 m height, 0.6 m right offset; 55° vertical FOV (65° while sprinting); spring arm with collision; mouse sensitivity slider |
| Hit feedback | 60 ms hitstop, a 3-frame flash on the enemy, camera shake 0.15, a radial resonance ripple, a layered impact sound |

### 8.3 Combat (Resonance)
- **Enemies (all machines, non-graphic):**
  - **Warden Drone**: floating sphere with a ring of lights. It fires a slow, readable "procedure beam" with a 0.6 s tell. 3 hits.
  - **Warden Frame**: humanoid automaton with a mirrored faceplate and a baton arm. Melee combo; its windup glows. 6 hits.
  - **Hound**: red-painted, rewired Frame. Faster and more erratic, with lunges. 5 hits.
  - **Warden Sentinel** (mini-boss, C004 and the finale): a big frame with shield phases; a shockwave break.
  - **Mara Voss** (C005 duel): the only human opponent. Hits strike her **harness field**, a shell of light that cracks and flickers as it weakens; her body is never hit. The duel ends when she lowers the field and yields.
- **Player kit:** Pulse Strike (LMB, 3-hit combo), Aegis (RMB; a parry on a 0.2 s window reflects beams and staggers melee), Shockwave (R; area knockback, uses Resonance charge), Phase Dash (Q). Shift is sprint only.
- **Resonance meter:** builds from hits and parries, spent on Shockwave and Overdrive (Resonance III).
- **Health ("Integrity"):** 100. Regenerates after 4 s without damage. On defeat: restart at a checkpoint placed just before the encounter, with no penalty.
- **Defeated machines** collapse into sparks and fade out over 1 s. No blood, no human casualties, no gore.
- **Difficulty:** Story / Standard. Story mode halves incoming damage and widens the parry window.

### 8.4 Content & safety guardrails
- No real-world weapons or tactics. No guns used by the player. Enemy "beams" are abstract energy.
- Violence only against machines; human characters are never harmed on screen. The one human duel (Mara, C005) is fought against her harness field, never her body (§8.3).
- The 37 lost lives of the Night of Glass are referenced with dignity (the memorial plaque), never depicted.

### 8.5 RPG progression
- **Insight points:** 1 at the end of the Prologue, 1 for each of Contracts 001–005, and 1 per 3 clues found. A typical player has **7–8** by the finale; the most a player can have is 10 (all 12 clues).
- **Tree (9 nodes, 3 tiers per spec; tier 1 of each is free at the start):**

| Tier | GHOST (movement) | MIND (investigation & dialogue) | RESONANCE (action & defense) |
|---|---|---|---|
| I (start) | Phase Dash | Echo Sense: reveals clues, enemies and routes within 25 m | Pulse Strike + Aegis |
| II (1 pt) | Glide + double dash | **Insight dialogue options** (✦), clue highlights at 40 m | Shockwave |
| III (2 pts) | Shadow Step: 4 s unseen by Wardens; unlocks the C004 stealth path | Recall: reconstructs a scene memory (an extra clue cutscene in C003/C005) and adds one more ✦ option per conversation | Overdrive: 6 s of doubled strike speed and auto-parry |

Total cost of all II + III nodes: 9 points. A typical player earns 7–8, so **most players must specialise**; only a player who finds nearly every clue can finish the tree, and only right before the finale. That makes builds meaningful and gives a reason to replay.
- Some contracts offer **build-specific routes** (C001 Echo route vs talk; C003 the glide shortcut; C004 Ghost vs Resonance path).

### 8.6 District state changes (visible consequences)
Driven by the reputation and resolution flags, applied when a district is loaded:
- **Lights**: Old Veyra lamps on/off (C001).
- **Lantern colour** in Old Veyra (Dominion red spread).
- **Posters** (Ivo's broadsheet vs wanted posters).
- **Patrol density** (Warden count +/− by Directorate rep).
- **Broadcast screen** content (Rusk resignation, propaganda, Lucien's address).
- **NPC crowd reaction** (crowd barks, gestures).

### 8.7 Save & replay
- Autosave at every contract start/end and at each checkpoint; one manual slot + one auto slot.
- Key: `crownfall.save.v1` (localStorage, JSON, versioned schema with a migration function).
- "New Game+" isn't needed; instead, after the credits: **Contract Select** (replay any contract with the previous state up to that point) [CUT-LINE].
- Settings saved separately: `crownfall.settings.v1`.

---

## 9. Audio direction

### 9.1 Sonic identity
Neo-noir: rain, sub-bass, detuned analog pads, a lonely trumpet or clarinet motif (the "Contract theme": 5 notes, minor, with a falling fourth at the end, like a question left unanswered). Each district adds its colour:
- Glass: glassy FM bells, high strings, sterile reverb.
- Underline: upright bass, brushed drums, muted trumpet, crowd murmur.
- Old Veyra: a detuned piano, a distant accordion-like reed, a tram bell.
- Spire: choir pads, the full theme.

### 9.2 Asset list
| Category | Items | Format |
|---|---|---|
| Music | Title theme (2:00 loop), 3 district ambient beds (1:30 loops), combat layer (1:00 loop, stem-synced), conversation underscore (1:00), reveal sting, 3 ending themes (1:30), credits | MP3 128 kbps stereo (decided: universal browser support, one format) |
| Ambience | Rain (3 intensities), city hum, canal water, crowd market, wind on rooftops, indoor hall | loops |
| SFX | Footsteps (wet concrete, metal, water), dash, jump/land, vault, glide, strike ×3, parry, shockwave, enemy beam, enemy hits, sparks/collapse, UI (hover, select, open/close dossier, contract stamp, typewriter), radio static | short one-shots |
| VO | §7.3 | MP3 96 kbps mono |

### 9.3 Mix rules
- Music −18 LUFS, dialogue −16 LUFS, with music ducking 6 dB under VO.
- No audio before the first click/keypress (autoplay policy). The title screen shows "Press any key" and audio starts after that gesture.
- Load lazily: only the title theme + UI sounds before the title; district audio loads with its district.
- Volume sliders: master, music, SFX, voice. Subtitles are always on.

### 9.4 Fallback if generated audio isn't available
WebAudio synthesis: procedural rain (filtered noise with random droplet clicks), synth pads, and a melodic sequencer playing the contract theme. This ensures the game ships with sound even if no tool access works out.

### 9.5 Sponsor tools: investigation status
Participant offers listed on the live rules and jam pages (17 Dec 2026; first come, first served, and some may be gone): **ElevenLabs**, a free month of the Creator plan with 131,000 credits; **Meshy**, a month of Pro for $1 with 1,000 credits and API keys; **fal**, $50 in credits (the jam page lists it as ended or claimed). Sponsor track judging: ElevenLabs "voice, sound design or a soundtrack that changes how the game feels to play"; Meshy "3D models generated for the game that hold up under a camera you do not control"; fal "images, video, audio or 3D made with fal that shape how the game looks and plays". Account access, plans and the output licences still need checking by the creator. Before generating, the creator must check: an active account, the plan's commercial-use licence, available credits, and the output licence terms.

| Tool | Intended use | Status |
|---|---|---|
| ElevenLabs | Character VO (voice design for 8 voices), SFX generation, possibly music | [ASSUMPTION] the creator has or can create an account with credits. [UNRESOLVED] whether the plan allows commercial use of music. |
| Meshy | Character models (Wraith, Nera, 5 contacts, 3 enemy types) as textured GLBs; props | [ASSUMPTION] available. Generated humanoids need rigging and animation: Meshy's auto-rig + animation library, or Mixamo (Adobe account, free) [UNRESOLVED]. |
| fal | Image generation for portraits, dossier art, key art, concept frames for each screen, lore-book illustrations; possibly audio models | [ASSUMPTION] available. Check the licence of each specific model (some models on fal have non-commercial licences). |

### 9.6 Honesty rule for sponsor tracks
A sponsor is listed under "Models used" only if its model actually produced a shipped asset. The asset ledger records the tool, model, date and prompt for every generated file. Meshy's track also needs the creator's own X post (a video of the game and the Meshy workflow, tagging @MeshyAI); the creator makes it, and the agent never posts.

---

## 10. UI/UX

### 10.1 Sitemap
```
Boot (inline loader; logo + progress, < 1 s)
└─ Title  ("Press any key")
   ├─ Continue        (if a save exists)
   ├─ New Game  → Prologue (control within 5 s; difficulty is in Settings, default Standard)
   ├─ The Veyra Archives  (book reader)
   │    ├─ Contents  ├─ Chapter view  ├─ Spoiler gate  └─ Bookmarks
   ├─ Settings (Graphics · Audio · Controls · Accessibility)
   └─ Credits
In-game
├─ HUD (minimal)
├─ Hollow List  [Tab]  (contracts · dossiers · clues · testimony)
├─ Abilities    [K]    (tree, spend Insight)
├─ Dialogue overlay
├─ Pause [Esc]  (Resume · Hollow List · Abilities · Archives · Settings · Save · Quit to title)
├─ Contract Resolution screen (stamp animation: DELIVERED / SURRENDERED / SHELTERED)
├─ Death/Restart card ("Signal lost — Re-sync")
└─ Ending → Epilogue cards → City Ledger → Credits → Title
```

### 10.2 HUD
Bottom left: Integrity bar (a thin white line) + the Resonance meter (a segmented arc). Top left: the current objective (small caps serif + a mono distance). Bottom right: ability icons with cooldown rings. Centre: a dot reticle only during combat. Reputation is **not** shown permanently; it pulses briefly at the top when it changes ("DIRECTORATE ▲").

### 10.3 Visual language for UI
- **Editorial / dossier**: off-white paper (#EDE7DB), cut-out photos, red stamp ink (#B0123A), typewritten mono notes, hairline rules.
- In-world HUD: thin lines, tracked uppercase, cyan accent. No rounded "dashboard cards", no gradients-on-glass panels.
- **Fonts** (all SIL OFL, self-hosted, subset to Latin):
  - Display: **Cormorant Garamond** (titles, character names, the book).
  - UI/body: **Inter** or **Space Grotesk** [UNRESOLVED: pick one; recommend Inter for readability].
  - Mono: **JetBrains Mono** (dossier metadata, timestamps, objectives' distances).
- **Logo:** "THE LAST CONTRACT" in widely tracked caps above "CROWNFALL" in a tall serif; a thin crown glyph whose centre point is missing (a crown with no head), cut by a horizontal hairline. **Favicon:** the headless crown, white on black, as SVG + 32 px PNG.
- **Transitions:** a black ink-wipe; a dossier "stamp" for resolutions; rain-streak dissolves between districts.

### 10.4 Book reader UI
A two-page spread on wide screens, one page on narrow ones. Serif body at 19–20 px, 66-character measure, drop caps, chapter illustrations, a progress ribbon, and bookmarks in `crownfall.book.v1`. Spoiler chapters show a **frosted "SEALED — SPOILERS" cover** with "Break the seal" (a confirmation) and an "unlocked by completing the game" badge.

### 10.5 Accessibility
Subtitles always on (with a size option); remappable keys [CUT-LINE: fixed layout + an alternative arrow-key layout]; camera shake toggle; flash reduction; mouse sensitivity / Y-invert; Story difficulty; hold-to-toggle sprint.

### 10.6 Controls (mouse & keyboard)
| Input | Action |
|---|---|
| WASD | Move |
| Mouse | Camera (pointer lock; click to capture) |
| Shift (hold) | Sprint |
| Space | Jump / vault / (hold in air) glide |
| Q | Phase Dash |
| LMB | Pulse Strike |
| RMB | Aegis (parry) |
| R | Shockwave |
| F | Echo Sense |
| E | Interact / talk |
| C | Shadow Step |
| V | Overdrive |
| Tab | Hollow List |
| K | Abilities |
| Esc | Pause (releases pointer lock) |
| 1–4 / mouse | Dialogue choices |

Pointer lock is requested only after a click. If pointer lock is lost (Esc), the game pauses. **If pointer lock is refused** (for example inside an embedding frame that doesn't allow it), the game falls back to free-cursor camera control: it uses mouse movement deltas while the cursor is over the canvas, and shows a one-line notice. While the game has focus, it calls `preventDefault` on Tab, Space and the arrow keys so the browser doesn't move focus or scroll.

---

## 11. Visual art direction

### 11.1 Look statement
**"Wet ink on black glass."** Neo-noir with editorial restraint: most of the frame is in deep shadow, colour comes from practical lights (signs, windows, lamps), and rain catches every highlight. A stylised realism: clean shapes, believable materials, no photoreal clutter. It must look intentional at low polygon budgets.

### 11.2 Rendering recipe (Three.js)
- WebGL2; **ACES Filmic** or AgX tone mapping at exposure ~0.9; sRGB output.
- Fog: exponential, tinted per district.
- **Wet ground:** low-roughness asphalt with a puddle mask (roughness variation) + a pre-baked **cube env map per district** (a static reflection of the neon), with cheap screen-space ripple normals. No real-time SSR [UNRESOLVED: try SSR only if the budget allows].
- **Rain:** an instanced streak particle field (~8k quads) that follows the camera; splash sprites on surfaces; window-glass droplets as a full-screen lens effect in close shots.
- **Volumetrics:** faked with additive light cones (cone meshes with a soft gradient shader + noise) under streetlights and signs, not a ray-marched pass.
- **Post:** bloom (threshold-based, mild), vignette, chromatic aberration only on hits/HOLLOW transmissions, film grain (subtle), colour grading LUT per district.
- **Lighting:** one moonlight directional light with a shadow (a 2048 map, tight cascade around the player); emissive signs + baked lightmaps on the static geometry [UNRESOLVED: bake in Blender vs vertex colour AO; recommend vertex AO + emissive given the deadline].
- **Pixel ratio:** cap at min(devicePixelRatio, 1.5) and lower it adaptively to hold ≥55 fps.

### 11.3 Environment construction
- **Modular kit** (one set reused with variations): building block modules (3 heights × 3 styles per district), windows as emissive texture atlases, signs, pipes, cables, stairs, railings, laundry lines, puddles.
- Every district is a **compact, dense, hand-placed space** (~120 × 120 m playable), surrounded by **skyline cards** (instanced silhouette towers with emissive windows) to suggest a megacity.
- Sources: procedural geometry built in code + Meshy or CC0 props (e.g., Quaternius, Kenney, Poly Haven textures; all CC0) [ASSUMPTION: use these if Meshy is unavailable].

### 11.4 Characters
- ~8–15k triangles each; one 1024² texture set (baseColor + ORM + emissive) in KTX2.
- Strong silhouettes: Wraith's coat; Nera's jacket and lamp glow; Lucien's cane & suit; Ivo's umbrella; Rusk's high collar; Mara's greatcoat & eye ring; Sera's tool-tagged coat.
- **Animation set (shared humanoid rig):** idle, walk, run, sprint, jump (start/loop/land), dash, vault, glide, strike 1–3, parry, shockwave, hit, yield, talk idle ×2, gesture ×2. [ASSUMPTION: Meshy animation library or Mixamo for the clips; Mixamo requires an Adobe account, and its terms allow use in games.]
- **Fallback** if rigged characters don't arrive in time: stylised "mannequin" characters with a modelled coat and hood/visor, procedural animation (an IK-light stride, a lean). Ugly placeholders are **not** acceptable; the fallback must be designed (dark matte bodies, emissive harness lines, cloth plane coat).

### 11.5 Portraits & key art
fal-generated portraits (or illustrated by hand) in a consistent **ink-wash noir style**: a dark ground, a strong rim light in the district colour, a slight halftone. Each character gets: a dossier portrait (3:4), a dialogue bust (square) and an expression variant (if possible). Contract dossiers use a "surveillance still" treatment (a grain frame, timestamp overlay).

### 11.6 Visual references to produce before implementation (next step)
1. Title screen key art. 2. Book reader spread. 3. HUD in gameplay. 4. Dialogue screen. 5. Hollow List dossier. 6. Ability tree. 6a. Pause menu. 6b. Defeat screen ("Signal lost — Re-sync"). 7. Each district establishing shot (×3) + Spire. 8. Resolution stamp. 9. Each ending's final frame (×3). 10. Logo & favicon.
Produce them as fal images or HTML mockups, check them against this bible, and lock them into `/docs/visual-targets/`. The OpenGame concept-art library could not be reached from this environment [UNRESOLVED: the creator can browse it and drop references into that folder].

---

## 12. Technical architecture

### 12.1 Stack
- **Three.js** (latest r17x stable), **Vite** (static build, `base: './'`), **TypeScript** (strict).
- **three-mesh-bvh** for capsule-vs-world collision and raycasts (static geometry is merged per district chunk). Recommended over a full physics engine to save size and time. [UNRESOLVED: Rapier only if collisions prove insufficient.]
- **postprocessing** (pmndrs) for bloom/grading, or three's own EffectComposer.
- Asset pipeline: **gltf-transform** CLI (meshopt compression, KTX2/Basis textures, dedup, resize). KTX2 via `KTX2Loader` + the Basis transcoder (served locally from the bundle).
- No UI framework: plain TypeScript + DOM + CSS modules for the overlays (fast, small). The book reader is a lazy-loaded chunk.
- **@opengamehq/sdk**: not required. [UNRESOLVED: only add it for `og.openLink` or achievements if time allows.]

### 12.2 Module layout
```
/src
  main.ts                 boot, renderer, loop, resize
  core/  (state machine: Boot→Title→Book→Game→Ending; events bus; time; input; save)
  render/ (renderer setup, post, weather/rain, env maps, quality tiers)
  world/  (district loader & builder, instanced kits, skyline, state-change applier, triggers)
  player/ (controller, camera rig, abilities, animation graph)
  combat/ (hitboxes, damage, enemies AI FSM, spawner, feedback/hitstop)
  narrative/ (flags & reputations, dialogue runner, contract manager, endings resolver)
  ui/     (HUD, Hollow List, ability tree, dialogue view, menus, transitions)
  audio/  (manager, buses, radio filter, music layers, procedural fallback)
  book/   (reader, content loader, spoiler gating) — lazy chunk
  content/ (dialogue/*.json, contracts.json, clues.json, book/*.md, strings)
/public
  assets/{models,textures,audio,fonts,images}
  favicon.svg
docs/ (CROWNFALL_MASTER_BIBLE.md, CROWNFALL_EXECUTION_PROMPTS.md, CROWNFALL_PROMPT_INDEX.md, HANDOFF.md, ASSET_LEDGER.md, visual-targets/)
AGENTS.md (agent rules, created by Prompt 01)
tools/ (offline asset-generation scripts; never imported by src)
opengame.json
```

### 12.3 Loading strategy
1. `index.html` contains inline CSS, the logo SVG and a CSS-only rain animation, so the **first frame is instant and offline** (it does not wait for JS).
2. Main bundle (~600 KB gz incl. three) → title screen, with the 3D title backdrop *or* a still image with a parallax/rain overlay [recommend a still + a live rain layer for speed].
3. On "New Game", stream the prologue district (~8–12 MB), with a stylised loading card (a dossier page + a lore quote).
4. Each district streams on contract start; the next district prefetches in the background during conversations.
5. Shader warm-up: compile materials behind the loading card (`renderer.compileAsync`) so there are no hitches in play.

### 12.4 Performance budget
| Metric | Official threshold | **Our target** |
|---|---|---|
| Bytes before the first playable frame | warn > 50 MiB | **≤ 15 MiB** (title ≤ 3 MiB) |
| Time to title | — | **≤ 3 s** at 20 Mbit |
| Time to playable (prologue) | warn > 10 s | **≤ 8 s** at 20 Mbit |
| First frame | fail > 30 s | **< 0.5 s** (inline HTML) |
| Median FPS | warn < 45 | **≥ 60** on a mid-range laptop iGPU at 1080p "Medium" |
| 1% low | — | ≥ 45 |
| Draw calls | — | ≤ 250 in districts, ≤ 150 in combat-heavy zones |
| Visible triangles | — | ≤ 1.2 M |
| Texture memory (GPU) | — | ≤ 350 MB |
| JS heap | (peak memory warns) | ≤ 300 MB, flat over 20 min |
| Total build | 4096 MiB zipped max | **≤ 120 MiB** |
| Files | 25,000 max | ≤ 400 |

**How FPS is measured:** numbers from headless or software-rendered browsers (SwiftShader) are not real frame rates; record them as relative only. Real FPS comes from the creator's own machine, using the in-game performance overlay (F9) in Prompt 11.

**Quality tiers:** Low / Medium / High (shadow size, rain density, bloom, pixel ratio, draw distance). Auto-pick from a 2 s benchmark on first launch; the player can override.

### 12.5 Build & deploy commands (from the official skill)
```bash
npm i -g @opengamehq/cli
opengame login --json
opengame init . --title "The Last Contract: Crownfall" --json
opengame check . --build --json
opengame deploy . --wait --json          # private preview (ASK THE CREATOR FIRST)
opengame jams --json                     # find the track slug
opengame publish --track <rpg-track> --models <models,...> --json   # creator approves the answers
```
Every deploy and publish needs an explicit yes from the creator (official procedure). Do not run `opengame submit` to enter the jam.

---

## 13. The Veyra Archives — lore book

**Full title:** *THE VEYRA ARCHIVES: A History of a City That Forgot Itself*
**Fictional author:** compiled by **Ivo Sen**, with marginalia (handwritten notes in the margins) by an unnamed hand. The hand is Nera's, revealed in the spoiler section. This makes the book itself a mystery object.
**Length target:** ~12,000–15,000 words in total [CUT-LINE: ~8,000 words, chapters 1–7 + 8 short bios].
**Tone:** literary non-fiction, like an investigative history: precise, humane, occasionally lyrical.

| # | Chapter | Spoilers | Content |
|---|---|---|---|
| — | Foreword: "On Remembering" | none | Ivo explains why paper. |
| 1 | The City on the Sel | none | Founding, the three settlements, the Charter of Three Lamps. |
| 2 | The Drowning Year | none | VC 151, the flood, the birth of the Directorate. |
| 3 | Night Work: the Rise of the Night Division | none | VC 183 onward; the harnesses; the culture of the unit; "clear and quiet". |
| 4 | The Directorate: Order as Weather | none | How the Directorate works; its good people; its emergency habits. |
| 5 | The Hand and the Flame: the Dominion | none | Lucien's rise; pumps, clinics, debts. |
| 6 | A Crown With No Head: Project Crownfall | **partial**: a sealed appendix | The original design (public). Sealed appendix: the Crown Key amendment. |
| 7 | The Night of Glass | **partial**: sealed second half | The public account (first half). Sealed: the 03:12 timing, the payments, the photographs. |
| 8 | The Hollow List | **sealed** | Unlocks after Contract 005 or on completion: the six dossiers. |
| 9 | Persons of Interest | per-entry | Bios of all main characters. Spoiler lines inside each bio are sealed individually. |
| 10 | Three Futures | **sealed** | Speculative essays: "The Guardian", "The Sovereign", "The Free City". Unlocked by each ending reached. |
| 11 | Stories from the Rain (fiction) | none | 3–5 short stories: "The Pump-Crew's Daughter" (Underline), "Lamp-Lighting" (Old Veyra), "The Clerk Who Saw the Clock" (Glass District, a Directorate clerk who noticed 03:12), "Clear and Quiet" (young Wraith & Nera, a mission from VC 202 — **sealed**), "Thirty-Seven" (a memorial prose poem). |
| — | Afterword (marginalia) | **sealed** | Nera's handwritten closing note. |

**Spoiler behaviour:** sealed sections can be opened manually after a warning ("This section reveals events of the campaign. Break the seal?"), or they unlock automatically as the player progresses. The book never blocks the game. "Play" stays one click away from every page.

**Canon rule:** the book is written **from the world's own point of view in VC 214, before the game's events**, except the sealed sections, which are written after them (the Hollow List chapter, Three Futures and the afterword). Every date, name and number must match §2–§5.

---

## 14. Feasible release scope (≈42 hours)

### 14.1 The "ships no matter what" core (Milestone M1, first deploy by Fri 18 Dec 19:00 WAT, published by 21:00)
- Boot → Title → New Game/Continue/Archives/Settings/Credits.
- **2 district spaces, built with care:** *Old Veyra* (Prologue, C001, C003) and *Glass/Underline combined* by re-lighting one modular block set (Underline = the lower canal level beneath the Glass District's sky-bridges; C002 below, C004/C005 above). The **Spire** is a single vertical room.
- The player controller, camera, dash, jump/vault, strike, parry, shockwave and Echo Sense.
- 2 enemy types (Warden Drone, Warden Frame; Hounds = a recolour + faster tuning).
- All 6 contracts playable start to finish, with conversations and all 3 resolutions.
- The reputation system, the endings resolver, all 3 endings (at minimum the Tier 1 version from §6.4: a distinct in-engine final frame for each ending, plus text and music), epilogue cards.
- The book with at least the foreword + chapters 1–7 + bios, with spoiler sealing.
- Save/continue.
- Audio: procedural fallback at minimum + any generated music & SFX available.
- Compliance: offline first frame, resize, no external calls.

### 14.2 Milestone M2 (by Sat 19 Dec 04:00 WAT; update deploys)
- Glide, Shadow Step, Overdrive, the ability tree UI.
- The Sentinel mini-boss; the Mara duel's second phase.
- District state changes (lights, posters, broadcast screens).
- Tier-1/2 VO.
- Book chapters 8–11.

### 14.3 Freeze (Sat 19 Dec 06:00 WAT)
Only fixes for crashes/compliance after this. Last deploy no later than **07:00 WAT** to give review time, knowing it may not land before the close; the earlier live build remains the entry.

### 14.4 Ordered cut list (drop from the top)
1. Contract Select replay. 2. Ending-specific epilogue variants. 3. Tier-3 VO, then Tier-2 VO. 4. Short stories beyond 2. 5. Recall ability (merge its effect into Mind II). 6. The Sentinel (reuse a Frame with a shield). 7. Separate Underline lighting pass (keep the combined district). 8. Glide.
**Never cut:** the five contracts + the sixth reveal, the three endings, the core movement and combat feel, the book's existence, compliance.

### 14.5 Hour plan (WAT)
The schedule is set by the execution library. See `docs/CROWNFALL_PROMPT_INDEX.md` for the run order, clock targets and parallel sessions. Fixed gates:
- **Fri 18 Dec, 19:00 WAT:** first approved deploy (Prompt 11, FIRST-PUBLISH mode).
- **Fri 18 Dec, 21:00 WAT:** first publish target, as soon as review passes. **Hard latest: Sat 19 Dec, 00:00 WAT.**
- **Sat 19 Dec, 06:00 WAT:** feature freeze.
- **Sat 19 Dec, 07:00 WAT:** last approved update deploy, target start (hard latest start 08:30; a deploy that starts before the close may finish review within 24 h).
- **Sat 19 Dec, 08:59 WAT:** entries close.

---

## 15. Open questions for the creator (must answer early)
1. **Eligibility:** read https://opengame.io/rules: 13 or older, with a parent or guardian's agreement if under 18; one account; not in a sanctioned region.
2. **Sponsor accounts:** do you have active ElevenLabs, Meshy and fal accounts with credits and commercial-use licences? Their API keys go **only** into a local, untracked `.env.local` file on whatever machine runs generation, never into chat or the repo.
3. **Network:** this cloud session cannot reach opengame.io, elevenlabs.io, meshy.ai or fal.ai. Generation either runs on your computer or needs those API hosts allowed in this environment.
4. **Rigging/animation source:** Meshy auto-rig, Mixamo (Adobe account) or CC0 animated characters (Quaternius)?
5. **Track:** the exact RPG track slug from `opengame jams --json`.
6. **Models used** list for submission (you state it; it is never guessed).
7. **`docs/SERVICES.md`** (Prompt 01 creates it with you; keys go in `.env.local`, never in this file): which sponsor and asset services you approve, each one's credit cap, and where generation runs. Later prompts read it instead of stopping to ask, and they use the free fallback route for any service that isn't approved.

---

## 16. Contradictions resolved in this bible
| Issue in the brief | Resolution |
|---|---|
| "Contracts" implies assassination, but the game must be non-graphic | A contract means *bring in*; outcomes are Deliver / Surrender / Shelter; nobody is killed. |
| Wraith "approved the framework" yet is the hero | He signed the VC 209 operational approval (believing it disaster-only) and refused the VC 211 Ratification. Both are true; the game is about owning that. |
| Wraith "officially disappeared" vs Mara "declared him dead" | Same event: Mara declared him dead (VC 211, 9 Frost) to protect him; officially he's deceased. |
| Why the Directorate hasn't simply used Crownfall | The Key needs the Crown Shard, which Wraith has hidden for 3 years. |
| How endings use the "Crownfall" plot rather than a dialogue toggle | The final choice is the fate of the Shard; the Free City option exists only if the campaign earned it (Public ≥ 4, ≥ 3 Testimonies, Nera ≥ 1). |
| Who organised the Night of Glass | Rusk's office ordered it, Mara's channel paid for it, Lucien's crews executed the unrest, and Sera's design was hijacked. Every contract holds one piece. |
| The book vs the game's perspective | The book is written in VC 214 before the events; its sealed sections are written after. |
| The age rule (13+ in the brief vs 18+ in an older skill file) | The live rules page (15 Dec 2026) says 13+ with guardian consent. That governs. |
| Contract numbering vs play order | Play order = numbering (001 → 005 → 006). |
| "Secret ending" vs "three endings" | Three endings; C (Free City) is the secret one, hidden unless earned. A and B are always available. |
