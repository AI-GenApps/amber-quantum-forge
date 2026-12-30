import type { CatalogEntry } from "./types";

const steps: Record<string, CatalogEntry["steps"]> = {
  "track-racers": [
    "Win 2 races of 3 laps each.",
    "Hold your half to speed up, lift to slow down.",
    "Ease off before bends: flames mean you will spin out.",
  ],
  "knife-toss": [
    "Be first to 20 points.",
    "Tap your half to throw a blade into the spinning log.",
    "A clean stick scores 1; hitting a blade costs 1.",
  ],
  "bow-rush": [
    "Pop 70 targets before the other side does.",
    "Slide to aim, hold until the ring fills, lift to fire.",
    "Gold targets count 2.",
  ],
  "castle-smash": [
    "Be first to 15 points.",
    "Hold to charge the cannon, lift to fire farther.",
    "Smash soldiers to score; any that reach your wall score for the sender.",
  ],
  "beat-match": [
    "Have the most points when the song ends.",
    "Tap each pad as its note arrives.",
    "Perfect +2, Good +1; a miss or wrong tap costs 1.",
  ],
  "flip-runner": [
    "Outlast the other runner; win 3 rounds.",
    "Tap your half to flip to the other wall.",
    "Dodge gaps and spikes: one hit and you are out.",
  ],
  "quick-shot": [
    "Be first to 10 points.",
    "Tap once to lock sideways, again to lock height and fire.",
    "Big boards score 1, small boards score 2.",
  ],
  "spot-kicks": [
    "Be first to 5 goals, checked after each pair of kicks.",
    "Swipe left, up or right to kick or to dive.",
    "Matching sides is a save; roles swap every kick.",
  ],
  "snow-fight": [
    "Empty the other side's health to take a round; win 2.",
    "Drag back from your thrower, lift to throw.",
    "Lob over the mound: a direct hit does the most damage.",
  ],
  "bullseye-bow": [
    "Score the most with 6 arrows each, over three ends.",
    "Drag to move the swaying sight, lift to shoot.",
    "Allow for the wind; the gold centre scores 10.",
  ],
  "putt-shot": [
    "Take the fewest strokes over five holes.",
    "Press your ball, pull back and lift to lob it.",
    "You get 3 tries a hole; a miss counts 4.",
  ],
  "cup-toss": [
    "Clear all 6 of your cups first.",
    "Swipe up to toss; longer, quicker swipes go farther.",
    "Two balls a turn; a ball in a cup removes it.",
  ],
  "dart-board": [
    "Count down from 301 to exactly zero.",
    "Drag the swaying sight, lift to throw 3 darts.",
    "Going past zero voids the turn; after 12 rounds, lowest wins.",
  ],
  "bamboo-slice": [
    "Cut all 7 of the other side's canes first.",
    "Swipe up from the star to throw it.",
    "Bow your swipe to curve the star.",
  ],
  "sling-puck": [
    "Get all 4 of your pucks across first.",
    "Press a puck, pull back and lift to flick it.",
    "Aim through the gap; a puck counts once it rests across.",
  ],
  "mini-golf": [
    "Win holes; lead by 2 points, or lead after hole 9.",
    "Press your ball, pull back and lift to putt.",
    "Fewer strokes wins the hole.",
  ],
  "ten-pin-bowling": [
    "Score the most over four frames.",
    "Press to place the ball, swipe up to roll; curve for hook.",
    "Strikes and spares add bonus pins.",
  ],
  "power-kick-golf": [
    "Score the most points over five holes.",
    "Press around the ball to set the angle, lift to kick at the right power.",
    "Hole in 1 kick scores 3, in 2 scores 2, in 3 scores 1.",
  ],
  "bag-toss": [
    "Be first to 11 points.",
    "Swipe up to throw; longer, quicker swipes slide farther.",
    "Hole 3, board 1; only the round's lead counts.",
  ],
  "rocket-barrage": [
    "Be first to 10 hits.",
    "Tap your half to fire along the sweeping aim.",
    "Rockets bounce off a side wall; the coin is a bonus hit.",
  ],
  "court-hop": [
    "Be first to 5 points.",
    "Tap your half to hop; the racket swings with you.",
    "Hit with the middle of the racket for a fast return.",
  ],
  "spinner-bowl": [
    "Win 4 rounds.",
    "Press and drag in your half to steer your top.",
    "Bump the other top over the rim.",
  ],
  "shield-fleet": [
    "Be first to 10 hits.",
    "Drag left and right to slide your shield.",
    "Boats fire by themselves; a ball past the shield is a hit.",
  ],
  "crab-volley": [
    "Be first to 5 points.",
    "Press and drag; your crab runs there and hits by itself.",
    "Land the ball on the other side of the net.",
  ],
  "crown-chase": [
    "Bank 15 seconds with the crown; win 2 rounds.",
    "Press and drag to run.",
    "Touch the holder to steal the crown.",
  ],
  "fish-dash": [
    "Outlast the other fish; win 2 rounds.",
    "Drag left and right in your half to steer.",
    "Coral slows you; the chasers put you out.",
  ],
  "cracking-ice": [
    "Be the last one on the ice; win 3 rounds.",
    "Press and drag to run.",
    "Tiles you step on break, so keep moving.",
  ],
  "cab-dash": [
    "Reach the finish first; win 2 races.",
    "Swipe left or right to change lane, up to jump.",
    "A crash costs speed and time.",
  ],
  "spike-grid": [
    "Avoid the spikes; win 3 rounds.",
    "Swipe to hop one tile.",
    "Watch for warnings and hide behind stones.",
  ],
  "star-catcher": [
    "Be first to 7 stars.",
    "Press and drag to steer your comet.",
    "Black holes cost a star and stun you.",
  ],
  "ice-waddle": [
    "Be first to 30 fish.",
    "Press and drag to walk, lift to slide.",
    "Keep out of the hole.",
  ],
  "critter-stack": [
    "Keep the shared tower standing; the first to topple a critter off loses the round.",
    "On your turn drag to slide the critter, tap to turn it, then press DROP.",
    "Win 2 rounds out of 3.",
  ],
  "tank-duel": [
    "Take all 3 hit points from the other tank.",
    "Left thumb drives, right thumb aims and fires. With one stick the turret aims itself.",
    "Be the last tank standing and win 2 rounds out of 3.",
  ],
  "cop-and-robber": [
    "As the robber grab coins; as the cop catch the robber with your light.",
    "Press in your half and drag to steer. Roles swap after the first leg.",
    "Hold more coins after both 25 second legs.",
  ],
  "frog-flies": [
    "Catch the fly with your tongue before the other frog does.",
    "Drag in your half to slide, tap to shoot. Misses give the other side a point.",
    "Be first to 10 points.",
  ],
  "beetle-ball": [
    "Push the mud ball into your own base strip.",
    "Press in your half and drag to steer, and stay away from the corner mites.",
    "Be first to 3 goals, or lead after 5 rounds.",
  ],
  "flow-hoops": [
    "Guide your ball up through the hoop in your own tank.",
    "Tap the left button to push up and right, the right button to push up and left.",
    "Be first to 15 balls.",
  ],
  "wobble-stack": [
    "Keep the shared tower standing; the first to spill a blob off loses the round.",
    "On your turn drag to slide the blob, tap to turn it, then press DROP.",
    "Win 2 rounds out of 3.",
  ],
  "brick-rally": [
    "Get a ball past the other paddle while you keep both balls in play.",
    "Drag left and right in your half to slide your paddle.",
    "Be first to 5 points.",
  ],
  "table-tennis": [
    "Send the ball past the other side's end line.",
    "Drag your racket; a quick swing through the ball adds speed and spin.",
    "Be first to 7 points.",
  ],
  "bumper-arena": [
    "Shove the other cart off the shrinking deck.",
    "Press in your half and drag to steer; let go to glide.",
    "Win 2 rounds out of 3.",
  ],
  "beach-ball": [
    "Bump the big ball over the other side's end line.",
    "Press and drag to swim, tap with a second finger to dash.",
    "Be first to 3 goals, or lead after 5 rounds.",
  ],
  "flick-soccer": [
    "Flick your discs to knock the ball into the other goal.",
    "On your turn press a disc, pull back and lift to flick it.",
    "Be first to 3 goals, or lead after 12 flicks each.",
  ],
  "pool-8": [
    "Pot your seven balls, then the black.",
    "Press the white ball, pull back and lift to shoot.",
    "Pot the black last. Potting it early, or with the white, loses.",
  ],
  carrom: [
    "Pot your nine pucks, plus the queen and a puck to cover it.",
    "Slide the striker on your baseline, pull back and lift to strike.",
    "Clear your pucks with the queen covered, or lead after 30 strikes each.",
  ],
  "pinball-duel": [
    "Send the ball into the other side's drain and guard your own.",
    "Press the left or right of your half to flip; the middle flips both.",
    "Be first to 5 points.",
  ],
  "mini-soccer": [
    "Score in the other goal; keepers move by themselves.",
    "Press in your half and drag to run; bump the ball to push it.",
    "Lead after 90 seconds. Level games go to golden goal.",
  ],
  "hoops-duel": [
    "Shoot the ball into the far hoop.",
    "Drag to run, pick up the loose ball in your half, lift your thumb to shoot.",
    "Be first to 5 baskets, or lead after 150 seconds.",
  ],
  "blade-toss": [
    "Hit the two targets in the far corners: outer ring 1 point, bull 2.",
    "Slide to move your guard; swipe quickly toward the far end to throw.",
    "Be first to 5 points, or lead after 120 seconds.",
  ],
  "rag-kick": [
    "Get the ball over the wall at the far end.",
    "Tap the upper part of your side to hop forward, the lower part to hop back.",
    "Be first to 3 goals, or lead after 5 rounds.",
  ],
  "flip-wrestle": [
    "Tip the other wrestler over or off the mat.",
    "Tap anywhere in your half to hop into them, and watch the wind.",
    "Be first to 3 rounds, or lead after 5.",
  ],
  "car-clash": [
    "Hit the other car's head and keep your own off the floor.",
    "Use DRIVE to go and JUMP to leap; tap JUMP again in the air to flip.",
    "Be first to 5 head hits, or lead after 150 seconds.",
  ],
  "circuit-cars": [
    "Race 7 laps of the circuit, taking every gate in order.",
    "Press in your half and drag where you want to head; lift to brake.",
    "Finish first, or be further round after 180 seconds.",
  ],
};
export function instructions(entry: CatalogEntry | undefined) {
  return entry?.steps ?? (entry ? steps[entry.slug] : undefined);
}
