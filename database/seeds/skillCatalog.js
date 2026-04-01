/**
 * Skill Catalog Seed
 * Populates the skill_catalog table with all class skill trees and universal skills.
 *
 * Structure: 9 classes × 3 branches × 4 tiers = 108 class skills + 10 universal = 118 total
 * SP costs by tier: T1=1, T2=2, T3=3, T4=6
 * Required levels by tier: T1=10, T2=12, T3=16, T4=20
 */

// ─── Helpers ──────────────────────────────────────────────────────────────────

function tier1(className, branch, name, description, effectRank1, statModifiers = null) {
  const rankObj = { rank: 1, effect: effectRank1 };
  if (statModifiers && statModifiers.length > 0) rankObj.stat_modifiers = statModifiers;
  return {
    name, description, class_name: className, branch, tier: 1,
    sp_cost: 1, required_level: 10, max_rank: 1,
    effects_json: JSON.stringify([rankObj])
  };
}

function tier2(className, branch, name, description, prereqName, effectRank1, statModifiers = null) {
  const rankObj = { rank: 1, effect: effectRank1 };
  if (statModifiers && statModifiers.length > 0) rankObj.stat_modifiers = statModifiers;
  return {
    name, description, class_name: className, branch, tier: 2,
    sp_cost: 2, required_level: 12, max_rank: 1, prereqName,
    effects_json: JSON.stringify([rankObj])
  };
}

function tier3(className, branch, name, description, prereqName, effectRank1, statModifiers = null) {
  const rankObj = { rank: 1, effect: effectRank1 };
  if (statModifiers && statModifiers.length > 0) rankObj.stat_modifiers = statModifiers;
  return {
    name, description, class_name: className, branch, tier: 3,
    sp_cost: 3, required_level: 16, max_rank: 1, prereqName,
    effects_json: JSON.stringify([rankObj])
  };
}

function tier4(className, branch, name, description, prereqName, effectRank1, statModifiers = null) {
  const rankObj = { rank: 1, effect: effectRank1 };
  if (statModifiers && statModifiers.length > 0) rankObj.stat_modifiers = statModifiers;
  return {
    name, description, class_name: className, branch, tier: 4,
    sp_cost: 6, required_level: 20, max_rank: 1, prereqName,
    effects_json: JSON.stringify([rankObj])
  };
}

function universal(name, description, effectRank1, spCost = 1, statModifiers = null) {
  const rankObj = { rank: 1, effect: effectRank1 };
  if (statModifiers && statModifiers.length > 0) rankObj.stat_modifiers = statModifiers;
  return {
    name, description, class_name: null, branch: null, tier: 1,
    sp_cost: spCost, required_level: 10, max_rank: 1,
    effects_json: JSON.stringify([rankObj])
  };
}

// ─── Skill Definitions ────────────────────────────────────────────────────────

const SKILL_CATALOG = [
  // ── Warrior ──────────────────────────────────────────────────────────────────
  // Offense Branch
  tier1('Warrior', 'Offense', 'Sword Mastery',
    'Years of dedicated swordwork grant you deeper understanding of the blade\'s edge and balance.',
    'Increases sword damage by 10% and grants +5 to hit chance with sword-type weapons.'),
  tier2('Warrior', 'Offense', 'Reckless Strike',
    'Throw caution to the wind and deliver a devastating blow that ignores your own defense.',
    'Sword Mastery',
    'Deal 150% weapon damage in a single powerful strike; you take 15% increased damage until your next turn.'),
  tier3('Warrior', 'Offense', 'Cleave',
    'A sweeping blow that carves through multiple enemies standing in your path.',
    'Reckless Strike',
    'Strike all adjacent enemies for 80% weapon damage each. Can hit up to 3 targets simultaneously.'),
  tier4('Warrior', 'Offense', 'Execute',
    'When your foe is weakened, deliver the killing blow with merciless precision — a signature move of legendary warriors.',
    'Cleave',
    'Instantly kill enemies below 20% health; against stronger foes, deal 250% weapon damage. 30-second cooldown.'),

  // Defense Branch
  tier1('Warrior', 'Defense', 'Shield Block',
    'Train your shield arm to intercept blows that would otherwise find flesh.',
    'Passively increases block chance by 15% when a shield is equipped. Each successful block builds Fighting Spirit.'),
  tier2('Warrior', 'Defense', 'Iron Wall',
    'Plant your feet and become an immovable fortress, deflecting punishment that would floor lesser fighters.',
    'Shield Block',
    'Enter a defensive stance for 5 seconds: block chance doubles, movement is halved. Blocked damage is reduced by an additional 25%.'),
  tier3('Warrior', 'Defense', 'Shield Bash',
    'The shield is not merely for defense — a well-timed bash can disorient even the most seasoned combatant.',
    'Iron Wall',
    'Bash your shield into an enemy, dealing moderate damage and stunning them for 2 seconds. 12-second cooldown.'),
  tier4('Warrior', 'Defense', 'Fortress Stance',
    'You become a living citadel — virtually immovable, absorbing punishment that would shatter stone walls.',
    'Shield Bash',
    'For 10 seconds: immunity to knockback, 50% damage reduction, and any blocked attack reflects 20% damage back. 60-second cooldown.'),

  // Command Branch
  tier1('Warrior', 'Command', 'Battle Cry',
    'Your thunderous war cry emboldens your allies and rattles the nerves of your enemies.',
    'Shout a battle cry that increases your party\'s damage by 10% and your own by 15% for 15 seconds.'),
  tier2('Warrior', 'Command', 'War Banner',
    'Plant a banner of war that rallies fighters to your cause, turning the tide of battle.',
    'Battle Cry',
    'Plant a banner at your location; allies within 15 meters receive +20% damage and +10% speed for 20 seconds. 45-second cooldown.'),
  tier3('Warrior', 'Command', 'Taunt',
    'Force nearby enemies to focus their wrath upon you, protecting your weaker allies.',
    'War Banner',
    'Force all nearby enemies to attack only you for 8 seconds. Each taunted enemy deals 10% less damage to you. 20-second cooldown.'),
  tier4('Warrior', 'Command', 'Rally the Fallen',
    'The true mark of a warrior\'s command: the ability to inspire fallen comrades to rise and fight once more.',
    'Taunt',
    'Revive all downed party members with 30% health and grant everyone a 40% damage bonus for 20 seconds. 120-second cooldown.'),

  // ── Mage ─────────────────────────────────────────────────────────────────────
  // Destruction Branch
  tier1('Mage', 'Destruction', 'Arcane Bolt',
    'The foundational offensive spell of all mages — a focused lance of pure arcane energy.',
    'Fire a bolt of arcane energy dealing moderate magic damage. Mana cost reduced by 5% per mastery level.'),
  tier2('Mage', 'Destruction', 'Mana Surge',
    'Channel raw mana directly into your next spell, amplifying its destructive potential at the cost of reserves.',
    'Arcane Bolt',
    'Your next spell deals 200% damage and ignores 25% of enemy magic resistance. Costs an additional 30% mana. 20-second cooldown.'),
  tier3('Mage', 'Destruction', 'Chain Lightning',
    'Unleash a bolt of crackling lightning that leaps between multiple foes, each strike more chaotic than the last.',
    'Mana Surge',
    'Strike a primary target and chain to up to 4 additional enemies within 8 meters, each hit dealing 70% of the previous strike\'s damage.'),
  tier4('Mage', 'Destruction', 'Arcane Nova',
    'Release every ounce of stored arcane energy in a single catastrophic explosion — the ultimate expression of destructive magic.',
    'Chain Lightning',
    'Detonate a massive arcane explosion centered on yourself dealing 400% magic damage to all enemies within 12 meters. 90-second cooldown.'),

  // Warding Branch
  tier1('Mage', 'Warding', 'Mana Shield',
    'Weave mana into a protective barrier that absorbs incoming damage before it can harm your fragile body.',
    'Create a shield that absorbs up to 200 damage, consuming mana instead of health. Refreshes every 30 seconds out of combat.'),
  tier2('Mage', 'Warding', 'Arcane Barrier',
    'Layer your mana shield with crystallized arcane energy, creating a dome of near-impenetrable force.',
    'Mana Shield',
    'Upgrade Mana Shield to absorb 500 damage and reflect 10% of absorbed damage as arcane energy back at attackers.'),
  tier3('Mage', 'Warding', 'Nullify',
    'Identify and unravel magical effects before they can harm you, silencing spellcasters mid-incantation.',
    'Arcane Barrier',
    'Interrupt an enemy spellcast and apply a 4-second silence. Also cleanses one magical debuff from yourself. 18-second cooldown.'),
  tier4('Mage', 'Warding', 'Spell Reflection',
    'Reverse the flow of hostile magic and send it screaming back at those foolish enough to cast it.',
    'Nullify',
    'For 8 seconds, all spells targeting you are reflected back at the caster at full power. Immune to spell interruption while active. 75-second cooldown.'),

  // Mastery Branch
  tier1('Mage', 'Mastery', 'Spellcraft',
    'Deep study of magical theory allows you to push beyond the ordinary limits of spell power.',
    'All spells deal 8% more damage and healing. Unlocks access to advanced spellcasting techniques.'),
  tier2('Mage', 'Mastery', 'Mana Efficiency',
    'Refined magical technique reduces the cost of sustaining your power, letting you cast longer without exhaustion.',
    'Spellcraft',
    'Reduce all spell mana costs by 20%. Mana regeneration increased by 15% in combat.'),
  tier3('Mage', 'Mastery', 'Overcharge',
    'Push your magical channels past their safe limits, unleashing spells that burn brighter and hit harder.',
    'Mana Efficiency',
    'Temporarily overclock your magic: next 3 spells deal 175% damage but cost double mana. 40-second cooldown.'),
  tier4('Mage', 'Mastery', 'Arcane Awakening',
    'Achieve a transcendent state of magical awareness — your mastery of the arcane reaches its absolute apex.',
    'Overcharge',
    'Enter Arcane Awakening for 15 seconds: infinite mana, all spells deal 150% damage, and cooldowns are reduced by 50%. 180-second cooldown.'),

  // ── Ranger ────────────────────────────────────────────────────────────────────
  // Archery Branch
  tier1('Ranger', 'Archery', 'Archery',
    'Through countless hours at the range, you have mastered the fundamentals of the bow.',
    'Increase ranged damage by 10% and maximum range by 20%. Critical hit chance with bows increased by 5%.'),
  tier2('Ranger', 'Archery', 'Power Shot',
    'Draw your bowstring to its absolute limit before releasing a penetrating arrow with tremendous force.',
    'Archery',
    'Fire a single shot dealing 175% ranged damage that pierces through up to 3 enemies in a line. 10-second cooldown.'),
  tier3('Ranger', 'Archery', 'Multi-Shot',
    'Loose a volley of arrows in a sweeping arc, filling the air with a storm of deadly projectiles.',
    'Power Shot',
    'Fire 5 arrows in a 45-degree cone, each dealing 60% ranged damage. Enemies hit are slowed by 15% for 3 seconds.'),
  tier4('Ranger', 'Archery', 'Eagle Eye',
    'Your vision transcends ordinary perception, identifying the precise moment and angle for a perfect kill shot.',
    'Multi-Shot',
    'Reveal all enemies\' weak points for 10 seconds. All ranged attacks deal critical damage. Final shot guaranteed to deal 500% damage. 90-second cooldown.'),

  // Tracking Branch
  tier1('Ranger', 'Tracking', 'Track',
    'Read the land like a book — footprints, broken branches, and disturbed earth reveal what others cannot see.',
    'Detect the location of all enemies and NPCs within 50 meters on your minimap. Works through walls and obstacles.'),
  tier2('Ranger', 'Tracking', 'Camouflage',
    'Blend seamlessly into your surroundings, becoming one with the environment while in a stationary position.',
    'Track',
    'Become invisible while standing still. Moving breaks camouflage after 1 second. Attacks from camouflage deal 150% damage. 30-second cooldown.'),
  tier3('Ranger', 'Tracking', 'Ambush',
    'Strike from concealment with devastating efficiency, catching your quarry completely off guard.',
    'Camouflage',
    'After breaking camouflage with an attack, deal an additional 100% bonus damage and apply a 3-second stun. Can only trigger once per camouflage.'),
  tier4('Ranger', 'Tracking', 'Ghost Step',
    'Move through the wilderness like a phantom — silent, invisible, and utterly lethal.',
    'Ambush',
    'Maintain camouflage while moving at full speed for 8 seconds. All attacks during this window deal 200% damage and apply poison. 60-second cooldown.'),

  // Wilderness Branch
  tier1('Ranger', 'Wilderness', 'Nature Lore',
    'A deep bond with the natural world grants you knowledge of flora, fauna, and the rhythms of the wild.',
    'Identify all plants and creatures. Resist nature-based poisons and diseases by 30%. Forage twice as many resources.'),
  tier2('Ranger', 'Wilderness', 'Herb Knowledge',
    'You know which plants heal and which harm — and how to prepare them quickly in the field.',
    'Nature Lore',
    'Craft healing poultices and antidotes from gathered herbs. Double the potency of all consumable healing items.'),
  tier3('Ranger', 'Wilderness', 'Beast Bond',
    'Forge a spiritual connection with wild animals, turning potential predators into unlikely companions.',
    'Herb Knowledge',
    'Tame a wild beast to fight alongside you. Bonded beast gains 50% of your stats and responds to combat commands. Can bond with one beast at a time.'),
  tier4('Ranger', 'Wilderness', 'Wild Instinct',
    'Your senses sharpen to predatory perfection — you sense danger before it arrives and react with animal swiftness.',
    'Beast Bond',
    'Permanently gain: +25% dodge chance, auto-counter the first attack each combat, and your bonded beast gains the ability to sacrifice itself to save you from a fatal blow once per combat.'),

  // ── Rogue ─────────────────────────────────────────────────────────────────────
  // Assassination Branch
  tier1('Rogue', 'Assassination', 'Sneak Attack',
    'Strike from shadow when your enemy least expects it, exploiting every gap in their guard.',
    'Attacks from stealth or behind enemies deal 150% damage and generate no threat for 2 seconds.'),
  tier2('Rogue', 'Assassination', 'Backstab',
    'Drive your blade into the precise point where armor provides no protection — the space between.',
    'Sneak Attack',
    'A devastating strike to the back dealing 250% damage. Target bleeds for 20% weapon damage per second for 5 seconds. Must be behind target.'),
  tier3('Rogue', 'Assassination', 'Vital Strike',
    'Anatomical knowledge guides your blade to arteries, organs, and nerve clusters — wounds that cripple.',
    'Backstab',
    'Strike a vital point: target\'s attack speed reduced by 30% and damage output reduced by 20% for 8 seconds. Deals 180% weapon damage.'),
  tier4('Rogue', 'Assassination', 'Death Mark',
    'Brand your target with a spectral death warrant — they cannot hide, they cannot flee, and they cannot survive.',
    'Vital Strike',
    'Mark an enemy for death. For 15 seconds, you deal 50% bonus damage to the target and your attacks ignore all their defenses. If the target dies while marked, cooldown resets. 45-second cooldown.'),

  // Subtlety Branch
  tier1('Rogue', 'Subtlety', 'Shadow Step',
    'Melt into shadow and reappear at a new position, leaving enemies grasping at empty air.',
    'Teleport up to 15 meters to any location in shadow or darkness. Generates no sound. 8-second cooldown.'),
  tier2('Rogue', 'Subtlety', 'Vanish',
    'Disappear completely from sight in an instant, even while enemies are watching.',
    'Shadow Step',
    'Immediately enter full stealth even in combat. Drop all threat and reset enemy awareness. 45-second cooldown.'),
  tier3('Rogue', 'Subtlety', 'Misdirect',
    'Plant a false trail or throw a distraction to lead your enemies chasing their own tails.',
    'Vanish',
    'Create a decoy that draws enemy attention for 6 seconds while you move freely. Enemies attacking the decoy deal no damage and cannot detect you. 25-second cooldown.'),
  tier4('Rogue', 'Subtlety', 'Ghost Walk',
    'You become a wraith in truth — drifting between shadow and substance, untouchable and unseen.',
    'Misdirect',
    'For 10 seconds become completely intangible: pass through enemies and objects, immune to all damage, and invisible to all detection. Can still attack while phased. 90-second cooldown.'),

  // Skullduggery Branch
  tier1('Rogue', 'Skullduggery', 'Lockpick',
    'Nimble fingers and a keen sense of touch let you coax open locks that keep others out.',
    'Open locked doors and chests without a key. Success rate scales with Agility. Critical success yields bonus loot.'),
  tier2('Rogue', 'Skullduggery', 'Pickpocket',
    'Light fingers and a distracting demeanor let you relieve others of their valuables without their knowledge.',
    'Lockpick',
    'Steal items or gold from NPCs or players without being detected. Higher value items require higher rolls. Caught stealing adds a Wanted status.'),
  tier3('Rogue', 'Skullduggery', 'Disarm Trap',
    'A trained eye spots the telltale signs of a trap — pressure plates, tripwires, and tension mechanisms.',
    'Pickpocket',
    'Detect and disarm all traps in the current room. Disarmed traps can be recovered and redeployed against enemies.'),
  tier4('Rogue', 'Skullduggery', 'Master Thief',
    'You are the apex of your profession — locks whisper their secrets, traps bow before your expertise, and no vault is beyond your reach.',
    'Disarm Trap',
    'Permanently: 100% lockpicking success, pickpocket chance doubled, traps you set deal 300% normal damage. Once per day, can perform a Heist: steal a rare item from any NPC shop or dungeon vault.'),

  // ── Cleric ────────────────────────────────────────────────────────────────────
  // Restoration Branch
  tier1('Cleric', 'Restoration', 'Heal',
    'Channel divine light into a wounded ally, closing wounds and restoring vitality.',
    'Restore 150 health to a target. Efficient and quick — the cornerstone of all restorative magic.'),
  tier2('Cleric', 'Restoration', 'Greater Heal',
    'A more focused and powerful channeling of divine energy that mends even grievous wounds.',
    'Heal',
    'Restore 400 health to a target. Also removes one disease or poison effect. Slightly longer cast time.'),
  tier3('Cleric', 'Restoration', 'Rejuvenate',
    'Suffuse an ally with divine energy that continues working over time, steadily restoring their vitality.',
    'Greater Heal',
    'Apply a regeneration aura to a target, restoring 80 health per second for 10 seconds. Can stack with direct heals.'),
  tier4('Cleric', 'Restoration', 'Divine Restoration',
    'Call upon the full healing power of the divine — a flood of holy light that mends all wounds and purges all afflictions.',
    'Rejuvenate',
    'Fully restore the health of all party members and remove all debuffs, diseases, and curses. Heals for double against the undead. 120-second cooldown.'),

  // Holy Branch
  tier1('Cleric', 'Holy', 'Holy Light',
    'Call down a beam of holy radiance that damages undead and evil creatures while healing the faithful.',
    'Deal 120 holy damage to undead/evil targets or heal 120 health to allies. Dual-purpose and mana-efficient.'),
  tier2('Cleric', 'Holy', 'Smite',
    'Strike an enemy with a focused bolt of divine judgment, burning away corruption and evil.',
    'Holy Light',
    'Hurl a bolt of holy energy dealing 200 holy damage and applying Holy Burn, causing 30 additional damage per second for 5 seconds.'),
  tier3('Cleric', 'Holy', 'Sacred Flame',
    'Conjure a column of sacred fire that scorches evil and purifies the area of corruption.',
    'Smite',
    'Call down a pillar of holy fire at a target location, dealing 300 area damage and consecrating the ground for 10 seconds. Undead taking 50% extra damage.'),
  tier4('Cleric', 'Holy', 'Divine Wrath',
    'Serve as the vessel for pure divine anger — a devastating judgment upon all who stand against the light.',
    'Sacred Flame',
    'Channel divine wrath for 3 seconds, then release it in a shockwave dealing 600 holy damage to all enemies in range and converting 20% of damage dealt into healing for your party. 90-second cooldown.'),

  // Protection Branch
  tier1('Cleric', 'Protection', 'Divine Protection',
    'Wrap an ally in holy light, providing a temporary barrier against incoming harm.',
    'Apply a divine shield absorbing 200 damage to a target. Lasts until depleted or 15 seconds, whichever comes first.'),
  tier2('Cleric', 'Protection', 'Blessing',
    'Bestow a holy blessing that bolsters an ally\'s natural resistances and fortifies their spirit.',
    'Divine Protection',
    'Bless a target, granting +15% to all resistances and +10% to maximum health for 30 seconds. Multiple blessings can coexist.'),
  tier3('Cleric', 'Protection', 'Holy Shield',
    'Manifest a shield of pure divine energy that deflects both physical and magical harm.',
    'Blessing',
    'Grant a target an indestructible holy shield lasting 8 seconds. During this time, the target takes no damage but cannot attack. Useful for protecting a critically wounded ally.'),
  tier4('Cleric', 'Protection', 'Sanctuary',
    'Create a zone of absolute divine sanctuary where no evil can tread and no harm can enter.',
    'Holy Shield',
    'Consecrate an area for 20 seconds: allies within take no damage, enemies entering are repelled and take 150 holy damage per second. 120-second cooldown.'),

  // ── Paladin ───────────────────────────────────────────────────────────────────
  // Holy Combat Branch
  tier1('Paladin', 'Holy Combat', 'Holy Strike',
    'Infuse each weapon strike with divine energy, making your blows carry the weight of righteous conviction.',
    'Melee attacks deal an additional 25 holy damage and generate Holy Power. Holy Power fuels more advanced abilities.'),
  tier2('Paladin', 'Holy Combat', 'Crusader\'s Blow',
    'A mighty two-handed strike imbued with crusader\'s zeal, thundering against evil with irresistible force.',
    'Holy Strike',
    'A powerful melee attack dealing 200% weapon damage plus 80 holy damage. Reduces target\'s holy resistance by 20% for 10 seconds.'),
  tier3('Paladin', 'Holy Combat', 'Consecrate',
    'Sanctify the ground beneath your feet, making it holy ground where evil cannot prosper.',
    'Crusader\'s Blow',
    'Consecrate the area around you for 12 seconds. Allies within gain +20% damage; enemies within take 50 holy damage per second and have their movement slowed by 25%.'),
  tier4('Paladin', 'Holy Combat', 'Holy Avenger',
    'Become the embodiment of holy vengeance — every strike resonates with righteous power that cannot be denied.',
    'Consecrate',
    'For 15 seconds, all melee attacks deal 300% holy damage, heal you for 20% of damage dealt, and execute enemies below 25% health. The earth trembles before your advance. 90-second cooldown.'),

  // Devotion Branch
  tier1('Paladin', 'Devotion', 'Lay on Hands',
    'Channel healing energy through your touch, restoring vitality to the gravely wounded.',
    'Touch an ally to restore 300 health. Can also be cast on yourself. Once per combat.'),
  tier2('Paladin', 'Devotion', 'Aura of Courage',
    'Radiate an aura of holy courage that bolsters nearby allies against fear and despondency.',
    'Lay on Hands',
    'Passive aura: nearby allies are immune to fear and morale debuffs and gain +10% damage. Radius increases with character level.'),
  tier3('Paladin', 'Devotion', 'Purify',
    'Burn away corruption, disease, and dark magic with a surge of purifying divine light.',
    'Aura of Courage',
    'Remove all negative status effects from a target and grant them immunity to curses and diseases for 8 seconds. Can cleanse effects that are normally incurable. 15-second cooldown.'),
  tier4('Paladin', 'Devotion', 'Divine Shield',
    'Surround yourself with an impenetrable barrier of divine light, becoming briefly invulnerable.',
    'Purify',
    'Envelop yourself in a divine shield for 8 seconds: complete immunity to all damage and harmful effects. All attacks during this period deal maximum holy damage. 90-second cooldown.'),

  // Oath Branch
  tier1('Paladin', 'Oath', 'Divine Aura',
    'Your unwavering faith radiates outward as a calming, protective energy that covers your allies.',
    'Passive: all party members within 10 meters gain +50 maximum health and +5% to all resistances.'),
  tier2('Paladin', 'Oath', 'Righteous Fury',
    'When the righteous are threatened, holy rage ignites within you, driving you to fight harder.',
    'Divine Aura',
    'When an ally falls below 30% health, gain a 25% damage and 20% attack speed bonus for 8 seconds. Triggers once per 30 seconds.'),
  tier3('Paladin', 'Oath', 'Judgment',
    'Deliver divine judgment upon a sinner, marking them with holy wrath that amplifies all damage they receive.',
    'Righteous Fury',
    'Mark an enemy with Divine Judgment for 10 seconds. The target takes 30% increased damage from all sources and cannot flee or use teleport abilities.'),
  tier4('Paladin', 'Oath', 'Sacred Vow',
    'Make a sacred vow to protect your allies to the last — a covenant between warrior and divinity.',
    'Judgment',
    'Vow to protect your party: for 20 seconds, you absorb 40% of all damage your party members take. You cannot die during this period and all absorbed damage is converted to Holy Power. 120-second cooldown.'),

  // ── Bard ──────────────────────────────────────────────────────────────────────
  // Performance Branch
  tier1('Bard', 'Performance', 'Inspire',
    'Strike up a stirring tune that fills your allies with renewed purpose and fighting spirit.',
    'Play a motivating melody granting all party members +10% damage and +5% movement speed for 20 seconds.'),
  tier2('Bard', 'Performance', 'Battle Hymn',
    'Compose and perform a powerful war hymn that transforms the chaos of battle into a symphony of victory.',
    'Inspire',
    'Channel a battle hymn for 15 seconds. Allies deal 20% more damage and regenerate 5% health per second while the music plays. Interrupted if you take damage.'),
  tier3('Bard', 'Performance', 'Epic Ballad',
    'Weave a legendary tale of heroism into song, supercharging your allies with mythic conviction.',
    'Battle Hymn',
    'Perform an epic ballad that grants each party member a unique 30% stat bonus based on their class for 25 seconds. Cannot be interrupted by damage.'),
  tier4('Bard', 'Performance', 'Legend\'s Song',
    'Sing the Song of Legend — a composition of such power that it reshapes reality around those who hear it.',
    'Epic Ballad',
    'A 3-second masterwork performance: all party members gain 100% stats, full health restoration, and all ability cooldowns reset. Enemies nearby are paralyzed for 5 seconds in awe. 180-second cooldown.'),

  // Enchantment Branch
  tier1('Bard', 'Enchantment', 'Charm',
    'Weave a subtle enchantment into your words and music, making those around you predisposed to your desires.',
    'Charm one NPC or player for 15 seconds, making them fight for you and preventing them from attacking allies.'),
  tier2('Bard', 'Enchantment', 'Mesmerize',
    'Play a hypnotic melody that traps a target in a state of blissful, immobile trance.',
    'Charm',
    'Mesmerize a target for 8 seconds: they are rooted and unable to take any action. Breaking the trance with damage deals 150% bonus damage. 20-second cooldown.'),
  tier3('Bard', 'Enchantment', 'Mass Charm',
    'Expand your enchanting influence outward in a wave of irresistible compulsion.',
    'Mesmerize',
    'Charm all enemies within 12 meters simultaneously for 6 seconds. Charmed enemies fight each other instead. 45-second cooldown.'),
  tier4('Bard', 'Enchantment', 'Soul Song',
    'Play music so beautiful and profound that it reaches into the souls of all who hear it, reshaping their very will.',
    'Mass Charm',
    'For 10 seconds, all enemies in range are permanently converted to your side (they become friendly NPCs). After the effect ends they return to neutral. Once per combat. 150-second cooldown.'),

  // Healing Arts Branch
  tier1('Bard', 'Healing Arts', 'Song of Healing',
    'Weave restorative harmonics into a gentle melody that soothes wounds and relieves pain.',
    'Play a healing song that restores 80 health per second to all nearby allies for 10 seconds.'),
  tier2('Bard', 'Healing Arts', 'Restorative Melody',
    'A more complex composition that targets specific ailments alongside general healing.',
    'Song of Healing',
    'Heal all party members for 200 health instantly and remove one debuff from each target. 15-second cooldown.'),
  tier3('Bard', 'Healing Arts', 'Aria of Life',
    'Perform a soaring aria that floods the battlefield with healing energy, mending wounds both old and fresh.',
    'Restorative Melody',
    'An area-of-effect heal restoring 300 health to all allies within 20 meters and granting a 150-health shield for 8 seconds.'),
  tier4('Bard', 'Healing Arts', 'Chorus of Revival',
    'The most powerful healing composition in existence — a chorus that can snatch lives back from the very brink of death.',
    'Aria of Life',
    'Revive all fallen party members with full health and grant everyone 10 seconds of death immunity. Fully heals all living members simultaneously. 180-second cooldown.'),

  // ── Berserker ─────────────────────────────────────────────────────────────────
  // Rage Branch
  tier1('Berserker', 'Rage', 'Berserker Rage',
    'Tap into the primal fury that slumbers beneath the surface, trading defense for devastating offense.',
    'Enter a rage state for 15 seconds: +30% damage, +20% attack speed, -20% damage reduction. Rage is fueled by taking damage.'),
  tier2('Berserker', 'Rage', 'Blood Frenzy',
    'The sight of your own blood doesn\'t slow you down — it ignites a terrifying frenzy.',
    'Berserker Rage',
    'While below 50% health, gain an additional 40% damage bonus and 15% lifesteal. Rage cannot be interrupted while Blood Frenzy is active.'),
  tier3('Berserker', 'Rage', 'Savage Roar',
    'Unleash a primal roar that shakes the earth and floods your body with unstoppable fury.',
    'Blood Frenzy',
    'Release a savage roar: grants 200% rage generation for 10 seconds, reduces all cooldowns by 5 seconds, and causes weaker enemies to flee in terror. 30-second cooldown.'),
  tier4('Berserker', 'Rage', 'Primal Fury',
    'Transcend ordinary rage and become an avatar of pure, unchained primal fury — a force of nature made flesh.',
    'Savage Roar',
    'For 20 seconds: unlimited rage, 400% damage, immunity to all crowd control, and any enemy you kill explodes dealing 200% damage to nearby foes. The ground cracks beneath each step. 120-second cooldown.'),

  // Offense Branch (Berserker)
  tier1('Berserker', 'Offense', 'Reckless Attack',
    'Abandon all caution and throw your entire body into each attack with reckless abandon.',
    'All attacks deal 20% more damage but you have 10% reduced defense. The tradeoff of a true berserker.'),
  tier2('Berserker', 'Offense', 'Wild Swing',
    'A powerful, uncontrolled swing that can devastate multiple enemies at the cost of precision.',
    'Reckless Attack',
    'A wide, sweeping strike hitting all enemies in front of you for 120% weapon damage each. Miss rate increased by 10% but damage ignores 25% of armor.'),
  tier3('Berserker', 'Offense', 'Rampage',
    'Launch into a frenzied series of strikes, each one stronger than the last as your fury builds.',
    'Wild Swing',
    'Strike a target 6 times rapidly, each hit dealing 10% more damage than the last (60%, 70%, 80%, 90%, 100%, 110%). 15-second cooldown.'),
  tier4('Berserker', 'Offense', 'Annihilate',
    'Channel everything — every ounce of rage, every drop of fury — into a single annihilating blow.',
    'Rampage',
    'Wind up for 1.5 seconds then unleash a blow dealing 500% weapon damage that destroys shields, ignores all armor, and sends targets flying 10 meters. 60-second cooldown.'),

  // Toughness Branch
  tier1('Berserker', 'Toughness', 'Intimidate',
    'Your very presence radiates menace — enemies think twice before engaging a berserker of your reputation.',
    'At the start of combat, all enemies within 10 meters have a 30% chance to be frightened for 3 seconds. +15% max health permanently.'),
  tier2('Berserker', 'Toughness', 'Pain Threshold',
    'A lifetime of punishment has taught your body to absorb damage that would incapacitate others.',
    'Intimidate',
    'Reduce all incoming damage by 15%. You no longer suffer movement penalties from being wounded. Your roars and shouts are amplified.'),
  tier3('Berserker', 'Toughness', 'Undying Fury',
    'Your will to fight is so powerful that death itself hesitates to claim you.',
    'Pain Threshold',
    'When you would be killed, instead survive at 1 health and gain a 10-second immunity to death. This effect has a 90-second internal cooldown.'),
  tier4('Berserker', 'Toughness', 'Last Stand',
    'When all seems lost, the berserker does not break. The berserker becomes something the enemy should truly fear.',
    'Undying Fury',
    'When health drops below 15%, trigger Last Stand: gain 100% damage, 50% damage reduction, and full rage for 15 seconds. After Last Stand ends, regenerate 30% health. 120-second cooldown.'),

  // ── Shaman ────────────────────────────────────────────────────────────────────
  // Elements Branch
  tier1('Shaman', 'Elements', 'Spirit Call',
    'Attune yourself to the primal elements, calling upon their raw power to shape the battlefield.',
    'Summon elemental energy that boosts all elemental spell damage by 15% for 20 seconds. Identifies elemental weaknesses of enemies.'),
  tier2('Shaman', 'Elements', 'Earth Hex',
    'Channel the grinding weight of earth into a debilitating hex that roots and crushes your enemies.',
    'Spirit Call',
    'Bind a target in earthen stone for 5 seconds, then shatter it dealing 250 earth damage. While bound, target takes 25% more damage from all sources.'),
  tier3('Shaman', 'Elements', 'Flame Burst',
    'Draw heat from volcanic earth and hurl a burst of primal fire that consumes everything it touches.',
    'Earth Hex',
    'Detonate a burst of elemental fire at a target location, dealing 300 fire damage to all enemies within 8 meters and applying a burning debuff dealing 50 fire damage per second for 5 seconds.'),
  tier4('Shaman', 'Elements', 'Storm Calling',
    'Become the nexus of a catastrophic elemental storm, calling down the full wrath of sky, earth, and flame.',
    'Flame Burst',
    'Summon a massive elemental storm for 15 seconds: lightning strikes random enemies every second for 200 damage, fire tornadoes chase enemies, and earthquakes slow movement by 50%. 120-second cooldown.'),

  // Ancestry Branch
  tier1('Shaman', 'Ancestry', 'Ancestral Blessing',
    'Call upon your ancestors to lend their wisdom and protection to your endeavors.',
    'Invoke ancestral blessing: +15% to all stats for 20 seconds. The blessing of the elders guides your hand.'),
  tier2('Shaman', 'Ancestry', 'Spirit Walk',
    'Temporarily step into the spirit world, becoming intangible and able to perceive things hidden to mortal eyes.',
    'Ancestral Blessing',
    'Enter the spirit world for 8 seconds: become invisible and untouchable, see invisible enemies and hidden traps, move through solid objects. 35-second cooldown.'),
  tier3('Shaman', 'Ancestry', 'Ancestor\'s Shield',
    'Manifest the spiritual shields of your ancestors, layering ancient protection over your living body.',
    'Spirit Walk',
    'Summon ancestral spirits to form a shield absorbing 600 damage. When the shield breaks, spirits explode dealing 200 damage to nearby enemies. 25-second cooldown.'),
  tier4('Shaman', 'Ancestry', 'Ancient Power',
    'Briefly become the vessel for the collective power of all your ancestors — a conduit for ageless might.',
    'Ancestor\'s Shield',
    'Channel Ancient Power for 20 seconds: all abilities deal 200% damage, ancestral spirits fight alongside you, and you gain the resistances of all your ancestors combined. Upon ending, gain immunity to one instance of damage. 150-second cooldown.'),

  // Totems Branch
  tier1('Shaman', 'Totems', 'Earth Totem',
    'Plant an earth totem that anchors and strengthens those who stand near it.',
    'Plant an Earth Totem lasting 60 seconds. Nearby allies gain +100 maximum health and +10% physical resistance.'),
  tier2('Shaman', 'Totems', 'Spirit Totem',
    'Plant a spirit totem that channels healing energy from the spirit world into the living.',
    'Earth Totem',
    'Plant a Spirit Totem lasting 45 seconds. Heals all nearby allies for 60 health per second and cleanses one debuff every 5 seconds.'),
  tier3('Shaman', 'Totems', 'War Totem',
    'Plant a war totem that channels ancestral aggression, driving nearby allies into a combat frenzy.',
    'Spirit Totem',
    'Plant a War Totem lasting 30 seconds. Nearby allies gain +25% damage and +15% attack speed. Enemies who enter totem range are slowed by 20%.'),
  tier4('Shaman', 'Totems', 'Elder Totem',
    'Plant the Elder Totem, said to contain the essence of the oldest and most powerful shaman ancestors.',
    'War Totem',
    'Plant an Elder Totem combining all totem effects: health, healing, damage, and resistance bonuses. Lasts 60 seconds and periodically calls ancestral spirits to attack enemies. Once per combat. 120-second cooldown.'),

  // ── Universal Skills ──────────────────────────────────────────────────────────
  universal('Exploration',
    'A trained eye for the world reveals paths and secrets invisible to less experienced travelers.',
    'Discover 25% more hidden locations, secret doors, and treasure caches. Reveal extra map details automatically.',
    1),
  universal('Bartering',
    'Silver-tongued negotiation and market savvy help you get better deals from merchants.',
    'Buy items from vendors for 15% less gold and sell items for 15% more gold.',
    1, [{ stat: 'charisma', value: 3 }]),
  universal('First Aid',
    'Basic field medicine can mean the difference between life and death when no healer is present.',
    'Use bandages and medical supplies to restore 150 health out of combat. Stops minor bleeding effects.',
    1),
  universal('Lore',
    'Knowledge of history, legend, and arcane theory provides insight into the world\'s deepest mysteries.',
    'Identify unknown items, artifacts, and creatures automatically. Gain bonus experience from lore-based quests.',
    1),
  universal('Swimming',
    'Mastery of aquatic movement opens up routes and locations inaccessible to landlocked adventurers.',
    'Swim at full movement speed without fatigue. Access underwater locations and hold breath for 3 minutes.',
    1),
  universal('Endurance',
    'A relentless training regimen has conditioned your body to push past ordinary limits.',
    'Stamina regeneration rate doubled. Maximum stamina increased by 20%. Sprint duration increased by 50%.',
    1),
  universal('Alchemy Basics',
    'Foundational knowledge of potions, reagents, and alchemical processes opens a world of self-sufficiency.',
    'Craft basic potions from raw ingredients. Potions you craft have 20% increased potency.',
    1),
  universal('Blacksmithing Basics',
    'The fundamental skills of the forge — shaping metal into tools, weapons, and armor.',
    'Craft basic metal equipment. Repair your own gear without a blacksmith NPC.',
    1),
  universal('Tailoring Basics',
    'Thread, needle, and cloth — the humble tools that can produce armor, bags, and fine garments.',
    'Craft cloth armor and accessories. Create extra-large bags for additional inventory space.',
    1),
  universal('Herbalism',
    'The art of identifying, harvesting, and preserving plants for use in alchemy and cooking.',
    'Identify and harvest herbs in the wild. Gathered herbs are 50% more potent when used in crafting.',
    1),
];

// ─── Seed Function ────────────────────────────────────────────────────────────

/**
 * Seed the skill_catalog table.
 * Uses a multi-pass approach to correctly resolve prerequisite IDs:
 *   Pass 1: Insert/update all tier 1 skills and universal skills, build name→id map.
 *   Pass 2: Insert/update tier 2 skills (prereq = tier 1 sibling in same branch).
 *   Pass 3: Insert/update tier 3 skills (prereq = tier 2 sibling).
 *   Pass 4: Insert/update tier 4 skills (prereq = tier 3 sibling).
 *
 * @param {Object} db - mysql2 connection (query returns rows directly)
 * @returns {Promise<{total: number, inserted: number, updated: number}>}
 */
async function seedSkillCatalog(db) {
  const nameToId = new Map();
  let inserted = 0;
  let updated = 0;

  // Process skills in tier order so prerequisites are always inserted first
  const tiers = [1, 2, 3, 4];

  for (const pass of tiers) {
    const batch = pass === 1
      ? SKILL_CATALOG.filter(s => s.tier === 1)
      : SKILL_CATALOG.filter(s => s.tier === pass);

    for (const skill of batch) {
      const prereqId = skill.prereqName ? (nameToId.get(skill.prereqName) || null) : null;

      const result = await db.query(
        `INSERT INTO skill_catalog
          (name, description, class_name, branch, tier, prerequisite_skill_id, max_rank, sp_cost, required_level, effects_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           description = VALUES(description),
           class_name = VALUES(class_name),
           branch = VALUES(branch),
           tier = VALUES(tier),
           prerequisite_skill_id = VALUES(prerequisite_skill_id),
           max_rank = VALUES(max_rank),
           sp_cost = VALUES(sp_cost),
           required_level = VALUES(required_level),
           effects_json = VALUES(effects_json)`,
        [
          skill.name,
          skill.description,
          skill.class_name || null,
          skill.branch || null,
          skill.tier,
          prereqId,
          skill.max_rank,
          skill.sp_cost,
          skill.required_level,
          skill.effects_json
        ]
      );

      // insertId is the id on INSERT, or 0 on UPDATE (no change), or row id on UPDATE (with change)
      if (result.insertId && result.insertId > 0 && result.affectedRows === 1) {
        // Fresh insert
        nameToId.set(skill.name, result.insertId);
        inserted++;
      } else {
        // Duplicate — fetch the actual id
        const row = await db.queryOne('SELECT id FROM skill_catalog WHERE name = ?', [skill.name]);
        if (row) nameToId.set(skill.name, row.id);
        updated++;
      }
    }
  }

  return { total: SKILL_CATALOG.length, inserted, updated };
}

module.exports = { SKILL_CATALOG, seedSkillCatalog };
