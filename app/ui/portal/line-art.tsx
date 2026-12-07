/**
 * Line-art set drawn in the logo's hand: loose single strokes, round caps, the surrounding text colour.
 * All drawings are decorative (aria-hidden); the text next to them carries the meaning.
 */
type Art = (props: { className?: string }) => React.ReactElement;

function draw(viewBox: string, paths: string[]): Art {
  return function LineArt({ className }) {
    return <svg className={`pt-art ${className ?? ""}`} viewBox={viewBox} aria-hidden="true" focusable="false"
      fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
      {paths.map(d => <path key={d} d={d} vectorEffect="non-scaling-stroke" />)}
    </svg>;
  };
}

export const LogoArt = draw("0 0 100 100", [
  "M85 42 C71 36 53 28 34 28 C22 28 12 33 9 41 C6 48 8 57 15 63 C23 70 35 75 48 76 C63 78 79 76 87 70 C95 64 95 56 90 48 C84 37 73 28 59 24",
]);

/* ----- Topics ----- */
export const MapsArt = draw("0 0 140 100", [
  "M70 72 C58 57 50 45 50 33 C50 21 59 13 70 13 C81 13 90 21 90 33 C90 45 82 57 70 72",
  "M64 33 C64 29 66 27 70 27 C74 27 76 30 76 33 C76 37 73 39 70 39",
  "M8 88 C28 79 45 93 66 86 C86 79 99 70 132 78",
]);
export const TranslateArt = draw("0 0 140 100", [
  "M14 22 C14 14 20 10 28 10 H74 C82 10 88 14 88 22 V48 C88 56 82 60 74 60 H44 L28 74 L30 60 C20 60 14 56 14 48 Z",
  "M35 47 L45 22 L55 47 M39 38 H51",
  "M62 42 C82 39 106 39 121 45 C129 49 129 75 119 81 C109 87 87 87 79 81",
  "M93 58 C101 52 111 56 109 64 C107 72 97 72 97 66",
]);
export const CarArt = draw("0 0 140 100", [
  "M14 64 C12 56 16 50 24 48 L38 46 C44 34 52 26 66 26 H86 C96 26 102 32 108 44 L116 46 C124 48 129 54 127 62 C126 66 123 68 118 68 H112",
  "M14 64 C14 66 16 68 20 68 H27 M49 68 H89",
  "M28 68 C28 62 32 58 38 58 C44 58 48 62 48 68 C48 74 44 78 38 78 C32 78 28 74 28 68",
  "M90 68 C90 62 94 58 100 58 C106 58 110 62 110 68 C110 74 106 78 100 78 C94 78 90 74 90 68",
  "M47 46 C51 37 57 32 66 32 H74 V46 Z",
  "M80 32 H86 C93 32 97 36 101 46 H80 Z",
  "M68 54 H76",
  "M6 88 C30 84 50 91 74 87 C96 83 112 89 134 85",
  "M2 52 H10 M4 60 H9",
]);
export const RideArt = draw("0 0 140 100", [
  "M46 10 H82 C88 10 92 14 92 20 V82 C92 88 88 92 82 92 H46 C40 92 36 88 36 82 V20 C36 14 40 10 46 10",
  "M58 80 H70",
  "M64 54 C57 45 53 39 53 33 C53 27 58 23 64 23 C70 23 75 27 75 33 C75 39 71 45 64 54",
  "M104 30 C116 36 124 50 118 64 M112 22 C128 32 136 52 126 72",
]);
export const FoodArt = draw("0 0 140 100", [
  "M18 50 H122 C120 72 98 86 70 86 C42 86 20 72 18 50",
  "M52 86 L48 94 H92 L88 86",
  "M52 40 C46 32 58 26 52 16 M70 40 C64 32 76 26 70 16 M88 40 C82 32 94 26 88 16",
  "M104 8 L84 46 M116 12 L94 48",
]);
export const PayArt = draw("0 0 140 100", [
  "M14 28 C14 22 18 18 24 18 H100 C106 18 110 22 110 28 V68 C110 74 106 78 100 78 H24 C18 78 14 74 14 68 Z",
  "M14 36 H110 M26 62 H52",
  "M112 50 C124 50 130 58 130 66 C130 76 122 82 112 82 C104 82 96 76 96 66",
  "M113 58 V74 M108 62 C108 59 118 58 118 62 C118 66 108 65 108 69 C108 73 118 72 118 70",
]);
export const HotelArt = draw("0 0 140 100", [
  "M14 88 V34 C14 26 20 22 26 22 C32 22 38 26 38 34 V62",
  "M38 62 H122 C126 62 128 65 128 69 V78 H14",
  "M124 78 V88",
  "M42 62 C40 54 44 50 52 50 H62 C68 50 70 54 68 62",
  "M70 62 C74 54 82 52 92 52 H114 C120 52 124 56 122 62",
  "M92 52 C90 56 92 60 96 62",
  "M104 14 C104 10 107 8 110 8 C113 8 116 10 116 14 C116 18 113 20 110 20 C107 20 104 18 104 14 M110 20 V36 M110 29 H115 M110 34 H114",
  "M72 24 H80 L72 32 H80",
]);
export const LessonArt = draw("0 0 140 100", [
  "M48 8 H92 C97 8 100 11 100 16 V84 C100 89 97 92 92 92 H48 C43 92 40 89 40 84 V16 C40 11 43 8 48 8",
  "M54 40 L64 50 L86 28",
  "M54 66 H86 M54 76 H74",
]);

export const topicArt: Record<string, Art> = {
  "google-maps": MapsArt, "google-translate": TranslateArt, grab: CarArt, uber: RideArt,
  "food-ordering": FoodArt, "online-payments": PayArt, "hotel-booking": HotelArt,
};

/** Accepts the slug ("google-maps") or the spaced public form ("google maps"). */
export function topicSlug(topic: string) { return topic.trim().toLowerCase().replaceAll(" ", "-"); }

export function TopicArt({ topic, className }: { topic: string; className?: string }) {
  const Drawing = topicArt[topicSlug(topic)] ?? LessonArt;
  return <Drawing className={className} />;
}

/* ----- Moments and states ----- */
export const TogetherArt = draw("0 0 160 100", [
  "M40 40 C40 30 46 24 54 24 C62 24 68 30 68 40 C68 48 62 54 54 54 C46 54 40 48 40 40",
  "M30 92 C30 74 40 64 54 64 C66 64 74 70 78 80",
  "M98 46 C98 37 104 32 111 32 C118 32 124 37 124 46 C124 53 118 58 111 58 C104 58 98 53 98 46",
  "M90 92 C90 76 98 68 111 68 C124 68 132 76 132 92",
  "M74 30 C76 22 84 20 86 28 C88 20 96 22 96 30 C96 38 86 44 86 44 C86 44 74 38 74 30",
]);
export const AiArt = draw("0 0 140 100", [
  "M30 84 L36 64 L92 12 C96 8 102 8 106 12 C110 16 110 22 106 26 L52 78 Z",
  "M86 18 L100 32 M36 64 L52 78",
  "M110 54 V74 M100 64 H120 M118 84 V92 M114 88 H122",
]);
export const BlankArt = draw("0 0 140 100", [
  "M34 10 H86 L106 30 V88 C106 91 104 92 102 92 H34 C31 92 30 91 30 88 V14 C30 11 31 10 34 10",
  "M86 10 V30 H106",
  "M50 52 H86 M50 64 H78",
]);
export const EmptyAlbumArt = draw("0 0 160 110", [
  "M20 22 C20 16 24 12 30 12 H130 C136 12 140 16 140 22 V88 C140 94 136 98 130 98 H30 C24 98 20 94 20 88 Z",
  "M38 30 H74 V62 H38 Z M86 30 H122 V62 H86 Z",
  "M38 76 H74 M86 76 H110",
  "M48 54 L56 44 L66 54 M96 54 C100 46 108 46 112 54",
]);
export const SearchArt = draw("0 0 140 100", [
  "M58 70 C40 70 28 58 28 42 C28 26 40 14 58 14 C76 14 88 26 88 42 C88 58 76 70 58 70",
  "M80 62 L112 90",
  "M46 40 C50 34 58 32 64 36",
]);
export const ShareArt = draw("0 0 140 100", [
  "M70 84 C70 84 30 62 30 36 C30 24 38 16 50 16 C60 16 66 22 70 30 C74 22 80 16 90 16 C102 16 110 24 110 36 C110 62 70 84 70 84",
  "M118 24 L132 16 M120 38 H134",
]);
export const CloudArt = draw("0 0 140 100", [
  "M38 70 C24 70 16 62 16 52 C16 42 24 34 36 36 C38 22 50 14 64 14 C80 14 90 24 92 36 C106 34 122 42 122 54 C122 64 114 70 102 70 Z",
  "M64 52 L74 62 M74 52 L64 62",
]);

/* ----- Small interface glyphs, same hand ----- */
const glyph = (paths: string[]) => draw("0 0 24 24", paths);
export const ArrowLeft = glyph(["M19 12 H5 M11 6 L5 12 L11 18"]);
export const ArrowRight = glyph(["M5 12 H19 M13 6 L19 12 L13 18"]);
export const ChevronRight = glyph(["M9 5 L16 12 L9 19"]);
export const ArrowUp = glyph(["M12 19 V5 M6 11 L12 5 L18 11"]);
export const ArrowDown = glyph(["M12 5 V19 M6 13 L12 19 L18 13"]);
export const PlusGlyph = glyph(["M12 5 V19 M5 12 H19"]);
export const SparkGlyph = glyph(["M12 3 C12 9 15 12 21 12 C15 12 12 15 12 21 C12 15 9 12 3 12 C9 12 12 9 12 3"]);
export const LinkGlyph = glyph(["M10 14 C11.5 15.5 14 15.5 15.5 14 L19 10.5 C20.5 9 20.5 6.5 19 5 C17.5 3.5 15 3.5 13.5 5 L12 6.5", "M14 10 C12.5 8.5 10 8.5 8.5 10 L5 13.5 C3.5 15 3.5 17.5 5 19 C6.5 20.5 9 20.5 10.5 19 L12 17.5"]);
export const HeartGlyph = glyph(["M12 20 C12 20 4 15 4 9 C4 6 6 4 8.5 4 C10 4 11.3 5 12 6.5 C12.7 5 14 4 15.5 4 C18 4 20 6 20 9 C20 15 12 20 12 20"]);
export const UserGlyph = glyph(["M12 12 C9.8 12 8 10.2 8 8 C8 5.8 9.8 4 12 4 C14.2 4 16 5.8 16 8 C16 10.2 14.2 12 12 12", "M5 20 C5 16.5 8 14.5 12 14.5 C16 14.5 19 16.5 19 20"]);
export const GearGlyph = glyph(["M12 15 C10.3 15 9 13.7 9 12 C9 10.3 10.3 9 12 9 C13.7 9 15 10.3 15 12 C15 13.7 13.7 15 12 15", "M12 3 V5.5 M12 18.5 V21 M3 12 H5.5 M18.5 12 H21 M5.6 5.6 L7.4 7.4 M16.6 16.6 L18.4 18.4 M5.6 18.4 L7.4 16.6 M16.6 7.4 L18.4 5.6"]);
export const GridGlyph = glyph(["M4 4 H10 V10 H4 Z M14 4 H20 V10 H14 Z M4 14 H10 V20 H4 Z M14 14 H20 V20 H14 Z"]);
export const ExitGlyph = glyph(["M10 4 H6 C5 4 4 5 4 6 V18 C4 19 5 20 6 20 H10", "M15 8 L19 12 L15 16 M19 12 H9"]);
export const InfoGlyph = glyph(["M12 21 C7 21 3 17 3 12 C3 7 7 3 12 3 C17 3 21 7 21 12 C21 17 17 21 12 21", "M12 11 V16 M12 7.5 V8"]);
export const CheckGlyph = glyph(["M5 12.5 L10 17 L19 7"]);
export const AlertGlyph = glyph(["M12 4 L21 19 H3 Z", "M12 10 V14 M12 16.8 V17"]);
export const TrashGlyph = glyph(["M5 7 H19 M10 7 V5 H14 V7 M7 7 L8 20 H16 L17 7"]);
export const EyeGlyph = glyph(["M2 12 C4.5 7 8 5 12 5 C16 5 19.5 7 22 12 C19.5 17 16 19 12 19 C8 19 4.5 17 2 12", "M12 15 C10.3 15 9 13.7 9 12 C9 10.3 10.3 9 12 9 C13.7 9 15 10.3 15 12 C15 13.7 13.7 15 12 15"]);
export const MessageGlyph = glyph(["M4 6 C4 5 5 4 6 4 H18 C19 4 20 5 20 6 V15 C20 16 19 17 18 17 H10 L6 20 V17 H6 C5 17 4 16 4 15 Z"]);
export const PillGlyph = glyph(["M8.5 20 C6 20 4 18 4 15.5 C4 14.3 4.5 13.2 5.3 12.3 L12.3 5.3 C13.2 4.5 14.3 4 15.5 4 C18 4 20 6 20 8.5 C20 9.7 19.5 10.8 18.7 11.7 L11.7 18.7 C10.8 19.5 9.7 20 8.5 20", "M8.8 8.8 L15.2 15.2"]);
export const HouseGlyph = glyph(["M4 11 L12 4 L20 11", "M6 9.5 V20 H18 V9.5", "M10 20 V14 H14 V20"]);
export const ImageGlyph = glyph(["M5 4 H19 C19.6 4 20 4.4 20 5 V19 C20 19.6 19.6 20 19 20 H5 C4.4 20 4 19.6 4 19 V5 C4 4.4 4.4 4 5 4", "M4 16 L9 11 L14 16 M13 15 L15.5 12.5 L20 17", "M15 8.5 V8.6"]);
export const KeyGlyph = glyph(["M8 15 C5.8 15 4 13.2 4 11 C4 8.8 5.8 7 8 7 C10.2 7 12 8.8 12 11 C12 13.2 10.2 15 8 15", "M12 11 H20 V14 M17 11 V13.5"]);
export const BookGlyph = glyph(["M4 5 C7 4 10 4.5 12 6 C14 4.5 17 4 20 5 V19 C17 18 14 18.5 12 20 C10 18.5 7 18 4 19 Z", "M12 6 V20"]);
export const PeopleGlyph = glyph(["M9 11 C7.3 11 6 9.7 6 8 C6 6.3 7.3 5 9 5 C10.7 5 12 6.3 12 8 C12 9.7 10.7 11 9 11", "M3 20 C3 16.5 5.5 14.5 9 14.5 C12.5 14.5 15 16.5 15 20", "M16 5.5 C17.5 5.8 18.5 7 18.5 8.5 C18.5 10 17.5 11.2 16 11.5 M17.5 14.8 C19.8 15.5 21 17.3 21 20"]);
export const CalendarGlyph = glyph(["M5 6 H19 C19.6 6 20 6.4 20 7 V19 C20 19.6 19.6 20 19 20 H5 C4.4 20 4 19.6 4 19 V7 C4 6.4 4.4 6 5 6", "M4 10 H20 M8 4 V7.5 M16 4 V7.5"]);
export const ClockGlyph = glyph(["M12 21 C7 21 3 17 3 12 C3 7 7 3 12 3 C17 3 21 7 21 12 C21 17 17 21 12 21", "M12 7 V12 L15.5 14"]);
export const CompassGlyph = glyph(["M12 21 C7 21 3 17 3 12 C3 7 7 3 12 3 C17 3 21 7 21 12 C21 17 17 21 12 21", "M15.5 8.5 L13.5 13.5 L8.5 15.5 L10.5 10.5 Z"]);
export const MailGlyph = glyph(["M4 6 H20 C20.6 6 21 6.4 21 7 V17 C21 17.6 20.6 18 20 18 H4 C3.4 18 3 17.6 3 17 V7 C3 6.4 3.4 6 4 6", "M3.5 7 L12 13 L20.5 7"]);
export const CardsGlyph = glyph(["M8 4 H18 C19 4 20 5 20 6 V16 C20 17 19 18 18 18 H8 C7 18 6 17 6 16 V6 C6 5 7 4 8 4", "M6 7 H5 C4 7 3 8 3 9 V19 C3 20 4 21 5 21 H15 C16 21 17 20 17 19 V18"]);
export const SunGlyph = glyph(["M12 16 C9.8 16 8 14.2 8 12 C8 9.8 9.8 8 12 8 C14.2 8 16 9.8 16 12 C16 14.2 14.2 16 12 16", "M12 2.5 V4.5 M12 19.5 V21.5 M2.5 12 H4.5 M19.5 12 H21.5 M5.3 5.3 L6.7 6.7 M17.3 17.3 L18.7 18.7 M5.3 18.7 L6.7 17.3 M17.3 6.7 L18.7 5.3"]);
export const SofaGlyph = glyph(["M5 11 V8 C5 7 6 6 7 6 H17 C18 6 19 7 19 8 V11", "M3 12 C3 11 4 10 5 10 C6 10 7 11 7 12 V14 H17 V12 C17 11 18 10 19 10 C20 10 21 11 21 12 V17 H3 Z", "M5 17 V19 M19 17 V19"]);
/** Two speech bubbles: "ask a question". */
export const AskArt = draw("0 0 140 100", [
  "M12 20 C12 13 17 8 24 8 H78 C85 8 90 13 90 20 V46 C90 53 85 58 78 58 H42 L26 72 L28 58 H24 C17 58 12 53 12 46 Z",
  "M36 33 H66 M36 43 H56",
  "M98 40 H116 C123 40 128 45 128 52 V72 C128 79 123 84 116 84 H112 L114 94 L100 84 H74 C67 84 62 79 62 72 V66",
  "M108 58 C108 54 111 52 114 54 M104 66 H114",
]);
/** Guess a topic drawing from a lesson title (featured lessons carry no topic field). */
export function topicFromTitle(title: string) {
  const t = title.toLowerCase();
  return /translat/.test(t) ? "google-translate" : /map/.test(t) ? "google-maps" : /grab|taxi|ride/.test(t) ? "grab"
    : /uber/.test(t) ? "uber" : /food|order|lunch/.test(t) ? "food-ordering" : /pay|qr|bank/.test(t) ? "online-payments"
    : /hotel|room|book/.test(t) ? "hotel-booking" : "";
}
export const QrGlyph = glyph(["M4 4 H10 V10 H4 Z M14 4 H20 V10 H14 Z M4 14 H10 V20 H4 Z", "M14 14 H16 V16 M20 14 V16 M14 20 H16 M18 18 V20 H20"]);
export const ChevronDown = glyph(["M6 9 L12 15 L18 9"]);
export const SearchGlyph = glyph(["M10.5 17 C14.1 17 17 14.1 17 10.5 C17 6.9 14.1 4 10.5 4 C6.9 4 4 6.9 4 10.5 C4 14.1 6.9 17 10.5 17 Z", "M15.5 15.5 L20 20"]);
export const CameraGlyph = glyph(["M4 8 C4 7 4.8 6.5 5.5 6.5 H8 L9.5 4.5 H14.5 L16 6.5 H18.5 C19.3 6.5 20 7.2 20 8 V17.5 C20 18.3 19.3 19 18.5 19 H5.5 C4.7 19 4 18.3 4 17.5 Z", "M12 16 C14 16 15.5 14.5 15.5 12.5 C15.5 10.5 14 9 12 9 C10 9 8.5 10.5 8.5 12.5 C8.5 14.5 10 16 12 16 Z"]);
