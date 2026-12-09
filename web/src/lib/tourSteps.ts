// First-run app tour content (D-93). The SAME file lives at web/src/lib/tourSteps.ts and mobile/src/lib/tourSteps.ts —
// edit both together. Web walks page to page and spotlights the item (`target` = a [data-tour] value); mobile shows the
// same chapters as a swipeable card deck with a "Show me" button (`route`). English + Hindi, plain words.
import type { GlyphName } from './glyphs';

type L = { en: string; hi: string };
export interface TourStep {
  id: string;
  glyph: GlyphName;
  href?: string;            // web page to open for this step
  route?: string;           // native route for "Show me"
  target?: string;          // web: [data-tour="…"] to spotlight (falls back to the nav item for `href`)
  title: L;
  body: L;
  points: L[];              // 2–3 short "you can…" lines
  tint: string;             // card accent (glyph palette)
}

export const TOUR_KEY = 'neodreams_tour_v2';

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'overview', glyph: 'brain', href: '/dashboard', route: '/(tabs)', target: 'nav-/dashboard', tint: '#4ECCAE',
    title: { en: 'Your money brain', hi: 'आपका मनी ब्रेन' },
    body: {
      en: 'Home shows the whole picture in one place: what is free to spend, how each dream is doing, and the next move that matters most.',
      hi: 'होम पर सब एक जगह: कितना पैसा खुला है, हर सपना कहाँ तक पहुँचा, और अगला सबसे ज़रूरी कदम।',
    },
    points: [
      { en: 'Next moves are ranked for you — start at the top', hi: 'अगले कदम आपके लिए क्रम में — ऊपर से शुरू करें' },
      { en: 'A 2-minute weekly check-in keeps your streak going', hi: 'हर हफ़्ते 2 मिनट का चेक-इन, आपकी स्ट्रीक बनी रहती है' },
      { en: 'It updates by itself whenever your money changes', hi: 'पैसे में बदलाव होते ही यह अपने-आप अपडेट होता है' },
    ],
  },
  {
    id: 'dreams', glyph: 'plane', href: '/goals', route: '/(tabs)/dreams', target: 'nav-/goals', tint: '#5AB0FF',
    title: { en: 'Every dream, a plan', hi: 'हर सपने का प्लान' },
    body: {
      en: 'Add anything you want — a trip, a bike, your parents’ health cover, your own café. NeoDreams works out the price, the monthly amount and the date.',
      hi: 'जो चाहें जोड़ें — ट्रिप, बाइक, माता-पिता का हेल्थ कवर, अपना कैफ़े। NeoDreams कीमत, हर महीने की रकम और तारीख़ निकाल देता है।',
    },
    points: [
      { en: '“Can I afford it?” gives a straight yes, no or how', hi: '“क्या मैं ख़रीद सकता हूँ?” — सीधा हाँ, ना या कैसे' },
      { en: 'Set what matters most; the plan shares money fairly', hi: 'जो सबसे ज़रूरी है चुनें; प्लान पैसा सही बाँटता है' },
      { en: 'Big dreams get a save + loan mix you can live with', hi: 'बड़े सपनों के लिए बचत + लोन का आरामदायक मेल' },
    ],
  },
  {
    id: 'ask', glyph: 'chat', route: '/(tabs)/ask', target: 'nav-/ask', tint: '#A58BFF',
    title: { en: 'Ask Neo anything', hi: 'Neo से कुछ भी पूछें' },
    body: {
      en: 'Type or talk to Neo in English, Hindi or Hinglish. Neo knows your numbers, so answers are about your money — not generic tips.',
      hi: 'Neo से अंग्रेज़ी, हिंदी या हिंग्लिश में लिखें या बोलें। Neo आपके नंबर जानता है, इसलिए जवाब आपके पैसे के बारे में होते हैं।',
    },
    points: [
      { en: '“Mujhe Goa jaana hai” — Neo can add it as a dream', hi: '“मुझे गोवा जाना है” — Neo इसे सपने में जोड़ सकता है' },
      { en: 'Ask it to open any page or change a date', hi: 'कोई भी पेज खोलने या तारीख़ बदलने को कहें' },
      { en: 'Voice mode feels like a phone call', hi: 'वॉइस मोड फ़ोन कॉल जैसा लगता है' },
    ],
  },
  {
    id: 'quest', glyph: 'trophy', href: '/actions', route: '/actions', target: 'quest', tint: '#FFB547',
    title: { en: 'Money Quest', hi: 'मनी क्वेस्ट' },
    body: {
      en: 'Your action plan is a game. Every step you finish clears a level on the map, moves your score and wins a scratch card.',
      hi: 'आपका एक्शन प्लान एक गेम है। हर पूरा कदम मैप पर एक लेवल पार करता है, स्कोर बढ़ाता है और स्क्रैच कार्ड जिताता है।',
    },
    points: [
      { en: 'Five stages: Safety Net → Protection → Tax Saver → Wealth Builder → Financial Freedom', hi: 'पाँच पड़ाव: सेफ़्टी नेट → सुरक्षा → टैक्स बचत → वेल्थ बिल्डर → आर्थिक आज़ादी' },
      { en: 'Every 5th level wins a golden card and a badge', hi: 'हर 5वें लेवल पर गोल्डन कार्ड और बैज' },
      { en: 'Tap any level to open that step', hi: 'कोई भी लेवल टैप करें, वो कदम खुल जाएगा' },
    ],
  },
  {
    id: 'alerts', glyph: 'bell', href: '/alerts', route: '/(tabs)/alerts', target: 'nav-/alerts', tint: '#FF7A5C',
    title: { en: 'We keep watch', hi: 'हम नज़र रखते हैं' },
    body: {
      en: 'NeoDreams watches quietly in the background and tells you before something bites — not after.',
      hi: 'NeoDreams चुपचाप नज़र रखता है और नुकसान होने से पहले बता देता है — बाद में नहीं।',
    },
    points: [
      { en: 'Tax deadlines, insurance renewals, a dream slipping', hi: 'टैक्स की तारीख़ें, बीमा रिन्यूअल, किसी सपने का पीछे होना' },
      { en: 'Salary changes and big spends noticed for you', hi: 'सैलरी में बदलाव और बड़े ख़र्च पर ध्यान' },
    ],
  },
  {
    id: 'tax', glyph: 'receipt', href: '/tax', route: '/tax', target: 'nav-/tax', tint: '#FFB547',
    title: { en: 'Tax, in plain words', hi: 'टैक्स, आसान शब्दों में' },
    body: {
      en: 'See your tax in one number, why it is that number, and the easiest ways to pay less — old vs new regime included.',
      hi: 'आपका टैक्स एक नंबर में, वो नंबर क्यों है, और कम टैक्स के आसान तरीके — पुरानी बनाम नई व्यवस्था भी।',
    },
    points: [
      { en: 'File it yourself with a step-by-step guide', hi: 'स्टेप-बाय-स्टेप गाइड से ख़ुद फ़ाइल करें' },
      { en: 'Or send your CA a ready ITR pack in one tap', hi: 'या एक टैप में अपने CA को ITR पैक भेजें' },
    ],
  },
  {
    id: 'invest', glyph: 'chartUp', href: '/invest', route: '/invest', target: 'nav-/invest', tint: '#4ECCAE',
    title: { en: 'Grow what you save', hi: 'बचत को बढ़ाएँ' },
    body: {
      en: 'See where your money sits today, how it should be spread for your age and goals, and how much to put in each month.',
      hi: 'देखें आपका पैसा आज कहाँ है, आपकी उम्र और सपनों के हिसाब से कैसे बँटना चाहिए, और हर महीने कितना लगाना है।',
    },
    points: [
      { en: 'Safety first: emergency fund and costly debt come before investing', hi: 'पहले सुरक्षा: इमरजेंसी फ़ंड और महँगा कर्ज़ पहले' },
      { en: 'Projections show what steady saving adds up to', hi: 'अनुमान दिखाता है कि नियमित बचत कितनी बनती है' },
    ],
  },
  {
    id: 'insurance', glyph: 'shield', href: '/insurance', route: '/insurance', target: 'nav-/insurance', tint: '#5AB0FF',
    title: { en: 'Covered, not oversold', hi: 'सुरक्षा, बिना फ़ालतू बिक्री' },
    body: {
      en: 'Upload your policies and NeoDreams reads them for you — cover, premium and renewal dates — then shows any real gap.',
      hi: 'अपनी पॉलिसी अपलोड करें, NeoDreams कवर, प्रीमियम और रिन्यूअल की तारीख़ पढ़ लेता है — फिर असली कमी दिखाता है।',
    },
    points: [
      { en: 'Compare plans side by side when you need one', hi: 'ज़रूरत हो तो प्लान साथ-साथ तुलना करें' },
      { en: 'Reminders before every renewal', hi: 'हर रिन्यूअल से पहले याद दिलाना' },
    ],
  },
  {
    id: 'docs', glyph: 'folder', href: '/records', route: '/records', target: 'nav-/records', tint: '#A58BFF',
    title: { en: 'Drop in your papers', hi: 'अपने काग़ज़ डालें' },
    body: {
      en: 'Payslips, Form 16, bank statements, rent receipts — upload once and every page gets sharper. AI reads them; you confirm.',
      hi: 'पे-स्लिप, फ़ॉर्म 16, बैंक स्टेटमेंट, रेंट रसीद — एक बार अपलोड करें, हर पेज बेहतर हो जाता है। AI पढ़ता है, आप पुष्टि करते हैं।',
    },
    points: [
      { en: 'Every file is encrypted before it is stored', hi: 'हर फ़ाइल सेव होने से पहले एन्क्रिप्ट होती है' },
      { en: 'Share with your own CA from Your CA', hi: '“आपका CA” से अपने CA के साथ शेयर करें' },
    ],
  },
  {
    id: 'settings', glyph: 'settings', href: '/settings', route: '/settings', target: 'nav-/settings', tint: '#FF6B8B',
    title: { en: 'Make it yours', hi: 'अपने हिसाब से' },
    body: {
      en: 'Switch the whole app to Hindi, update your details, or download and delete your data any time. You can replay this tour from here too.',
      hi: 'पूरा ऐप हिंदी में करें, अपनी जानकारी बदलें, या कभी भी अपना डेटा डाउनलोड या डिलीट करें। यह टूर यहीं से दोबारा देख सकते हैं।',
    },
    points: [
      { en: 'No bank passwords, ever. Your data stays in India', hi: 'बैंक पासवर्ड कभी नहीं। आपका डेटा भारत में रहता है' },
    ],
  },
];

export const TOUR_INTRO = {
  hello: { en: 'Hi{name}! I’m Neo.', hi: 'नमस्ते{name}! मैं Neo हूँ।' },
  lead: {
    en: 'NeoDreams is one money brain that turns every dream into a plan — and quietly handles tax, insurance and investing in the background.',
    hi: 'NeoDreams एक मनी ब्रेन है जो हर सपने को प्लान में बदलता है — और टैक्स, बीमा, निवेश चुपचाप संभालता है।',
  },
  promises: [
    { glyph: 'sparkle' as GlyphName, en: 'Tell it your dreams', hi: 'अपने सपने बताइए' },
    { glyph: 'calculator' as GlyphName, en: 'Get a plan with real numbers', hi: 'असली नंबरों वाला प्लान पाइए' },
    { glyph: 'check' as GlyphName, en: 'Do one small move at a time', hi: 'एक बार में एक छोटा कदम' },
  ],
  start: { en: 'Show me around · 1 min', hi: 'घुमाइए · 1 मिनट' },
  skip: { en: 'I’ll explore myself', hi: 'मैं ख़ुद देख लूँगा' },
};

export const TOUR_OUTRO = {
  title: { en: 'You’re all set!', hi: 'सब तैयार है!' },
  body: {
    en: 'Start small: add one dream, or clear your first level. Neo is always one tap away if you get stuck.',
    hi: 'छोटे से शुरू करें: एक सपना जोड़ें, या पहला लेवल पार करें। अटकें तो Neo बस एक टैप दूर है।',
  },
  dream: { en: 'Add a dream', hi: 'सपना जोड़ें' },
  move: { en: 'Play level 1', hi: 'लेवल 1 खेलें' },
};

export const TOUR_UI = {
  next: { en: 'Next', hi: 'आगे' },
  back: { en: 'Back', hi: 'पीछे' },
  skip: { en: 'Skip tour', hi: 'टूर छोड़ें' },
  done: { en: 'Done', hi: 'हो गया' },
  showMe: { en: 'Show me', hi: 'दिखाइए' },
  step: { en: 'Step', hi: 'कदम' },
  of: { en: 'of', hi: '/' },
  replay: { en: 'Replay the app tour', hi: 'ऐप टूर दोबारा देखें' },
};
