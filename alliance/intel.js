// Card summaries checked against TI4_map_generator_bot, data/leaders/{pok,te_leaders}.json.
// The last three columns are Council planning advice, never rules text.
window.AllianceIntel=(()=>{
 const deck=[
 ['Dirzuga Rophal','When an opponent activates a system containing your production unit, you may produce one unit there.','Budget for forward builds','Grow infantry at the front','Do not strand production behind the push'],
 ['Rear Admiral Farran','After one of your units sustains damage, you may collect a trade good.','Reserve resources for repairs and replacements','Lead with durable capital ships','Watch for effects that bypass sustain'],
 ['Rowl Sarrig','You may place newly produced fighters and infantry at any of your unblocked space docks.','Move production toward new income','Follow the floating docks','Protect the docks from blockades'],
 ['Magmus','Spending a strategy token lets you gain one trade good afterward.','Budget for the strategy secondaries','Screen the War Sun','An unsupported flagship push leaves a costly hole'],
 ['Gila the Silvertongue','When voting, each trade good you spend buys two more votes.','Broker trades with opponents','Finance timely reinforcements','Trading only with your ally will not wash commodities'],
 ['Claire Gibson','At the start of ground combat on your planet, you may add one infantry from reinforcements.','Budget for repeated deployments','Garrison contested planets','Keep transport capacity available'],
 ['Sai Seravus','After movement, each capacity ship that crossed a wormhole can receive a reserve fighter if space remains in the active system.','Leave capacity for reinforcements','Threaten remote approaches','Defend the return route'],
 ['2RAM','Planetary Shield units cannot stop your bombardment.','Save for dreadnoughts','Soften defended landing sites','Do not forget the troops needed to claim them'],
 ["S’ula Mentarion",'Winning space combat lets you demand a promissory note of the opponent’s choice from their hand.','Leverage opponents’ trading','Pressure exposed ships','Pick fights you can afford to finish'],
 ['M’aban Ω','You may inspect neighboring hands of promissory notes and both ends of the agenda deck.','Protect fighter production','Use initiative to secure an opening','Do not outrun capacity'],
 ['Nekro Acidos','After gaining a technology, you may draw an action card.','Plan around combat access to technology','Target useful enemy fleets','An isolated start can leave you behind'],
 ["G’hom Sek’kus",'When committing, take up to one ground force per planet in the active system and eligible adjacent systems without your tokens.','Invest in infantry','Stage invasions on neighboring planets','Check adjacent command tokens first'],
 ['Agnlan Oln','After rolling for a unit ability, you may reroll any of those dice.','Plan the research budget early','Exploit unit abilities','Protect vulnerable early fleets'],
 ['Rickar Rickani','Your combat rolls get +2 at Mecatol Rex, in your home system and in systems with legendary planets.','Budget for central expansion','Hold critical terrain','Do not leave home exposed'],
 ['Elder Qanoj','Each planet exhausted for votes adds one more vote. Effects cannot bar you from voting.','Reserve influence for tokens','Layer cannon coverage','Static defences cannot chase points'],
 ['Brother Omar Ω','Provides a green prerequisite. Return an infantry to bypass prerequisites when researching technology another player owns.','Protect infantry reserves','Threaten decisive ground battles','Check the infantry cost before committing'],
 ['So Ata','When an opponent activates a system with your units, you may inspect their action cards, promissory notes or secret objectives.','Keep actions in reserve','Stall for a safe strike','Stalling alone does not score'],
 ['Trrakan Aun Zulok','When rolling for a unit ability, one participating unit may roll an extra die.','Stretch the fleet budget with destroyers','Screen against fighters','Do not mistake screening for staying power'],
 ['Xuange','After another player moves ships into a system with your command token, you may return it to reinforcements.','Negotiate access','Cover transit lanes','Do not depend on another player moving'],
 ['Il Na Viroset','You may activate a system already containing your token. Return both tokens to reinforcements and end your turn.','Budget for activations','Reopen a contested system','Clearing the token costs a turn'],
 ['Dart and Tai','After taking a planet previously controlled by another player, you may explore it.','Seek exploration value','Plan planet captures','Do not count on a specific draw'],
 ['Navarch Feng','You can produce your flagship without a resource payment.','Keep production access open','Project flagship pressure','A free rebuild still needs production'],
 ['Tungstantus','When one or more units use Production, you may gain one trade good.','Schedule production often','Anchor the front with installations','Watch for bypass routes'],
 ['That Which Molds Flesh','When producing fighters or infantry, exclude up to two from the production limit.','Budget for swarm units','Turn captures into pressure','Extra production capacity is not free material'],
 ['Suffi An','After performing a component action, you may take another action.','Reserve resources for action chains','Combine setup with a strike','Check action timing first'],
 ['Nip and Tuck','Sabotage cannot cancel your action cards. Nekro cannot put assimilator tokens on your components.','Protect the action-card supply','Hold threatened strongholds','Card protection does not replace fleet strength'],
 ['Aello','When another player pays resources for research, they may discount it by one. If they do, gain a commodity or convert one to a trade good.','Negotiate research discounts','Maintain a defensive reserve','Other players can decline'],
 ['Ahk Siever','After any combat, gain a commodity or turn one of yours into a trade good.','Look for income after combat','Pick asymmetric engagements','Do not fight solely for the payout'],
 ['Watchful Ojz','On declaring retreat, immediately retreat up to two ships to an adjacent system without another player’s ships. Place a reserve command token there.','Keep trade routes open','Plan fallback lanes','Verify an exit before combat'],
 ['Captain Aroz / Aroz Hollow','Firmament may treat planets in systems with its ships as controlled for secret objectives. On the Obsidian side, combat rolls in the Fracture get +1.','Budget for the identity change','Position for secret objectives','Check which side is active']
 ];
 const rules='https://images-cdn.fantasyflightgames.com/filer_public/ca/e7/cae7706f-cdb5-4ee1-a20c-7f76a13d135c/te_rulebook_web.pdf#page=13';
 const quick=[
 ['Setup','Take your partner’s Alliance reference. With Prophecy of Kings, purge the Alliance note and unlock commanders immediately. A Mahact ally contributes a reinforcement token to Mahact’s fleet pool.'],
 ['Movement','Share systems and land on allied planets without combat or changing ownership. Join a simultaneous tactical action when your partner activates a system by placing your own tactic token there.'],
 ['Abilities','Agents can target allies. For game effects, allied units are neither yours nor another player’s. Activating a system containing allied units, planets or tokens does not trigger abilities keyed to another player’s presence.'],
 ['Capacity','With permission, use capacity to carry, support and commit allied fighters and ground forces.'],
 ['Combat','Combine eligible combat and unit ability rolls. Agree which units take incoming hits. The active player settles disagreements. Your unit abilities do not affect your ally.'],
 ['Deals','Commodities stay commodities between allies. You can receive each other’s promissory notes but cannot play them.'],
 ['Planets','When an effect permits command token redistribution, exchange planet cards only if the recipient has a ground force or structure there. Preserve exhaustion and skip control triggers.'],
 ['Scoring','Allied planets count for abilities but cannot be exhausted by you or counted for objectives or the Imperial point. An ally holding a planet prevents your elimination.'],
 ['Victory','Track VP separately. One player needs 14, the other at least 10. Neither 14 + 9 nor 12 + 12 qualifies.']
 ];
 function card(f){
   if(!f||f.exp==='ds')return null;
   return deck[({base:0,pok:17,te:24})[f.exp]+Number(f.id.split('-')[1])]||null;
 }
 return {card,rules,quick};
})();
