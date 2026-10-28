import library from "../data/care_companion_card_library.json";
import images from "../data/card-image-manifest.json";

// Editorial navigation titles, not quotations from the printed deck.
const titles: Record<string, string[]> = {
  spades: ["Discover digital maps", "Choose a maps app", "Turn on location", "Recognize map icons", "Find a route", "Choose how to travel", "Find your location", "Follow the blue dot", "Find nearby places", "Search with your voice", "Check before leaving", "Prepare your phone", "What to do if you get lost"],
  hearts: ["Remember health essentials", "Know your health conditions", "Know your allergies", "Know your medicines", "Take medicines safely", "Know your medical history", "Know what to check", "Care for yourself every day", "Know where to get help", "Prepare emergency contacts", "Keep health information updated", "Notice changes in how you feel", "Be prepared for emergencies"],
  clubs: ["Stay connected at home", "Wi-Fi and mobile internet", "Check the router lights", "Check which devices are affected", "Contact your internet provider", "Understand mobile data costs", "Find your router", "Check apps and VPN", "Connect a device to Wi-Fi", "Share mobile internet", "Check a lost connection", "Use a backup connection", "When there is no internet"],
  diamonds: ["Recognize phishing scams", "Unknown calls and messages", "What scammers may try to steal", "Recognize a scam's bait", "Someone pretending to be family", "Protect personal information", "Be careful with unusual links", "What unknown links can cause", "Stop and verify", "What to do after a scam", "Recognize pressure to act now", "Verify with someone you know", "Ask someone you trust"],
};
export const learningTopics = [
  { suit: "spades", symbol: "♠", name: "Spades", topic: "Digital Maps", description: "Find places and your way around." },
  { suit: "hearts", symbol: "♥", name: "Hearts", topic: "Staying Healthy", description: "Understand everyday health essentials." },
  { suit: "clubs", symbol: "♣", name: "Clubs", topic: "Staying Connected", description: "Use Wi-Fi, mobile internet and devices." },
  { suit: "diamonds", symbol: "♦", name: "Diamonds", topic: "Scam Awareness", description: "Recognize scams and know what to do." },
] as const;
const rankNames: Record<string, string> = { A: "Ace", "2": "Two", "3": "Three", "4": "Four", "5": "Five", "6": "Six", "7": "Seven", "8": "Eight", "9": "Nine", "10": "Ten", J: "Jack", Q: "Queen", K: "King" };
export const catalogCards = library.cards.map(card => {
  const topic = learningTopics.find(topic => topic.suit === card.suit)!;
  const index = library.cards.filter(item => item.suit === card.suit).findIndex(item => item.id === card.id);
  const image = images.images.find(image => image.id === card.id)!;
  return { ...card, ...image, title: titles[card.suit][index], identity: `${topic.symbol}${card.rank}`, name: `${rankNames[card.rank]} of ${topic.name}` };
});
export type CatalogCard = typeof catalogCards[number];
