import { messages } from "../i18n";
import type { CatalogEntry } from "./types";

/** How to play, by slug: three short steps (goal, control, how to win), or one paragraph. */
export const stepText = messages("catalog/instructions", {
  "card-chase": [
    "Get all three pawns into your castle.",
    "Tap the deck, then a ringed pawn.",
    "Land on an opposing pawn to send it back.",
  ],
  "mystery-faces": [
    "Name the face the other side picked.",
    "Ask yes or no questions, then make one guess.",
    "First to 2 rounds wins.",
  ],
  "snow-fight": [
    "Empty the other side's health to take a round; win 2.",
    "Drag back from your thrower, lift to throw.",
    "Lob over the mound: a direct hit does the most damage.",
  ],
  "shape-snap": [
    "Grab the right tray item first.",
    "Tap the match, or the odd one out if none matches.",
    "5 cards wins a round. First to 2 rounds wins.",
  ],
  "wall-dash": [
    "Reach the far edge first.",
    "Step your pawn or place a wall each turn.",
    "Walls slow others but never close the last path.",
  ],
  "tri-match": [
    "Find three cards all alike or all different.",
    "Press Claim, then tap your three cards.",
    "First to 6 points wins. A wrong trio costs one.",
  ],
  "putt-shot": [
    "Take the fewest strokes over five holes.",
    "Press your ball, pull back and lift to lob it.",
    "You get 3 tries a hole; a miss counts 4.",
  ],
  "super-tic-tac-toe": [
    "Win three small boards in a row.",
    "Your square picks the next board to be played.",
    "Press, slide and lift to place a mark.",
  ],
  "dice-sheet": [
    "Score the higher total over 13 turns.",
    "Roll up to 3 times and tap dice to hold them.",
    "Tap a row, then Score. Highest total wins.",
  ],
  "cup-toss": [
    "Clear all 6 of your cups first.",
    "Swipe up to toss; longer, quicker swipes go farther.",
    "Two balls a turn; a ball in a cup removes it.",
  ],
  "common-symbol": [
    "Find the one symbol both cards share.",
    "Tap it on your own card before the other side.",
    "First to 10 points wins.",
  ],
  "track-racers": [
    "Win 2 races of 3 laps each.",
    "Hold your half to speed up, lift to slow down.",
    "Ease off before bends: flames mean you will spin out.",
  ],
  "bullseye-bow": [
    "Score the most with 6 arrows each, over three ends.",
    "Drag to move the swaying sight, lift to shoot.",
    "Allow for the wind; the gold centre scores 10.",
  ],
  "critter-stack": [
    "Keep the shared tower standing; the first to topple a critter off loses the round.",
    "On your turn drag to slide the critter, tap to turn it, then press DROP.",
    "Win 2 rounds out of 3.",
  ],
  "quick-shot": [
    "Be first to 10 points.",
    "Tap once to lock sideways, again to lock height and fire.",
    "Big boards score 1, small boards score 2.",
  ],
  "flip-runner": [
    "Outlast the other runner; win 3 rounds.",
    "Tap your half to flip to the other wall.",
    "Dodge gaps and spikes: one hit and you are out.",
  ],
  "dart-board": [
    "Count down from 301 to exactly zero.",
    "Drag the swaying sight, lift to throw 3 darts.",
    "Going past zero voids the turn; after 12 rounds, lowest wins.",
  ],
  "court-hop": [
    "Be first to 5 points.",
    "Tap your half to hop; the racket swings with you.",
    "Hit with the middle of the racket for a fast return.",
  ],
  "cannon-duel": [
    "Hit the cannon on the far cliff.",
    "Tap to stop the angle bar, then the power bar.",
    "First to 3 hits wins. Watch the wind.",
  ],
  backgammon: [
    "Bear off all fifteen checkers first.",
    "Tap Roll, tap a checker, then a ringed spot.",
    "Hit lone checkers to send them to the bar.",
  ],
  "flick-soccer": [
    "Flick your discs to knock the ball into the other goal.",
    "On your turn press a disc, pull back and lift to flick it.",
    "Be first to 3 goals, or lead after 12 flicks each.",
  ],
  "spinner-bowl": [
    "Win 4 rounds.",
    "Press and drag in your half to steer your top.",
    "Bump the other top over the rim.",
  ],
  "knife-toss": [
    "Be first to 20 points.",
    "Tap your half to throw a blade into the spinning log.",
    "A clean stick scores 1; hitting a blade costs 1.",
  ],
  "tug-of-war": [
    "Haul the flag over to your side.",
    "Tap your half as fast as you can.",
    "Get 12 notches ahead to win a pull. First to 3 wins.",
  ],
  "tic-tac-toe": [
    "Get three of your marks in a line.",
    "Tap an empty square on your turn.",
    "A line wins the round. First to 3 rounds wins.",
  ],
  "palm-slap": [
    "Take turns attacking and defending; first to 5 points wins.",
    "Attacker: tap to slap within 3 seconds. Defender: tap once to dodge.",
    "A matched dodge is safe. A wasted dodge or a frozen slap gives the other player a point.",
  ],
  "pair-flip": [
    "Find more pairs than the other side.",
    "Flip two cards. A pair is yours and you go again.",
    "Most pairs wins the round. First to 2 rounds wins.",
  ],
  "pool-8": [
    "Pot your seven balls, then the black.",
    "Press the white ball, pull back and lift to shoot.",
    "Pot the black last. Potting it early, or with the white, loses.",
  ],
  "rock-paper-scissors": [
    "Beat the other side's throw.",
    "Tap rock, paper or scissors before the third beat.",
    "First to 3 winning throws wins.",
  ],
  "spot-kicks": [
    "Be first to 5 goals, checked after each pair of kicks.",
    "Swipe left, up or right to kick or to dive.",
    "Matching sides is a save; roles swap every kick.",
  ],
  "circuit-cars": [
    "Race 7 laps of the circuit, taking every gate in order.",
    "Press in your half and drag where you want to head; lift to brake.",
    "Finish first, or be further round after 180 seconds.",
  ],
  "tank-duel": [
    "Take all 3 hit points from the other tank.",
    "Left thumb drives, right thumb aims and fires. With one stick the turret aims itself.",
    "Be the last tank standing and win 2 rounds out of 3.",
  ],
  "shield-fleet": [
    "Be first to 10 hits.",
    "Drag left and right to slide your shield.",
    "Boats fire by themselves; a ball past the shield is a hit.",
  ],
  "sushi-snatch": [
    "Grab food from the spinning turntable before it leaves your half.",
    "Tap a dish: a slice is 1, a rice ball 3, a chilli pot costs 1.",
    "First to 15 points wins. Tapping empty ring locks you out briefly.",
  ],
  "mole-pop": [
    "Pop the moles that wear your colour.",
    "Tap a mole in your field: your colour scores 1, the other costs 1.",
    "First to 30 points wins.",
  ],
  "bamboo-slice": [
    "Cut all 7 of the other side's canes first.",
    "Swipe up from the star to throw it.",
    "Bow your swipe to curve the star.",
  ],
  checkers: [
    "Capture or block every opposing piece.",
    "Tap a piece, then a dot. Jumps are forced.",
    "Reach the far row to be crowned.",
  ],
  "crab-volley": [
    "Be first to 5 points.",
    "Press and drag; your crab runs there and hits by itself.",
    "Land the ball on the other side of the net.",
  ],
  "gem-snatch": [
    "Be first to grab the gem when its lid opens.",
    "Tap only once the lid is fully open; it may flicker to fool you.",
    "Grab too early and the other player takes the round. First to 5 wins.",
  ],
  "cop-and-robber": [
    "As the robber grab coins; as the cop catch the robber with your light.",
    "Press in your half and drag to steer. Roles swap after the first leg.",
    "Hold more coins after both 25 second legs.",
  ],
  "rocket-barrage": [
    "Be first to 10 hits.",
    "Tap your half to fire along the sweeping aim.",
    "Rockets bounce off a side wall; the coin is a bonus hit.",
  ],
  "bow-rush": [
    "Pop 70 targets before the other side does.",
    "Slide to aim, hold until the ring fills, lift to fire.",
    "Gold targets count 2.",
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
  "bubble-nim": [
    "Do not be the one to press the last bubble.",
    "Slide along a row to push a run of bubbles.",
    "First to 2 rounds wins.",
  ],
  "quick-math": [
    "Solve each sum before the other side.",
    "Tap the right answer. A wrong one gives away a point.",
    "First to 10 points wins.",
  ],
  "timber-tap": [
    "Fell your 25-segment tree first.",
    "Tap the left or right side of your half to chop and stand there.",
    "Stand clear of branches or get dizzy. First to 3 rounds wins.",
  ],
  mancala: [
    "Bank the most stones in your store.",
    "Tap one of your pits to sow its stones.",
    "End in your store to go again.",
  ],
  "hammer-strike": [
    "Score the most strength over three swings.",
    "Tap once to stop the needle; nearer the centre line scores more.",
    "The higher total wins; a tie goes to a sudden-death swing.",
  ],
  "bag-toss": [
    "Be first to 11 points.",
    "Swipe up to throw; longer, quicker swipes slide farther.",
    "Hole 3, board 1; only the round's lead counts.",
  ],
  "block-hop": [
    "Stack blocks and score more points in 30 seconds.",
    "Tap to drop the sliding block: dead centre scores 3, overlap 1.",
    "A miss costs 1 and topples your tower. First to 2 rounds wins.",
  ],
  "rag-kick": [
    "Get the ball over the wall at the far end.",
    "Tap the upper part of your side to hop forward, the lower part to hop back.",
    "Be first to 3 goals, or lead after 5 rounds.",
  ],
  "cracking-ice": [
    "Be the last one on the ice; win 3 rounds.",
    "Press and drag to run.",
    "Tiles you step on break, so keep moving.",
  ],
  "dot-bloom": [
    "Take over every cell on the board.",
    "Tap your cell to add a dot. At 4 it bursts.",
    "First to 2 rounds wins.",
  ],
  "cab-dash": [
    "Reach the finish first; win 2 races.",
    "Swipe left or right to change lane, up to jump.",
    "A crash costs speed and time.",
  ],
  "flip-wrestle": [
    "Tip the other wrestler over or off the mat.",
    "Tap anywhere in your half to hop into them, and watch the wind.",
    "Be first to 3 rounds, or lead after 5.",
  ],
  "snakes-ladders": [
    "Race your token to square 100.",
    "Tap Roll. Ladders lift you, snakes drop you.",
    "First to reach the last square wins.",
  ],
  "sling-puck": [
    "Get all 4 of your pucks across first.",
    "Press a puck, pull back and lift to flick it.",
    "Aim through the gap; a puck counts once it rests across.",
  ],
  wheelie: [
    "Keep your front wheel up longer than the other rider.",
    "Hold the right pedal to lift the nose, the left pedal to lower it.",
    "The longer wheelie takes the run. Best of 3 runs.",
  ],
  "gobble-gators": [
    "Eat the balls of your colour with your gator.",
    "Tap a ball in your half: your colour is +2, the other colour is -1.",
    "First to 50 points wins.",
  ],
  "sumo-tap": [
    "Shove the other wrestler out of the ring.",
    "Tap your half as fast as you can; recent taps are your push.",
    "The stronger push moves the pair. First to 3 bouts wins.",
  ],
  "air-hockey": [
    "Knock the puck into the far goal.",
    "Drag your paddle inside your own half.",
    "First to 3 goals wins.",
  ],
  chess: [
    "Checkmate the opposing king.",
    "Tap a piece, then a dot to move it.",
    "Stalemate and the draw rules end level.",
  ],
  "mini-golf": [
    "Win holes; lead by 2 points, or lead after hole 9.",
    "Press your ball, pull back and lift to putt.",
    "Fewer strokes wins the hole.",
  ],
  "splat-race": [
    "Cover more of the board with your colour.",
    "Press in your half and drag to steer your paint roller.",
    "Most cells after 45 seconds wins the round. First to 2 rounds wins.",
  ],
  "reel-race": [
    "Catch 25 points of fish first.",
    "Tap to cast as the hook swings, then tap fast to reel the fish in.",
    "Small fish score 1, big fish 2; jellyfish lock you out. First to 25 wins.",
  ],
  "castle-smash": [
    "Be first to 15 points.",
    "Hold to charge the cannon, lift to fire farther.",
    "Smash soldiers to score; any that reach your wall score for the sender.",
  ],
  "ten-pin-bowling": [
    "Score the most over four frames.",
    "Press to place the ball, swipe up to roll; curve for hook.",
    "Strikes and spares add bonus pins.",
  ],
  "cheese-dash": [
    "Reach the cheese before the other mouse.",
    "Hold your half to run straight; let go to turn clockwise.",
    "Dodge the swiping paws. First to 5 cheese wins.",
  ],
  "topping-memory": [
    "Rebuild the pizza in the order it was made.",
    "Tap toppings from your tray, then ring the bell.",
    "Right beats wrong. First to 3 rounds wins.",
  ],
  "spike-flap": [
    "Keep your bird flying longer than the other one.",
    "Tap your half to flap; without taps the bird sinks.",
    "Avoid the ceiling and floor spikes. First to 3 rounds wins.",
  ],
  "hot-potato": [
    "Do not be holding the potato when it blows.",
    "When you hold it, tap while the marker is in the green zone to throw.",
    "A bad tap stalls you for a moment. First to 3 rounds wins.",
  ],
  "dots-and-boxes": [
    "Own more boxes than the other side.",
    "Press near a gap and lift to draw a line.",
    "Closing a box earns another turn.",
  ],
  "flow-hoops": [
    "Guide your ball up through the hoop in your own tank.",
    "Tap the left button to push up and right, the right button to push up and left.",
    "Be first to 15 balls.",
  ],
  carrom: [
    "Pot your nine pucks, plus the queen and a puck to cover it.",
    "Slide the striker on your baseline, pull back and lift to strike.",
    "Clear your pucks with the queen covered, or lead after 30 strikes each.",
  ],
  "hoop-flap": [
    "Drop your ball down through your hoop.",
    "Tap to flap the ball up, then let it fall through from above.",
    "The hoop sways after 3 baskets. First to 10 baskets wins.",
  ],
  "spike-grid": [
    "Avoid the spikes; win 3 rounds.",
    "Swipe to hop one tile.",
    "Watch for warnings and hide behind stones.",
  ],
  "dice-sheet-2": [
    "Score the higher total over 11 turns.",
    "Roll up to 3 times and tap dice to hold them.",
    "Tap a row, then Score. Highest total wins.",
  ],
  reversi: [
    "Own the most discs at the end.",
    "Tap a ringed square to trap discs and flip them.",
    "With no move you pass. A full board ends it.",
  ],
  "road-dodge": [
    "Keep your car going longer than the other one.",
    "Tap the left or right half of your road to change lane.",
    "One crash and you are out of the round. First to 3 rounds wins.",
  ],
  "shut-the-box": [
    "Finish with the lowest sum of open tiles.",
    "Roll, pick tiles that add to the roll, then Shut.",
    "First to 2 rounds wins.",
  ],
  stampede: [
    "Outlast the other runner.",
    "Tap your half to jump over boulders and critters; watch the arrows.",
    "One hit and you are out of the round. First to 3 rounds wins.",
  ],
  dominoes: [
    "Be first to 30 points.",
    "Lay a tile that matches an open end. If nothing fits, draw until one does.",
    "Empty your hand to score the tiles left in the other hand.",
  ],
  "tint-twist": [
    "Be first to 50 points.",
    "Match the colour, number or symbol, or draw one card. Any cards let you choose the colour.",
    "Empty your hand to score the cards left in the other hand.",
  ],
  gomoku: [
    "Make a line of five stones.",
    "Tap a point, adjust it with the arrows, then press Place.",
    "Rows, columns and diagonals count. A full board is a draw.",
  ],
  truco: [
    "Win two of three tricks to score the hand.",
    "Call truco to raise the stake. The other player accepts, refuses or raises. Bluffing is part of the game.",
    "Argentine rules go to 15 and add envido, a bet on two cards of one suit. Brazilian rules go to 12 and a turned card sets the top cards.",
  ],
  rummy: [
    "Each player starts with 50 points. Loose cards cost points, and the first to run out loses.",
    "Take a card, then discard one. Collect three of a rank, or three in a row of one suit. There is no 8, 9 or 10, so J follows 7.",
    "Close when your loose cards are worth 5 or less. Seven in a row wins the match.",
  ],
  "fleet-hunt": [
    "Sink all four hidden ships first.",
    "Place your fleet, then aim and press Fire.",
    "Pass the device when asked.",
  ],
  "animal-quiz": [
    "Name the animal the other side picked.",
    "Ask yes or no questions, then make one guess.",
    "First to 2 rounds wins.",
  ],
  "car-clash": [
    "Hit the other car's head and keep your own off the floor.",
    "Use DRIVE to go and JUMP to leap; tap JUMP again in the air to flip.",
    "Be first to 5 head hits, or lead after 150 seconds.",
  ],
  "wobble-stack": [
    "Keep the shared tower standing; the first to spill a blob off loses the round.",
    "On your turn drag to slide the blob, tap to turn it, then press DROP.",
    "Win 2 rounds out of 3.",
  ],
  "power-kick-golf": [
    "Score the most points over five holes.",
    "Press around the ball to set the angle, lift to kick at the right power.",
    "Hole in 1 kick scores 3, in 2 scores 2, in 3 scores 1.",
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
  "four-in-a-row": [
    "Line up four discs in any direction.",
    "Press a column, slide if needed, lift to drop.",
    "First to 2 rounds wins.",
  ],
  "bumper-arena": [
    "Shove the other cart off the shrinking deck.",
    "Press in your half and drag to steer; let go to glide.",
    "Win 2 rounds out of 3.",
  ],
  "cash-grab": [
    "Bank more loot than the other player in 30 seconds.",
    "Drag coins (1) to your safe; a banknote (3) needs two fingers.",
    "You can take pieces dropped in your half. First to 2 rounds wins.",
  ],
  "pinball-duel": [
    "Send the ball into the other side's drain and guard your own.",
    "Press the left or right of your half to flip; the middle flips both.",
    "Be first to 5 points.",
  ],
  "star-catcher": [
    "Be first to 7 stars.",
    "Press and drag to steer your comet.",
    "Black holes cost a star and stun you.",
  ],
  "mini-soccer": [
    "Score in the other goal; keepers move by themselves.",
    "Press in your half and drag to run; bump the ball to push it.",
    "Lead after 90 seconds. Level games go to golden goal.",
  ],
  "beat-match": [
    "Have the most points when the song ends.",
    "Tap each pad as its note arrives.",
    "Perfect +2, Good +1; a miss or wrong tap costs 1.",
  ],
  "fruit-slash": [
    "Slash the fruit before the other player does.",
    "Tap when a fruit shows in the middle, never at a decoy or a gap.",
    "A false tap costs 1 point. First to 10 points wins.",
  ],
  "beach-ball": [
    "Bump the big ball over the other side's end line.",
    "Press and drag to swim, tap with a second finger to dash.",
    "Be first to 3 goals, or lead after 5 rounds.",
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
  "ice-waddle": [
    "Be first to 30 fish.",
    "Press and drag to walk, lift to slide.",
    "Keep out of the hole.",
  ],
  ludo: [
    "Roll six to leave the yard. Stars and starts are safe. Roll again on a six, capture or home finish. Three sixes end your turn. Land exactly to bring all four home first.",
  ],
  housie: [
    "Tap called numbers. Claim five hits or a completed line for 1 point each. Full House earns 3 and ends play. Most points wins. Full House breaks a tie.",
  ],
  "crazy-eights": [
    "Match the suit or rank. An eight lets you choose any suit. Draw one instead and play only that card or pass. Empty your hand first. If nobody can draw and everyone passes, lowest total wins. Eights cost 50, face cards 10 and aces 1.",
  ],
  "quiz-night": [
    "Answer 10 questions together. Tap once in 15 seconds to lock your choice. Correct answers earn 500 points plus up to 500 for speed. Most points wins. Tied leaders draw.",
  ],
  "sketch-guess": [
    "Draw twice each. Pick a word in 10 seconds, then draw for 60. Guess quickly for 500–1,000 points. The artist earns the average including misses. Most points wins. Tied leaders draw.",
  ],
  impostor: [
    "Everyone gets the same secret word except one person, the impostor. Hold your card to see it. Say one clue aloud when it is your turn, twice around. Then vote for the impostor. A caught impostor can still score by picking the right word. Most points after the last round wins.",
  ],
  charades: [
    "One player holds the card to see a secret word, then acts it out without talking. Everyone else says guesses aloud. When someone gets it, the actor stops the clock and picks who it was. The guesser scores 2 points and the actor 1. You can change the word twice per turn. Most points wins.",
  ],
  ...(import.meta.env?.VITE_DUO_MOBILE === "true"
    ? {}
    : {
        poker: [
          "Start with 1,000 chips. Hold to peek at your two cards. Make the best five-card hand using the shared board, or get everyone else to fold. Lead after five hands or play until one stack remains.",
        ],
      }),
});

export function instructions(entry: CatalogEntry | undefined): readonly string[] | undefined {
  if (!entry) return;
  const steps: Readonly<Record<string, readonly string[]>> = stepText;
  return entry.steps ?? steps[entry.slug] ?? (entry.rules ? [entry.rules] : undefined);
}
