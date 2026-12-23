/* Reviews, questions and expenses for the sample shops. */

export const reviews: Record<string, [number, string][]> = {
  camera: [[5, "Beautiful camera, and every speed works. It was packed in two boxes."], [4, "Great quality for its age. Delivery took four days."], [5, "The lens is spotless. Worth the price."]],
  "lounge-chair": [[5, "The most comfortable seat in our house. Very solid build."], [4, "Lovely leather. It is larger than I expected, so measure first."], [5, "Arrived well wrapped and without a new scratch."]],
  drill: [[5, "Strong little drill. Good value for the price."], [4, "Works well in brick. The battery lasts about a day."], [4, "Fits into tight corners. Delivery was quick."]],
  boots: [[4, "Warm lining and good quality rubber. The size runs a little large."], [5, "Dry feet all through the monsoon. Worth every rupee."], [3, "Good boots but the parcel arrived two days late."]],
  ukulele: [[5, "Sweet sound and it stays in tune."], [4, "My daughter plays it every day. Good price for this quality."], [5, "Came with strings and a case, all well packed."]],
  boombox: [[4, "Loud, clear sound. The tape door is stiff, as they said."], [5, "Took me straight back to 1988. Works perfectly."], [3, "Good radio, but delivery was slow and the box was torn."]],
  "desk-lamp": [[5, "Holds its position and feels well made."], [4, "Bright enough for sewing. The clamp fits my desk well."], [4, "Good quality springs. Delivery was on time."]],
  "pocket-watch": [[5, "The engraving is beautiful, and it keeps good time."], [4, "Fine quality. A little smaller than I pictured."], [5, "Arrived in a padded box, already wound."]],
  "chess-set": [[5, "Heavy pieces and a lovely board. Excellent quality."], [4, "Beautiful set. One pawn was loose in the parcel but not broken."], [5, "A fair price for real marble."]],
  kettle: [[4, "It has character and doesn't leak."], [5, "Boils fast on our gas stove. Solid metal."], [4, "Marks on the base, just as described. Good price."]],
  football: [[4, "Scuffed but it holds air. Cheap and cheerful."], [5, "The boys play with it every evening. Great value."], [3, "Fine for the street. It arrived flat."]],
  encyclopedias: [[5, "Every volume is there. The children love the maps."], [4, "Good condition for the age. The parcel is very heavy."], [5, "Carefully packed, and worth the price for the pictures alone."]],
  suitcase: [[5, "Strong clasps and a clean lining."], [4, "Looks wonderful. A little small for a long trip."], [4, "Good quality, and it arrived on time."]],
  "alarm-clock": [[5, "It wakes me and the neighbours. Works perfectly."], [4, "Well made for the price."], [3, "Nice clock, but the ticking is loud at night."]],
  television: [[4, "The picture is steady and the sound is clear."], [5, "Works with my old games console. Very happy."], [3, "Good set, but delivery took a week."]],
  spectacles: [[5, "So light that I forget I'm wearing them. They fit well."], [4, "Good quality frame. My optician fitted new lenses easily."], [4, "Nice shape and a fair price."]],
  "brass-vase": [[5, "Glows in the evening light. Real, heavy brass."], [4, "The small dent is where they said it would be. Good price."], [5, "Well packed, and taller than I expected."]],
  "first-flat-bundle": [[5, "Everything my son needed for his first room. Great value."], [4, "All three things work. Delivery came a day late."], [4, "Clean, honest and cheap."]],
};

export const questions: Record<string, [string, string][]> = {
  camera: [["Does it need a battery?", "No. Everything in it is mechanical."], ["Is film easy to find?", "Yes, ordinary 35 mm film from any camera shop."]],
  "lounge-chair": [["Does it come assembled?", "Yes. It arrives in one piece."], ["Will it fit through a 75 cm door?", "Yes, on its side."]],
  drill: [["Are the bits included?", "One double-ended bit is included. Any standard set fits."], ["Is there a warranty?", "Six months from us. Keep the box."]],
  boots: [["I'm between two sizes. Which one?", "Take the smaller one. They are roomy."], ["Can I wear thick socks with them?", "Yes, there is space for them."]],
  ukulele: [["Is it good for a ten-year-old?", "Yes, this is the size most children start on."], ["Does it come tuned?", "Yes, though new strings settle in the first week."]],
  boombox: [["Can it play from a phone?", "Not directly. A cassette adapter works well."], ["Which batteries does it take?", "Six D batteries, or the mains lead we include."]],
  "desk-lamp": [["Is a bulb included?", "No, bulbs break in the post. Any E27 LED fits."]],
  "pocket-watch": [["Is the chain included?", "Yes, a short brass chain comes with it."], ["How often do I wind it?", "Once a day, about twenty turns."]],
  "chess-set": [["Are there spare queens?", "Yes, one of each colour."], ["Can it be left outside?", "Better not. Marble stains if it stays wet."]],
  kettle: [["Does it work on induction?", "No, only on gas or an electric plate."], ["Is it safe for drinking water?", "Yes. We cleaned and tested it."]],
  football: [["Do you have more than one?", "Three at the moment."], ["Is a pump included?", "No, but it arrives with some air in it."]],
  encyclopedias: [["Which language is it in?", "English, with maps and pictures throughout."], ["Do you sell single volumes?", "No, only the full set."]],
  suitcase: [["Does it lock?", "The clasps close firmly, but there is no key."], ["Will it go in an aeroplane cabin?", "It is a little too large for most airlines."]],
  "alarm-clock": [["Does it tick?", "Yes, softly. Light sleepers may notice."], ["Which battery does it need?", "One AA, and we include it."]],
  television: [["Can I connect a DVD player?", "Yes, with the AV adapter in the box."], ["How heavy is it?", "9 kg, with a handle on top."]],
  spectacles: [["Can my optician change the lenses?", "Yes, they are ordinary round 46 mm lenses."], ["Is a case included?", "Yes, a soft one."]],
  "brass-vase": [["How do I clean it?", "A soft cloth. Lemon and salt if you want it bright."]],
  "first-flat-bundle": [["Can I buy only the lamp?", "This one is sold together. We have the lamp on its own as well."], ["Is delivery one parcel?", "Yes, the small things travel inside the suitcase."]],
};

/** What it was for, how much in paisa, and how many days ago. */
export const expenses: [string, number, number][] = [["Boxes and tape", 240_000, 2], ["Rickshaw to the courier", 90_000, 5], ["Shop rent, my share", 800_000, 9], ["Labels and printing", 65_000, 14], ["Phone and internet", 150_000, 20], ["Cleaning supplies", 42_000, 25]];
