// Every word on the page, in English and Hebrew, with each world's own words
// over the shared ones. Each player picks their own language; the cards carry
// both, so a game can mix the two.
import type { Lang, Text } from './shared';
import { world, type WorldId } from './world';
import { quipDeck, type QuipKind } from './quips';

const STRINGS = {
  title: { en: 'Hindsight', he: 'בדיעבד' },
  tagline: {
    en: 'Was it before or after? Put history, sports, movies, reality TV and tabloid moments in order.',
    he: 'זה קרה לפני או אחרי? סדרו רגעים מההיסטוריה, הספורט, הקולנוע, הריאליטי והרכילות לפי הסדר.',
  },
  yourName: { en: 'Your name', he: 'השם שלך' },
  newGame: { en: 'Start a game with friends', he: 'משחק חדש עם חברים' },
  starting: { en: 'Starting…', he: 'מתחילים…' },
  orJoin: { en: 'or join a friend’s game', he: 'או הצטרפות למשחק של חברים' },
  code: { en: 'CODE', he: 'קוד' },
  join: { en: 'Join', he: 'הצטרפות' },
  howToPlay: { en: 'How to play', he: 'איך משחקים' },
  rule1: { en: 'Everyone starts with one event card, year face up.', he: 'כל שחקן מתחיל עם קלף אירוע אחד, והשנה שלו גלויה.' },
  rule2: {
    en: 'On your turn you get a new event without its year. Drag it into your timeline where you think it belongs: before, after or between your cards.',
    he: 'בתור שלך מקבלים אירוע חדש בלי השנה. גוררים אותו למקום שנראה לכם נכון בציר הזמן: לפני, אחרי או בין הקלפים.',
  },
  rule3: { en: 'Right, and you keep the card. Wrong, and it is thrown away.', he: 'צדקתם? הקלף נשאר אצלכם. טעיתם? הוא נזרק.' },
  rule4: { en: 'Same year? Either side counts. First to 10 cards wins.', he: 'אותה שנה? שני הצדדים נחשבים. הראשון שמגיע ל-10 קלפים מנצח.' },
  errNetwork: { en: 'Couldn’t reach the game. Check your connection and try again.', he: 'אין חיבור למשחק. בדקו את החיבור ונסו שוב.' },
  errStart: { en: 'Couldn’t start a game. Check your connection and try again.', he: 'לא הצלחנו לפתוח משחק. בדקו את החיבור ונסו שוב.' },
  errNoGame: { en: 'There’s no game with the code {code}. It may have ended.', he: 'אין משחק עם הקוד {code}. ייתכן שהוא הסתיים.' },
  errMissing: { en: 'That game has ended.', he: 'המשחק הזה הסתיים.' },
  errFull: { en: 'That game is full.', he: 'המשחק הזה מלא.' },
  errName: { en: 'Pick a name to join.', he: 'בחרו שם כדי להצטרף.' },
  errBad: { en: 'Something went wrong joining.', he: 'משהו השתבש בהצטרפות.' },
  finding: { en: 'Finding the game…', he: 'מחפשים את המשחק…' },
  invitedBy: { en: '{name} invited you to a game of Hindsight.', he: '{name} מזמין/ה אותך למשחק "בדיעבד".' },
  invited: { en: 'You’re invited to a game of Hindsight.', he: 'הוזמנת למשחק "בדיעבד".' },
  inLobby: { en: '{n} in the lobby', he: '{n} בלובי' },
  started: { en: 'This game has started: you’ll get a first card and join the turns.', he: 'המשחק כבר התחיל: תקבלו קלף ראשון ותיכנסו לסבב התורות.' },
  full: { en: 'This game is full', he: 'המשחק מלא' },
  joinGame: { en: 'Join the game', he: 'הצטרפות למשחק' },
  ownGame: { en: 'Start your own game instead', he: 'לפתוח משחק משלי' },
  joining: { en: 'Joining…', he: 'מצטרפים…' },
  connecting: { en: 'Connecting…', he: 'מתחברים…' },
  reconnecting: { en: 'Reconnecting…', he: 'מתחברים מחדש…' },
  leave: { en: 'Leave', he: 'יציאה' },
  leaveConfirm: { en: 'Leave this game?', he: 'לצאת מהמשחק?' },
  shareText: { en: 'Join my game of Hindsight!', he: 'בואו לשחק איתי "בדיעבד"!' },
  linkCopied: { en: 'Link copied!', he: 'הקישור הועתק!' },
  sendLink: { en: 'Send this link to your friends:', he: 'שלחו את הקישור לחברים:' },
  invite: { en: 'Invite friends', he: 'הזמנת חברים' },
  gameCode: { en: 'Game code', he: 'קוד המשחק' },
  players: { en: 'Players · {n}/{max}', he: 'שחקנים · {n}/{max}' },
  you: { en: 'You', he: 'את/ה' },
  youTag: { en: '(you)', he: '(את/ה)' },
  host: { en: 'host', he: 'מארח/ת' },
  settings: { en: 'Settings', he: 'הגדרות' },
  settingsHost: { en: 'Settings · the host picks', he: 'הגדרות · המארח/ת בוחר/ת' },
  categories: { en: 'Categories', he: 'קטגוריות' },
  cardsToWin: { en: 'Cards to win', he: 'קלפים לניצחון' },
  timePerTurn: { en: 'Time per turn', he: 'זמן לכל תור' },
  seconds: { en: '{n}s', he: '{n} שנ׳' },
  noLimit: { en: 'No limit', he: 'ללא הגבלה' },
  startSolo: { en: 'Start (solo)', he: 'התחלה (לבד)' },
  startGame: { en: 'Start the game', he: 'מתחילים!' },
  waitingHost: { en: 'Waiting for the host to start…', he: 'מחכים שהמארח/ת יתחיל/תתחיל…' },
  yourTurn: { en: 'Your turn! Where does this one go?', he: 'התור שלך! איפה זה שייך?' },
  placing: { en: '{name} is placing a card…', he: '{name} ממקם/ת קלף…' },
  youTimedOut: { en: 'You ran out of time. It was {year}.', he: 'נגמר לך הזמן. זה היה ב-{year}.' },
  theyTimedOut: { en: '{name} ran out of time. It was {year}.', he: 'ל{name} נגמר הזמן. זה היה ב-{year}.' },
  youRight: { en: 'You got it: {year}!', he: 'צדקת: {year}!' },
  theyRight: { en: '{name} got it: {year}!', he: '{name} צדק/ה: {year}!' },
  wrong: { en: 'Wrong: it was {year}. The card is gone.', he: 'טעות: זה היה ב-{year}. הקלף נזרק.' },
  dragHint: { en: 'Drag the card into your timeline', he: 'גררו את הקלף לציר הזמן שלכם' },
  earlier: { en: 'Earlier', he: 'מוקדם' },
  later: { en: 'Later', he: 'מאוחר' },
  skipTurn: { en: 'Skip {name}’s turn', he: 'לדלג על התור של {name}' },
  skipConfirm: { en: 'Skip {name}’s turn?', he: 'לדלג על התור של {name}?' },
  yourTimeline: { en: 'Your timeline', he: 'ציר הזמן שלך' },
  theirTimeline: { en: '{name}’s timeline', he: 'ציר הזמן של {name}' },
  backToTurn: { en: 'Back to the turn', he: 'חזרה לתור' },
  youWin: { en: 'You win!', he: 'ניצחת!' },
  theyWin: { en: '{name} wins!', he: '{name} ניצח/ה!' },
  gameOver: { en: 'Game over', he: 'המשחק נגמר' },
  inOrder: { en: '{n} cards in the right order.', he: '{n} קלפים בסדר הנכון.' },
  yourWinning: { en: 'Your winning timeline', he: 'ציר הזמן המנצח שלך' },
  theirWinning: { en: '{name}’s winning timeline', he: 'ציר הזמן המנצח של {name}' },
  playAgain: { en: 'Play again', he: 'משחק נוסף' },
  hostRestarts: { en: 'The host can start another game.', he: 'המארח/ת יכול/ה להתחיל משחק נוסף.' },
  photo: { en: 'Photo', he: 'צילום' },
  // The daily challenge
  daily: { en: 'Daily challenge', he: 'האתגר היומי' },
  dailyBlurb: {
    en: 'The same 10 cards for everyone today. 100 points for each one you place right, and up to 50 more for speed.',
    he: 'אותם 10 קלפים לכולם היום. 100 נקודות על כל קלף שממוקם נכון, ועד 50 נוספות על מהירות.',
  },
  playDaily: { en: 'Play today’s challenge', he: 'לאתגר של היום' },
  resumeDaily: { en: 'Carry on with today’s challenge', he: 'להמשיך את האתגר של היום' },
  dailyDone: { en: 'Today: {right}/10 · {score} points', he: 'היום: {right}/10 · {score} נקודות' },
  seeResult: { en: 'See your result', he: 'לתוצאה שלך' },
  cardOf: { en: 'Card {n} of {total}', he: 'קלף {n} מתוך {total}' },
  points: { en: '{n} points', he: '{n} נקודות' },
  plusPoints: { en: 'Right! +{n}', he: 'נכון! +{n}' },
  dailyWrong: { en: 'It was {year}. No points.', he: 'זה היה ב-{year}. אין נקודות.' },
  dailyResult: { en: 'Today’s score', he: 'הניקוד של היום' },
  rightOf: { en: '{right} of 10 right', he: '{right} מתוך 10 נכונים' },
  share: { en: 'Share my score', he: 'שיתוף התוצאה' },
  copied: { en: 'Copied!', he: 'הועתק!' },
  comeBack: { en: 'A new challenge every day at {time}.', he: 'אתגר חדש כל יום ב-{time}.' },
  home: { en: 'Home', he: 'למסך הראשי' },
  loading: { en: 'Loading…', he: 'טוען…' },
  dailyError: { en: 'Couldn’t load today’s challenge. Check your connection and try again.', he: 'לא הצלחנו לטעון את האתגר של היום. בדקו את החיבור ונסו שוב.' },
  tryAgain: { en: 'Try again', he: 'לנסות שוב' },
  language: { en: 'עברית', he: 'English' },
  slogan: { en: '', he: '' },
  meter: { en: '', he: '' },
  resultBig: { en: '{score}', he: '{score}' },
  resultSub: { en: '{right} of 10 right · in {time}', he: '{right} מתוך 10 נכונים · תוך {time}' },
  shareLine: { en: '{right}/10 · {score} points', he: '{right}/10 · {score} נקודות' },
  // The first screen
  chooseTitle: { en: 'One deck of history. Three ways to play it.', he: 'חפיסה אחת של היסטוריה. שלוש דרכים לשחק בה.' },
  play: { en: 'Play', he: 'לשחק' },
  switchGame: { en: 'Switch game', he: 'החלפת משחק' },
  reset: { en: 'Reset', he: 'איפוס' },
  // Throwback's looks, to play in one the whole way (journey.ts)
  lookTitle: { en: 'Play by scrolling through all the eras, as above, or stay in one:', he: 'אפשר לגלול דרך כל התקופות, כמו למעלה, או להישאר באחת:' },
  look_now: { en: 'Today', he: 'היום' },
  look_early: { en: '2008', he: '2008' },
  look_web: { en: '1999', he: '1999' },
  look_print: { en: 'Newspaper', he: 'עיתון' },
  resetConfirm: {
    en: 'Start from scratch? This forgets today’s daily, your name, your games and your language on this device.',
    he: 'להתחיל מאפס? זה ימחק במכשיר הזה את האתגר היומי של היום, השם שלך, המשחקים והשפה.',
  },
} satisfies Record<string, Record<Lang, string>>;

export type Key = keyof typeof STRINGS;

/**
 * Each world's own words, over the ones above: Strata talks like a dig,
 * Hindsight like an eye test, and Throwback like a social feed. {vision} is Hindsight's daily score as eyesight.
 */
const WORLD_STRINGS: Record<WorldId, Partial<Record<Key, Record<Lang, string>>>> = {
  strata: {
    title: { en: 'Strata', he: 'שכבות' },
    slogan: { en: 'Dig up the past.', he: 'חופרים את העבר.' },
    tagline: {
      en: 'Every find goes in its layer: the older it is, the deeper it’s buried. History, sports, movies, reality TV and the tabloids.',
      he: 'כל ממצא נכנס לשכבה שלו: ככל שהוא עתיק יותר, הוא קבור עמוק יותר. היסטוריה, ספורט, קולנוע, ריאליטי ורכילות.',
    },
    newGame: { en: 'Start a dig with friends', he: 'חפירה חדשה עם חברים' },
    starting: { en: 'Breaking ground…', he: 'מתחילים לחפור…' },
    orJoin: { en: 'or join a friend’s dig', he: 'או הצטרפות לחפירה של חברים' },
    rule1: { en: 'Everyone starts with one find in their dig, its year showing.', he: 'כל חופר מתחיל עם ממצא אחד בחפירה, והשנה שלו גלויה.' },
    rule2: {
      en: 'On your turn you unearth a new find without its year. Drag it into your dig: newer finds near the surface, older ones deeper down.',
      he: 'בתור שלך מתגלה ממצא חדש בלי השנה. גוררים אותו לחפירה: ממצאים חדשים קרוב לפני השטח, ישנים יותר עמוק למטה.',
    },
    rule3: { en: 'Right, and the layer settles in. Wrong, and the tunnel caves in on it.', he: 'צדקתם? השכבה מתייצבת. טעיתם? המנהרה קורסת עליו.' },
    rule4: { en: 'Same year? Either side counts. The first to dig 10 layers strikes treasure.', he: 'אותה שנה? שני הצדדים נחשבים. הראשון שחופר 10 שכבות מוצא את האוצר.' },
    errNetwork: { en: 'The tunnel collapsed. Check your connection and try again.', he: 'המנהרה קרסה. בדקו את החיבור ונסו שוב.' },
    errStart: { en: 'Couldn’t break ground. Check your connection and try again.', he: 'לא הצלחנו להתחיל לחפור. בדקו את החיבור ונסו שוב.' },
    errNoGame: { en: 'There’s no dig site with the code {code}. It may have been filled in.', he: 'אין אתר חפירה עם הקוד {code}. ייתכן שכבר כוסה.' },
    errMissing: { en: 'That dig has been filled in.', he: 'החפירה הזאת כבר כוסתה.' },
    errFull: { en: 'That dig site is full.', he: 'אתר החפירה הזה מלא.' },
    finding: { en: 'Looking for the dig site…', he: 'מחפשים את אתר החפירה…' },
    invitedBy: { en: '{name} invited you to a dig.', he: '{name} מזמין/ה אותך לחפירה.' },
    invited: { en: 'You’re invited to a dig.', he: 'הוזמנת לחפירה.' },
    started: { en: 'This dig has started: you’ll get a first find and join the turns.', he: 'החפירה כבר התחילה: תקבלו ממצא ראשון ותיכנסו לסבב התורות.' },
    full: { en: 'This dig site is full', he: 'אתר החפירה מלא' },
    joinGame: { en: 'Join the dig', he: 'הצטרפות לחפירה' },
    ownGame: { en: 'Start your own dig instead', he: 'לפתוח חפירה משלי' },
    joining: { en: 'Lowering the rope…', he: 'משלשלים את החבל…' },
    connecting: { en: 'Lowering the rope…', he: 'משלשלים את החבל…' },
    reconnecting: { en: 'The rope slipped. Reconnecting…', he: 'החבל החליק. מתחברים מחדש…' },
    leave: { en: 'Climb out', he: 'יציאה' },
    leaveConfirm: { en: 'Climb out of this dig?', he: 'לצאת מהחפירה?' },
    shareText: { en: 'Come dig with me in Strata!', he: 'בואו לחפור איתי ב"שכבות"!' },
    invite: { en: 'Invite diggers', he: 'הזמנת חופרים' },
    gameCode: { en: 'Dig site code', he: 'קוד אתר החפירה' },
    players: { en: 'Diggers · {n}/{max}', he: 'חופרים · {n}/{max}' },
    host: { en: 'site lead', he: 'ראש המשלחת' },
    settingsHost: { en: 'Settings · the site lead picks', he: 'הגדרות · ראש המשלחת בוחר/ת' },
    cardsToWin: { en: 'Layers to win', he: 'שכבות לניצחון' },
    startSolo: { en: 'Break ground (solo)', he: 'מתחילים לחפור (לבד)' },
    startGame: { en: 'Break ground!', he: 'מתחילים לחפור!' },
    waitingHost: { en: 'Waiting for the site lead to break ground…', he: 'מחכים שראש המשלחת יתחיל/תתחיל לחפור…' },
    yourTurn: { en: 'Your turn! Which layer is this from?', he: 'התור שלך! מאיזו שכבה הממצא?' },
    placing: { en: '{name} is digging…', he: '{name} חופר/ת…' },
    youTimedOut: { en: 'Your lamp ran out. It was {year}.', he: 'הפנס שלך כבה. זה היה ב-{year}.' },
    theyTimedOut: { en: '{name}’s lamp ran out. It was {year}.', he: 'הפנס של {name} כבה. זה היה ב-{year}.' },
    youRight: { en: 'It settles in: {year}!', he: 'השכבה התייצבה: {year}!' },
    theyRight: { en: '{name}’s layer settles in: {year}!', he: 'השכבה של {name} התייצבה: {year}!' },
    wrong: { en: 'Cave-in! It was {year}.', he: 'קריסה! זה היה ב-{year}.' },
    earlier: { en: '⛏ Deeper · older', he: '⛏ עמוק יותר · ישן יותר' },
    later: { en: '☀ Surface · newer', he: '☀ פני השטח · חדש יותר' },
    dragHint: { en: 'Drag the find into your dig', he: 'גררו את הממצא לחפירה שלכם' },
    skipTurn: { en: 'Skip {name}’s turn', he: 'לדלג על התור של {name}' },
    yourTimeline: { en: 'Your dig', he: 'החפירה שלך' },
    theirTimeline: { en: '{name}’s dig', he: 'החפירה של {name}' },
    backToTurn: { en: 'Back to the dig', he: 'חזרה לחפירה' },
    youWin: { en: 'You struck treasure!', he: 'מצאת את האוצר!' },
    theyWin: { en: '{name} struck treasure!', he: '{name} מצא/ה את האוצר!' },
    gameOver: { en: 'The dig is over', he: 'החפירה הסתיימה' },
    inOrder: { en: '{n} layers, every one in place.', he: '{n} שכבות, כל אחת במקומה.' },
    yourWinning: { en: 'Your winning dig', he: 'החפירה המנצחת שלך' },
    theirWinning: { en: '{name}’s winning dig', he: 'החפירה המנצחת של {name}' },
    playAgain: { en: 'Dig again', he: 'חופרים שוב' },
    hostRestarts: { en: 'The site lead can start another dig.', he: 'ראש המשלחת יכול/ה להתחיל חפירה נוספת.' },
    daily: { en: 'Today’s dig site', he: 'אתר החפירה של היום' },
    dailyBlurb: {
      en: 'The same 10 finds for everyone today. 100 points for each one in the right layer, and up to 50 more for speed.',
      he: 'אותם 10 ממצאים לכולם היום. 100 נקודות על כל ממצא בשכבה הנכונה, ועד 50 נוספות על מהירות.',
    },
    playDaily: { en: 'Start digging', he: 'מתחילים לחפור' },
    resumeDaily: { en: 'Back down today’s dig', he: 'חזרה לחפירה של היום' },
    dailyDone: { en: 'Today: {right} layers deep · {score} points', he: 'היום: {right} שכבות לעומק · {score} נקודות' },
    seeResult: { en: 'See your dig', he: 'לחפירה שלך' },
    cardOf: { en: 'Find {n} of {total}', he: 'ממצא {n} מתוך {total}' },
    plusPoints: { en: 'It settles in! +{n}', he: 'השכבה התייצבה! +{n}' },
    dailyWrong: { en: 'Cave-in! It was {year}. No points.', he: 'קריסה! זה היה ב-{year}. אין נקודות.' },
    dailyResult: { en: 'Today’s dig', he: 'החפירה של היום' },
    share: { en: 'Share my dig', he: 'שיתוף החפירה' },
    comeBack: { en: 'A new dig site opens every day at {time}.', he: 'אתר חפירה חדש נפתח כל יום ב-{time}.' },
    home: { en: 'Back to the surface', he: 'חזרה לפני השטח' },
    loading: { en: 'Brushing off the dirt…', he: 'מנקים את האבק…' },
    dailyError: { en: 'The tunnel collapsed. Check your connection and try again.', he: 'המנהרה קרסה. בדקו את החיבור ונסו שוב.' },
    meter: { en: '⛏ {n} m deep', he: '⛏ עומק {n} מ׳' },
    resultBig: { en: '{score}', he: '{score}' },
    resultSub: { en: '{right} layers deep · in {time}', he: '{right} שכבות לעומק · תוך {time}' },
    shareLine: { en: 'I dug {right} layers deep · {score} points', he: 'חפרתי {right} שכבות לעומק · {score} נקודות' },
    photo: { en: 'Photo', he: 'צילום' },
  },
  hindsight: {
    title: { en: 'Hindsight', he: 'בדיעבד' },
    slogan: { en: 'Hindsight is 20/20. Is yours?', he: 'בדיעבד הכול ברור. גם לך?' },
    tagline: {
      en: 'Read each line and put it in order: history, sports, movies, reality TV and the tabloids. Get them all right for perfect 20/20 hindsight.',
      he: 'קוראים כל שורה ומסדרים לפי הסדר: היסטוריה, ספורט, קולנוע, ריאליטי ורכילות. הכול נכון? ראייה מושלמת של 20/20.',
    },
    starting: { en: 'Adjusting the lenses…', he: 'מכוונים את העדשות…' },
    joining: { en: 'Adjusting the lenses…', he: 'מכוונים את העדשות…' },
    connecting: { en: 'Adjusting the lenses…', he: 'מכוונים את העדשות…' },
    finding: { en: 'Finding the waiting room…', he: 'מחפשים את חדר ההמתנה…' },
    gameCode: { en: 'Waiting room code', he: 'קוד חדר ההמתנה' },
    yourTurn: { en: 'Your turn! Read the next line.', he: 'התור שלך! קראו את השורה הבאה.' },
    youRight: { en: 'Crystal clear: {year}!', he: 'צלול: {year}!' },
    theyRight: { en: '{name} sees it clearly: {year}!', he: '{name} רואה בבירור: {year}!' },
    wrong: { en: 'Blurry! It was {year}. The card is gone.', he: 'מטושטש! זה היה ב-{year}. הקלף נזרק.' },
    youTimedOut: { en: 'Time’s up, eyes closed. It was {year}.', he: 'הזמן נגמר, העיניים נעצמו. זה היה ב-{year}.' },
    youWin: { en: '20/20! You win!', he: '20/20! ניצחת!' },
    theyWin: { en: '{name} has 20/20 hindsight!', he: 'ל{name} יש ראייה של 20/20!' },
    daily: { en: 'Today’s eye test', he: 'בדיקת הראייה של היום' },
    dailyBlurb: {
      en: 'The same 10 cards for everyone today. Get every line right for 20/20; quicker answers score more.',
      he: 'אותם 10 קלפים לכולם היום. כל השורות נכונות? 20/20. תשובות מהירות שוות יותר נקודות.',
    },
    playDaily: { en: 'Take today’s test', he: 'לבדיקה של היום' },
    resumeDaily: { en: 'Back to today’s test', he: 'חזרה לבדיקה של היום' },
    dailyDone: { en: 'Today: 20/{vision} · {score} points', he: 'היום: 20/{vision} · {score} נקודות' },
    cardOf: { en: 'Line {n} of {total}', he: 'שורה {n} מתוך {total}' },
    plusPoints: { en: 'Clear! +{n}', he: 'צלול! +{n}' },
    dailyWrong: { en: 'Blurry: it was {year}. No points.', he: 'מטושטש: זה היה ב-{year}. אין נקודות.' },
    dailyResult: { en: 'Today’s eye test', he: 'בדיקת הראייה של היום' },
    share: { en: 'Share my vision', he: 'שיתוף הראייה שלי' },
    comeBack: { en: 'A new eye test every day at {time}.', he: 'בדיקת ראייה חדשה כל יום ב-{time}.' },
    loading: { en: 'Adjusting the lenses…', he: 'מכוונים את העדשות…' },
    dailyError: { en: 'Couldn’t focus. Check your connection and try again.', he: 'לא הצלחנו להתמקד. בדקו את החיבור ונסו שוב.' },
    meter: { en: '👓 20/{n}', he: '👓 20/{n}' },
    resultBig: { en: '20/{vision}', he: '20/{vision}' },
    resultSub: { en: '{score} points · {right} of 10 right · in {time}', he: '{score} נקודות · {right} מתוך 10 נכונים · תוך {time}' },
    shareLine: { en: 'My hindsight today: 20/{vision} 👓 · {score} points', he: 'הראייה שלי בדיעבד היום: 20/{vision} 👓 · {score} נקודות' },
    yourTimeline: { en: 'Your chart', he: 'הלוח שלך' },
    theirTimeline: { en: '{name}’s chart', he: 'הלוח של {name}' },
    yourWinning: { en: 'Your winning chart', he: 'הלוח המנצח שלך' },
    theirWinning: { en: '{name}’s winning chart', he: 'הלוח המנצח של {name}' },
    dragHint: { en: 'Drag the card into your chart', he: 'גררו את הקלף ללוח שלכם' },
  },
  throwback: {
    title: { en: 'Throwback', he: 'פלאשבק' },
    slogan: { en: 'Scroll back in time.', he: 'גוללים אחורה בזמן.' },
    tagline: {
      en: 'Every card is a post. Put it in your feed, newest on top, and keep scrolling back: through the celebs, reality TV, sports and headlines, all the way to the newspapers.',
      he: 'כל קלף הוא פוסט. שמים אותו בפיד, החדשים למעלה, וממשיכים לגלול אחורה: דרך הסלבס, הריאליטי, הספורט והכותרות, עד העיתונים.',
    },
    newGame: { en: 'Start a group with friends', he: 'קבוצה חדשה עם חברים' },
    starting: { en: 'Creating the group…', he: 'פותחים קבוצה…' },
    orJoin: { en: 'or join a friend’s group', he: 'או הצטרפות לקבוצה של חברים' },
    rule1: { en: 'Everyone starts with one post in their feed, its year showing.', he: 'כל אחד מתחיל עם פוסט אחד בפיד, והשנה שלו גלויה.' },
    rule2: {
      en: 'On your turn a new post comes in without its date. Drag it into your feed: newer posts higher up, older ones further down.',
      he: 'בתור שלך מגיע פוסט חדש בלי תאריך. גוררים אותו לפיד: פוסטים חדשים למעלה, ישנים יותר למטה.',
    },
    rule3: { en: 'Right, and it gets the likes. Wrong, and the post is deleted.', he: 'צדקתם? הוא מקבל לייקים. טעיתם? הפוסט נמחק.' },
    rule4: { en: 'Same year? Either side counts. The first to 10 posts goes viral.', he: 'אותה שנה? שני הצדדים נחשבים. הראשון שמגיע ל-10 פוסטים הופך לוויראלי.' },
    errNetwork: { en: 'No connection. Check your signal and try again.', he: 'אין קליטה. בדקו את החיבור ונסו שוב.' },
    errNoGame: { en: 'There’s no group with the code {code}. It may have been deleted.', he: 'אין קבוצה עם הקוד {code}. ייתכן שנמחקה.' },
    errMissing: { en: 'That group was deleted.', he: 'הקבוצה הזאת נמחקה.' },
    errFull: { en: 'That group is full.', he: 'הקבוצה הזאת מלאה.' },
    finding: { en: 'Finding the group…', he: 'מחפשים את הקבוצה…' },
    invitedBy: { en: '{name} added you to a group.', he: '{name} הוסיף/ה אותך לקבוצה.' },
    invited: { en: 'You’ve been added to a group.', he: 'הוסיפו אותך לקבוצה.' },
    started: { en: 'This group is already scrolling: you’ll get a first post and join the turns.', he: 'הקבוצה כבר גוללת: תקבלו פוסט ראשון ותיכנסו לסבב התורות.' },
    full: { en: 'This group is full', he: 'הקבוצה מלאה' },
    joinGame: { en: 'Join the group', he: 'הצטרפות לקבוצה' },
    ownGame: { en: 'Start your own group instead', he: 'לפתוח קבוצה משלי' },
    joining: { en: 'Loading your feed…', he: 'טוענים את הפיד…' },
    connecting: { en: 'Loading your feed…', he: 'טוענים את הפיד…' },
    reconnecting: { en: 'No signal. Reconnecting…', he: 'אין קליטה. מתחברים מחדש…' },
    leave: { en: 'Leave group', he: 'יציאה' },
    leaveConfirm: { en: 'Leave this group?', he: 'לצאת מהקבוצה?' },
    shareText: { en: 'Join my group on Throwback!', he: 'בואו לקבוצה שלי ב"פלאשבק"!' },
    invite: { en: 'Share invite link', he: 'שיתוף קישור הזמנה' },
    gameCode: { en: 'Group code', he: 'קוד הקבוצה' },
    players: { en: 'Members · {n}/{max}', he: 'חברים · {n}/{max}' },
    host: { en: 'admin', he: 'מנהל/ת' },
    settingsHost: { en: 'Settings · the admin picks', he: 'הגדרות · המנהל/ת בוחר/ת' },
    cardsToWin: { en: 'Posts to go viral', he: 'פוסטים לוויראליות' },
    startSolo: { en: 'Start scrolling (solo)', he: 'מתחילים לגלול (לבד)' },
    startGame: { en: 'Start scrolling!', he: 'מתחילים לגלול!' },
    waitingHost: { en: 'Waiting for the admin to start…', he: 'מחכים שהמנהל/ת יתחיל/תתחיל…' },
    yourTurn: { en: 'New post! Where does it go in your feed?', he: 'פוסט חדש! איפה הוא בפיד שלך?' },
    placing: { en: '{name} is typing…', he: '{name} מקליד/ה…' },
    youTimedOut: { en: 'Seen, no reply. It was {year}.', he: 'נקרא, לא נענה. זה היה ב-{year}.' },
    theyTimedOut: { en: '{name}: seen, no reply. It was {year}.', he: '{name}: נקרא, לא נענה. זה היה ב-{year}.' },
    youRight: { en: '❤️ Liked! Posted in {year}.', he: '❤️ לייק! פורסם ב-{year}.' },
    theyRight: { en: '❤️ {name}’s post got the likes: {year}.', he: '❤️ הפוסט של {name} קיבל לייקים: {year}.' },
    wrong: { en: 'This post has been deleted. It was {year}.', he: 'הפוסט הזה נמחק. זה היה ב-{year}.' },
    earlier: { en: '↓ Older', he: '↓ ישן יותר' },
    later: { en: '↑ Newest', he: '↑ הכי חדש' },
    dragHint: { en: 'Drag the post into your feed', he: 'גררו את הפוסט לפיד שלכם' },
    yourTimeline: { en: 'Your feed', he: 'הפיד שלך' },
    theirTimeline: { en: '{name}’s feed', he: 'הפיד של {name}' },
    backToTurn: { en: 'Back to the post', he: 'חזרה לפוסט' },
    youWin: { en: 'You went viral! 🔥', he: 'הפכת לוויראלי/ת! 🔥' },
    theyWin: { en: '{name} went viral! 🔥', he: '{name} הפך/ה לוויראלי/ת! 🔥' },
    gameOver: { en: 'Feed’s over', he: 'הפיד נגמר' },
    inOrder: { en: '{n} posts, all in the right order.', he: '{n} פוסטים, כולם בסדר הנכון.' },
    yourWinning: { en: 'Your viral feed', he: 'הפיד הוויראלי שלך' },
    theirWinning: { en: '{name}’s viral feed', he: 'הפיד הוויראלי של {name}' },
    playAgain: { en: 'Scroll again', he: 'גוללים שוב' },
    hostRestarts: { en: 'The admin can start another round.', he: 'המנהל/ת יכול/ה להתחיל סבב נוסף.' },
    daily: { en: 'Today’s #tbt', he: 'ה-#פלאשבק של היום' },
    dailyBlurb: {
      en: 'The same 10 posts for everyone today. 100 likes for each one in the right place in your feed, and up to 50 more for speed.',
      he: 'אותם 10 פוסטים לכולם היום. 100 לייקים על כל פוסט במקום הנכון בפיד, ועד 50 נוספים על מהירות.',
    },
    playDaily: { en: 'Start scrolling', he: 'מתחילים לגלול' },
    resumeDaily: { en: 'Back to today’s feed', he: 'חזרה לפיד של היום' },
    dailyDone: { en: 'Today: {right}/10 posts liked · {score} likes', he: 'היום: {right}/10 פוסטים עם לייק · {score} לייקים' },
    seeResult: { en: 'See your feed', he: 'לפיד שלך' },
    cardOf: { en: 'Post {n} of {total}', he: 'פוסט {n} מתוך {total}' },
    points: { en: '{n} likes', he: '{n} לייקים' },
    plusPoints: { en: '❤️ +{n} likes', he: '❤️ +{n} לייקים' },
    dailyWrong: { en: 'This post has been deleted. It was {year}.', he: 'הפוסט הזה נמחק. זה היה ב-{year}.' },
    dailyResult: { en: 'Today’s #tbt', he: 'ה-#פלאשבק של היום' },
    share: { en: 'Post my #tbt', he: 'לפרסם את הפלאשבק שלי' },
    comeBack: { en: 'A new #tbt drops every day at {time}.', he: 'פלאשבק חדש עולה כל יום ב-{time}.' },
    home: { en: 'Back to the top', he: 'חזרה למעלה' },
    loading: { en: 'Loading your feed…', he: 'טוענים את הפיד…' },
    dailyError: { en: 'No signal. Check your connection and try again.', he: 'אין קליטה. בדקו את החיבור ונסו שוב.' },
    meter: { en: '📱 {n}', he: '📱 {n}' },
    resultBig: { en: '❤️ {score}', he: '❤️ {score}' },
    resultSub: { en: '{right} of 10 posts liked · in {time}', he: '{right} מתוך 10 פוסטים עם לייק · תוך {time}' },
    shareLine: { en: '#tbt: I scrolled back 10 posts · {score} likes', he: '#פלאשבק: גללתי 10 פוסטים אחורה · {score} לייקים' },
  },
};

/**
 * Hindsight's quips, one in a bubble over each card turned over (quips.ts picks
 * the kind). Only Hindsight has them. The Hebrew keeps to forms that read the
 * same for anyone.
 */
export const QUIPS: Partial<Record<WorldId, Record<QuipKind, Text[]>>> = {
  hindsight: {
    wrong: [
      { en: 'In hindsight, literally any other year.', he: 'בדיעבד, כל שנה אחרת הייתה עדיפה.' },
      { en: 'Looking back, it was obvious. Just not to you.', he: 'בדיעבד זה היה ברור. רק לא לך.' },
      { en: 'Your optometrist called. They’re not angry, just disappointed.', he: 'האופטומטריסט התקשר. הוא לא כועס, רק מאוכזב.' },
      { en: 'Hindsight is 20/20. Yours needs a prescription.', he: 'בדיעבד הכול ברור. אצלך צריך משקפיים.' },
      { en: 'If you ever find a time machine, don’t use it. You’ll land in the wrong year.', he: 'אם תמצאו מכונת זמן, אל תשתמשו בה. תנחתו בשנה הלא נכונה.' },
      { en: 'History will remember this. Mostly to laugh.', he: 'ההיסטוריה תזכור את זה. בעיקר כדי לצחוק.' },
      { en: 'In hindsight, the Titanic also thought it was fine.', he: 'בדיעבד, גם בטיטאניק חשבו שהכול בסדר.' },
      { en: 'Bold choice. So was the Hindenburg.', he: 'בחירה נועזת. גם ההינדנבורג הייתה.' },
      { en: 'Even Napoleon misjudged Russia by less.', he: 'אפילו נפוליאון טעה ברוסיה בפחות.' },
      { en: 'Your ex saw this coming.', he: 'גם האקס שלך ראה את זה בא.' },
      { en: 'Time heals all wounds. Not this one.', he: 'הזמן מרפא הכול. חוץ מזה.' },
      { en: 'Trust your gut, they said. Your gut has a criminal record.', he: '"תסמכו על הבטן", אמרו. לבטן שלך יש תיק פלילי.' },
    ],
    right: [
      { en: 'In hindsight, you knew all along. Insufferable.', he: 'בדיעבד ידעת את זה מההתחלה. מעצבן.' },
      { en: '20/20. Your optometrist is crying with joy.', he: 'ראייה של 20/20. האופטומטריסט בוכה מאושר.' },
      { en: 'Nostradamus wants your number.', he: 'נוסטרדמוס מבקש את המספר שלך.' },
      { en: 'Correct. Nobody likes this about you.', he: 'צדקת. אף אחד לא אוהב את זה בך.' },
      { en: 'Hindsight and foresight? Leave some for the rest of us.', he: 'גם בדיעבד וגם מראש? תשאירו קצת לאחרים.' },
      { en: 'Shame you weren’t there to warn everyone.', he: 'חבל שלא היית שם להזהיר את כולם.' },
      { en: 'You’d have got a lifeboat on the Titanic. Probably.', he: 'על הטיטאניק היה לך מקום בסירת הצלה. כנראה.' },
      { en: 'You clearly lived through this. Respect your elders.', he: 'רואים שחיית את זה. מכבדים את הגיל.' },
      { en: 'Right. Suspiciously right. Are you from the future?', he: 'צדקת. חשוד מדי. באת מהעתיד?' },
    ],
    close: [{ en: 'So close. History doesn’t do “close”.', he: 'כמעט. בהיסטוריה אין "כמעט".' }],
    cold: [{ en: 'At this point, just guess “before”.', he: 'בשלב הזה, פשוט תנחשו "לפני".' }],
    hot: [{ en: 'Okay, who’s feeding you answers?', he: 'טוב, מי מעביר לך תשובות?' }],
  },
};

const nextQuip = quipDeck();

/** A quip for a card just turned over in this world, or null if it has none. */
export function quip(kind: QuipKind): string | null {
  const lines = QUIPS[world]?.[kind];
  return lines?.length ? lines[nextQuip(`${world}:${kind}`, lines.length)][lang] : null;
}

const LANG_KEY = 'hindsight:lang:v1';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'he') return saved;
  } catch {
    // No storage: go by the browser.
  }
  return /^he\b|^iw\b/i.test(navigator.language) ? 'he' : 'en';
}

export let lang: Lang = initialLang();

export function setLang(next: Lang): void {
  lang = next;
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    // Only remembering the choice is lost.
  }
  applyLang();
}

export function applyLang(): void {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
  document.title = t('title');
}

/** A word in this world, or in another one (for the first screen, which shows both). */
export function t(key: Key, vars: Record<string, string | number> = {}, w: WorldId = world): string {
  return (WORLD_STRINGS[w][key] ?? STRINGS[key])[lang].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

export const formatNumber = (n: number) => n.toLocaleString(lang === 'he' ? 'he-IL' : 'en-US');
