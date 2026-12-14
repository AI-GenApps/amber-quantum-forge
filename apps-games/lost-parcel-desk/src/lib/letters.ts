const notes: Readonly<Record<string, string>> = {
  "01": "My scarf still smells of the sea. I’ll wave it from the ferry tomorrow!",
  "02": "There’s a biscuit in that tin for whoever found it. Mind the dog!",
  "03": "I’d forgotten how loud one little bird can sing for a bag of seed.",
  "04": "The signal lamp works! The little night train can run again.",
  "05": "A wren on the library sill this morning. Just in time for my binoculars.",
  "06": "I recognised that box by the cinders. I owe you a slice of cake.",
  "07": "We found our starting note tonight. Even the canary joined in.",
  "08": "My cat’s back on her cushion. I’ve finally got my stool to myself.",
  "09": "That key turned on the first try. It’s good to be home after a night shift.",
  "10": "My knight is home. Norwich had better watch out!",
  "11": "I’ve lit the lamp in the shop window. You’ll see it on your way home.",
  "12": "Mr Hobb trusted me with that key. Thank you for getting it back to me.",
};

export function thankYou(caseId?: string): string {
  return (caseId && notes[caseId]) || "I’d given up on this parcel. Thank you for finding me.";
}
