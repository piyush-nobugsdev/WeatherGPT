import { LanguageCode } from "@/lib/weather-api";

export type TranslationDict = {
  skipToChat: string;
  forecastsBy: string;
  eyebrow: string;
  heroTitleTop: string;
  heroTitleBottom: string;
  heroSubtitle: string;
  chatKicker: string;
  chatHeading: string;
  statusReady: string;
  autoSpeakOn: string;
  autoSpeakOff: string;
  welcomeTitle: string;
  welcomeCopy: string;
  suggestions: [string, string, string];
  youLabel: string;
  assistantLabel: string;
  listen: string;
  stop: string;
  loadingForecast: string;
  askLabel: string;
  askPlaceholder: string;
  enterToSend: string;
  shiftEnterHint: string;
  sendQuestion: string;
  recordVoice: string;
  stopRecording: string;
  transcribingVoice: string;
  locationKicker: string;
  locationHeading: string;
  locationDescription: string;
  useMyLocation: string;
  findingLocation: string;
  orSearchPlace: string;
  searchLabel: string;
  searchPlaceholder: string;
  noMatchingPlaces: string;
  clearSelectedLocation: string;
  coordinatesSelected: string;
  forecastKicker: string;
  yourForecast: string;
  currentModelConditions: string;
  feelsLike: string;
  humidity: string;
  wind: string;
  precipitation: string;
  uvIndex: string;
  sunrise: string;
  sunset: string;
  next24Hours: string;
  next7Days: string;
  forecastNote: string;
  readyForForecast: string;
  forecastYourWay: string;
  askFirstForecast: string;
  chooseLocationPrompt: string;
  privacyNote: string;
  footerLeft: string;
  footerRight: string;
  choosePlaceFirst: string;
  geoUnavailable: string;
  geoDenied: string;
  geoTimeout: string;
  geoFailed: string;
  ambiguousPrompt: string;
  themeDark: string;
  themeLight: string;
  languageLabel: string;
};

export const LANGUAGE_OPTIONS: Array<{ code: LanguageCode; label: string }> = [
  { code: "en", label: "EN" },
  { code: "hi", label: "हिन्दी" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "te", label: "తెలుగు" },
];

export const translations: Record<LanguageCode, TranslationDict> = {
  en: {
    skipToChat: "Skip to weather chat",
    forecastsBy: "Forecasts by",
    eyebrow: "WEATHER, IN BETTER FOCUS",
    heroTitleTop: "A little more",
    heroTitleBottom: "in tune with outside.",
    heroSubtitle:
      "Ask a question, pick a place, and get a forecast that tells you what the data actually says.",
    chatKicker: "YOUR WEATHER ASSISTANT",
    chatHeading: "What would you like to know?",
    statusReady: "READY WHEN YOU ARE",
    autoSpeakOn: "Auto-speak: On",
    autoSpeakOff: "Auto-speak: Off",
    welcomeTitle: "Start with a question",
    welcomeCopy: "Try one of these, or ask in your own words.",
    suggestions: [
      "What's the weather right now?",
      "Will it rain this afternoon?",
      "What's the forecast tomorrow?",
    ],
    youLabel: "YOU",
    assistantLabel: "WEATHERGPT",
    listen: "Listen",
    stop: "Stop",
    loadingForecast: "Loading forecast",
    askLabel: "Ask a weather question",
    askPlaceholder: "Ask about today, rain, or the week ahead...",
    enterToSend: "Enter to send",
    shiftEnterHint: "Shift + Enter for a new line",
    sendQuestion: "Send question",
    recordVoice: "Record voice question",
    stopRecording: "Stop recording",
    transcribingVoice: "Transcribing voice...",
    locationKicker: "MAKE IT YOURS",
    locationHeading: "Choose your place",
    locationDescription:
      "Forecasts are based on a place you choose or your device location.",
    useMyLocation: "Use my location",
    findingLocation: "Finding your location...",
    orSearchPlace: "OR SEARCH A PLACE",
    searchLabel: "Search for a city, town, or place",
    searchPlaceholder: "City, town, or place",
    noMatchingPlaces: "No matching places. Try adding a region.",
    clearSelectedLocation: "Clear selected location",
    coordinatesSelected: "Coordinates selected",
    forecastKicker: "A QUICK LOOK",
    yourForecast: "Your forecast",
    currentModelConditions: "Current model conditions",
    feelsLike: "FEELS LIKE",
    humidity: "HUMIDITY",
    wind: "WIND",
    precipitation: "PRECIPITATION",
    uvIndex: "UV INDEX",
    sunrise: "SUNRISE",
    sunset: "SUNSET",
    next24Hours: "NEXT 24 HOURS",
    next7Days: "7-DAY FORECAST",
    forecastNote:
      "Model-based forecast. Not an official weather warning.",
    readyForForecast: "Ready for your first forecast",
    forecastYourWay: "A forecast, your way",
    askFirstForecast: "Ask a question to see conditions and the days ahead.",
    chooseLocationPrompt: "Choose a location, then ask what you’d like to know.",
    privacyNote: "Your precise location is not saved.",
    footerLeft: "WeatherGPT · V2",
    footerRight: "Live weather forecasts",
    choosePlaceFirst: "Choose a place or use your current location first.",
    geoUnavailable:
      "Location isn't available in this browser. Search for a place instead.",
    geoDenied:
      "Location permission was denied. Search for a city or town instead.",
    geoTimeout:
      "Location lookup timed out. Try again or search for a place.",
    geoFailed: "We couldn't access your location. Search for a place instead.",
    ambiguousPrompt: "Choose which place you meant, then ask again.",
    themeDark: "Dark",
    themeLight: "Light",
    languageLabel: "Language",
  },
  hi: {
    skipToChat: "मौसम चैट पर जाएँ",
    forecastsBy: "पूर्वानुमान स्रोत:",
    eyebrow: "मौसम की सटीक जानकारी",
    heroTitleTop: "बाहर के मौसम से",
    heroTitleBottom: "कदम मिलाकर चलें।",
    heroSubtitle:
      "अपना सवाल पूछें, स्थान चुनें, और डेटा पर आधारित सही मौसम जानकारी पाएँ।",
    chatKicker: "आपका मौसम सहायक",
    chatHeading: "आप क्या जानना चाहते हैं?",
    statusReady: "तैयार",
    autoSpeakOn: "ऑटो-स्पीक: चालू",
    autoSpeakOff: "ऑटो-स्पीक: बंद",
    welcomeTitle: "एक सवाल से शुरू करें",
    welcomeCopy: "नीचे दिए गए सुझाव चुनें या अपने शब्दों में पूछें।",
    suggestions: [
      "अभी मौसम कैसा है?",
      "क्या आज दोपहर बारिश होगी?",
      "कल का मौसम कैसा रहेगा?",
    ],
    youLabel: "आप",
    assistantLabel: "WEATHERGPT",
    listen: "सुनें",
    stop: "रोकें",
    loadingForecast: "पूर्वानुमान लोड हो रहा है",
    askLabel: "मौसम का सवाल पूछें",
    askPlaceholder: "आज, बारिश या इस सप्ताह के मौसम के बारे में पूछें...",
    enterToSend: "भेजने के लिए Enter दबाएँ",
    shiftEnterHint: "नई लाइन के लिए Shift + Enter",
    sendQuestion: "सवाल भेजें",
    recordVoice: "आवाज़ में सवाल रिकॉर्ड करें",
    stopRecording: "रिकॉर्डिंग रोकें",
    transcribingVoice: "आवाज़ समझी जा रही है...",
    locationKicker: "अपना स्थान चुनें",
    locationHeading: "शहर या जगह चुनें",
    locationDescription:
      "पूर्वानुमान आपके चुने हुए स्थान या डिवाइस की लोकेशन पर आधारित होता है।",
    useMyLocation: "मेरी लोकेशन इस्तेमाल करें",
    findingLocation: "लोकेशन खोजी जा रही है...",
    orSearchPlace: "या स्थान खोजें",
    searchLabel: "शहर, कस्बा या स्थान खोजें",
    searchPlaceholder: "शहर या स्थान का नाम",
    noMatchingPlaces: "कोई स्थान नहीं मिला। राज्य या क्षेत्र जोड़कर खोजें।",
    clearSelectedLocation: "चुना हुआ स्थान हटाएँ",
    coordinatesSelected: "निर्देशांक चुने गए",
    forecastKicker: "त्वरित झलक",
    yourForecast: "आपका पूर्वानुमान",
    currentModelConditions: "वर्तमान मॉडल स्थिति",
    feelsLike: "महसूस तापमान",
    humidity: "नमी",
    wind: "हवा",
    precipitation: "वर्षा",
    uvIndex: "यूवी इंडेक्स",
    sunrise: "सूर्योदय",
    sunset: "सूर्यास्त",
    next24Hours: "अगले 24 घंटे",
    next7Days: "7 दिनों का पूर्वानुमान",
    forecastNote:
      "मॉडल आधारित पूर्वानुमान। यह आधिकारिक मौसम चेतावनी नहीं है।",
    readyForForecast: "पहले पूर्वानुमान के लिए तैयार",
    forecastYourWay: "मौसम, आपके अनुसार",
    askFirstForecast: "मौसम की स्थिति देखने के लिए कोई सवाल पूछें।",
    chooseLocationPrompt: "स्थान चुनें, फिर अपना सवाल पूछें।",
    privacyNote: "आपकी सटीक लोकेशन सेव नहीं की जाती।",
    footerLeft: "WeatherGPT · V2",
    footerRight: "मौसम पूर्वानुमान",
    choosePlaceFirst: "पहले कोई स्थान चुनें या अपनी लोकेशन साझा करें।",
    geoUnavailable: "इस ब्राउज़र में लोकेशन उपलब्ध नहीं है। स्थान खोजें।",
    geoDenied: "लोकेशन अनुमति अस्वीकार की गई। कृपया शहर खोजें।",
    geoTimeout: "लोकेशन खोजने में समय समाप्त हुआ। फिर प्रयास करें।",
    geoFailed: "लोकेशन प्राप्त नहीं हो सकी। कृपया शहर खोजें।",
    ambiguousPrompt: "सही स्थान चुनें और फिर से पूछें।",
    themeDark: "डार्क",
    themeLight: "लाइट",
    languageLabel: "भाषा",
  },
  kn: {
    skipToChat: "ಹವಾಮಾನ ಚಾಟ್‌ಗೆ ತೆರಳಿ",
    forecastsBy: "ಮುನ್ಸೂಚನೆ:",
    eyebrow: "ಹವಾಮಾನದ ಸ್ಪಷ್ಟ ಮಾಹಿತಿ",
    heroTitleTop: "ಹೊರಗಿನ ಹವಾಮಾನದ",
    heroTitleBottom: "ನಿಖರ ಅರಿವು.",
    heroSubtitle:
      "ಪ್ರಶ್ನೆ ಕೇಳಿ, ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ, ಮತ್ತು ಡೇಟಾ ಆಧಾರಿತ ಹವಾಮಾನ ವರದಿಯನ್ನು ಪಡೆಯಿರಿ.",
    chatKicker: "ನಿಮ್ಮ ಹವಾಮಾನ ಸಹಾಯಕ",
    chatHeading: "ನೀವು ಏನು ತಿಳಿಯಲು ಬಯಸುತ್ತೀರಿ?",
    statusReady: "ಸಿದ್ಧವಾಗಿದೆ",
    autoSpeakOn: "ಸ್ವಯಂ-ಧ್ವನಿ: ಆನ್",
    autoSpeakOff: "ಸ್ವಯಂ-ಧ್ವನಿ: ಆಫ್",
    welcomeTitle: "ಒಂದು ಪ್ರಶ್ನೆಯೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಿ",
    welcomeCopy: "ಕೆಳಗಿನವುಗಳಲ್ಲಿ ಒಂದನ್ನು ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ನಿಮ್ಮ ಮಾತಿನಲ್ಲಿ ಕೇಳಿ.",
    suggestions: [
      "ಈಗ ಹವಾಮಾನ ಹೇಗಿದೆ?",
      "ಇಂದು ಮಧ್ಯಾಹ್ನ ಮಳೆ ಬರುತ್ತದೆಯೇ?",
      "ನಾಳೆ ಹವಾಮಾನ ಹೇಗಿರುತ್ತದೆ?",
    ],
    youLabel: "ನೀವು",
    assistantLabel: "WEATHERGPT",
    listen: "ಕೇಳಿ",
    stop: "ನಿಲ್ಲಿಸಿ",
    loadingForecast: "ಮುನ್ಸೂಚನೆ ಲೋಡ್ ಆಗುತ್ತಿದೆ",
    askLabel: "ಹವಾಮಾನ ಪ್ರಶ್ನೆ ಕೇಳಿ",
    askPlaceholder: "ಇಂದು, ಮಳೆ ಅಥವಾ ವಾರದ ಹವಾಮಾನದ ಬಗ್ಗೆ ಕೇಳಿ...",
    enterToSend: "ಕಳುಹಿಸಲು Enter ಒತ್ತಿರಿ",
    shiftEnterHint: "ಹೊಸ ಸಾಲಿಗೆ Shift + Enter",
    sendQuestion: "ಪ್ರಶ್ನೆ ಕಳುಹಿಸಿ",
    recordVoice: "ಧ್ವನಿ ಪ್ರಶ್ನೆ ರೆಕಾರ್ಡ್ ಮಾಡಿ",
    stopRecording: "ರೆಕಾರ್ಡಿಂಗ್ ನಿಲ್ಲಿಸಿ",
    transcribingVoice: "ಧ್ವನಿಯನ್ನು ಗುರುತಿಸಲಾಗುತ್ತಿದೆ...",
    locationKicker: "ನಿಮ್ಮ ಸ್ಥಳ",
    locationHeading: "ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ",
    locationDescription:
      "ಮುನ್ಸೂಚನೆಯು ನೀವು ಆಯ್ಕೆಮಾಡಿದ ಸ್ಥಳ ಅಥವಾ ಸಾಧನದ ಸ್ಥಳವನ್ನು ಆಧರಿಸಿದೆ.",
    useMyLocation: "ನನ್ನ ಸ್ಥಳ ಬಳಸಿ",
    findingLocation: "ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ...",
    orSearchPlace: "ಅಥವಾ ಸ್ಥಳ ಹುಡುಕಿ",
    searchLabel: "ನಗರ, ಪಟ್ಟಣ ಅಥವಾ ಸ್ಥಳ ಹುಡುಕಿ",
    searchPlaceholder: "ನಗರ ಅಥವಾ ಸ್ಥಳ",
    noMatchingPlaces: "ಯಾವುದೇ ಸ್ಥಳ ಕಂಡುಬಂದಿಲ್ಲ.",
    clearSelectedLocation: "ಆಯ್ಕೆಮಾಡಿದ ಸ್ಥಳವನ್ನು ತೆರವುಗೊಳಿಸಿ",
    coordinatesSelected: "ಸ್ಥಳ ನಿರ್ದೇಶಾಂಕ ಆಯ್ಕೆಯಾಗಿದೆ",
    forecastKicker: "ತ್ವರಿತ ನೋಟ",
    yourForecast: "ನಿಮ್ಮ ಮುನ್ಸೂಚನೆ",
    currentModelConditions: "ಪ್ರಸ್ತುತ ಮಾದರಿ ಸ್ಥಿತಿ",
    feelsLike: "ಅನುಭವವಾಗುವ ತಾಪ",
    humidity: "ಆರ್ದ್ರತೆ",
    wind: "ಗಾಳಿ",
    precipitation: "ಮಳೆ",
    uvIndex: "ಯುವಿ ಸೂಚ್ಯಂಕ",
    sunrise: "ಸೂರ್ಯೋದಯ",
    sunset: "ಸೂರ್ಯಾಸ್ತ",
    next24Hours: "ಮುಂದಿನ 24 ಗಂಟೆಗಳು",
    next7Days: "7 ದಿನಗಳ ಮುನ್ಸೂಚನೆ",
    forecastNote:
      "ಮಾದರಿ ಆಧಾರಿತ ಮುನ್ಸೂಚನೆ. ಇದು ಅಧಿಕೃತ ಎಚ್ಚರಿಕೆಯಲ್ಲ.",
    readyForForecast: "ಮೊದಲ ಮುನ್ಸೂಚನೆಗೆ ಸಿದ್ಧ",
    forecastYourWay: "ನಿಮ್ಮಿಷ್ಟದ ಹವಾಮಾನ",
    askFirstForecast: "ಹವಾಮಾನ ವಿವರಗಳನ್ನು ನೋಡಲು ಪ್ರಶ್ನೆ ಕೇಳಿ.",
    chooseLocationPrompt: "ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ, ನಂತರ ಕೇಳಿ.",
    privacyNote: "ನಿಮ್ಮ ನಿಖರ ಸ್ಥಳವನ್ನು ಉಳಿಸಲಾಗುವುದಿಲ್ಲ.",
    footerLeft: "WeatherGPT · V2",
    footerRight: "ಹವಾಮಾನ ಮುನ್ಸೂಚನೆ",
    choosePlaceFirst: "ದಯವಿಟ್ಟು ಮೊದಲು ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    geoUnavailable: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಸ್ಥಳ ಸೇವೆ ಲಭ್ಯವಿಲ್ಲ. ಸ್ಥಳವನ್ನು ಹುಡುಕಿ.",
    geoDenied: "ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ನಗರವನ್ನು ಹುಡುಕಿ.",
    geoTimeout: "ಸ್ಥಳ ಹುಡುಕಲು ಸಮಯ ಮೀರಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    geoFailed: "ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ನಗರವನ್ನು ಹುಡುಕಿ.",
    ambiguousPrompt: "ಸರಿಯಾದ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಮತ್ತೆ ಕೇಳಿ.",
    themeDark: "ಡಾರ್ಕ್",
    themeLight: "ಲೈಟ್",
    languageLabel: "ಭಾಷೆ",
  },
  te: {
    skipToChat: "వాతావరణ చాట్‌కు వెళ్లండి",
    forecastsBy: "సూచనలు:",
    eyebrow: "స్పష్టమైన వాతావరణ సమాచారం",
    heroTitleTop: "బయటి వాతావరణంతో",
    heroTitleBottom: "మరింత అవగాహన.",
    heroSubtitle:
      "ప్రశ్న అడగండి, స్థలాన్ని ఎంచుకోండి, డేటా ఆధారిత ఖచ్చితమైన వాతావరణాన్ని తెలుసుకోండి.",
    chatKicker: "మీ వాతావరణ సహాయకుడు",
    chatHeading: "మీరు ఏమి తెలుసుకోవాలనుకుంటున్నారు?",
    statusReady: "సిద్ధంగా ఉంది",
    autoSpeakOn: "ఆటో-స్పీక్: ఆన్",
    autoSpeakOff: "ఆటో-స్పీక్: ఆఫ్",
    welcomeTitle: "ఒక ప్రశ్నతో ప్రారంభించండి",
    welcomeCopy: "కింది వాటిలో ఒకదాన్ని ఎంచుకోండి లేదా మీ మాటల్లో అడగండి.",
    suggestions: [
      "ఇప్పుడు వాతావరణం ఎలా ఉంది?",
      "ఈరోజు మధ్యాహ్నం వర్షం పడుతుందా?",
      "రేపు వాతావరణం ఎలా ఉంటుంది?",
    ],
    youLabel: "మీరు",
    assistantLabel: "WEATHERGPT",
    listen: "వినండి",
    stop: "ఆపండి",
    loadingForecast: "వాతావరణ సూచన లోడ్ అవుతోంది",
    askLabel: "వాతావరణ ప్రశ్న అడగండి",
    askPlaceholder: "ఈరోజు, వర్షం లేదా వారపు వాతావరణం గురించి అడగండి...",
    enterToSend: "పంపడానికి Enter నొక్కండి",
    shiftEnterHint: "కొత్త లైన్ కోసం Shift + Enter",
    sendQuestion: "ప్రశ్న పంపండి",
    recordVoice: "వాయిస్ ప్రశ్న రికార్డ్ చేయండి",
    stopRecording: "రికార్డింగ్ ఆపండి",
    transcribingVoice: "మాటను గుర్తిస్తోంది...",
    locationKicker: "మీ స్థలం",
    locationHeading: "స్థలాన్ని ఎంచుకోండి",
    locationDescription:
      "సూచనలు మీరు ఎంచుకున్న స్థలం లేదా పరికర లొకేషన్ ఆధారంగా ఉంటాయి.",
    useMyLocation: "నా లొకేషన్ ఉపయోగించండి",
    findingLocation: "మీ లొకేషన్‌ను కనుగొంటోంది...",
    orSearchPlace: "లేదా స్థలాన్ని వెతకండి",
    searchLabel: "నగరం, పట్టణం లేదా స్థలాన్ని వెతకండి",
    searchPlaceholder: "నగరం లేదా స్థలం",
    noMatchingPlaces: "సరిపోయే స్థలాలు కనుగొనబడలేదు.",
    clearSelectedLocation: "ఎంచుకున్న స్థలాన్ని తొలగించండి",
    coordinatesSelected: "నిర్దేశాంకాలు ఎంచుకోబడ్డాయి",
    forecastKicker: "త్వరిత వీక్షణ",
    yourForecast: "మీ వాతావరణ సూచన",
    currentModelConditions: "ప్రస్తుత మోడల్ పరిస్థితులు",
    feelsLike: "అనిపించే ఉష్ణోగ్రత",
    humidity: "తేమ",
    wind: "గాలి",
    precipitation: "వర్షపాతం",
    uvIndex: "యువి ఇండెక్స్",
    sunrise: "సూర్యోదయం",
    sunset: "సూర్యాస్తమయం",
    next24Hours: "రాబోయే 24 గంటలు",
    next7Days: "7 రోజుల సూచన",
    forecastNote:
      "మోడల్ ఆధారిత సూచన. ఇది అధికారిక హెచ్చరిక కాదు.",
    readyForForecast: "మొదటి సూచనకు సిద్ధం",
    forecastYourWay: "మీకు తగిన వాతావరణం",
    askFirstForecast: "వివరాలు చూడటానికి ప్రశ్న అడగండి.",
    chooseLocationPrompt: "స్థలాన్ని ఎంచుకుని, మీ ప్రశ్న అడగండి.",
    privacyNote: "మీ ఖచ్చితమైన లొకేషన్ సేవ్ చేయబడదు.",
    footerLeft: "WeatherGPT · V2",
    footerRight: "వాతావరణ సూచనలు",
    choosePlaceFirst: "దయచేసి ముందుగా స్థలాన్ని ఎంచుకోండి.",
    geoUnavailable: "ఈ బ్రౌజర్‌లో లొకేషన్ అందుబాటులో లేదు. స్థలాన్ని వెతకండి.",
    geoDenied: "లొకేషన్ అనుమతి నిరాకరించబడింది. నగరాన్ని వెతకండి.",
    geoTimeout: "లొకేషన్ సమయం ముగిసింది. మళ్లీ ప్రయత్నించండి.",
    geoFailed: "లొకేషన్ పొందలేకపోయాము. నగరాన్ని వెతకండి.",
    ambiguousPrompt: "సరైన స్థలాన్ని ఎంచుకుని మళ్లీ అడగండి.",
    themeDark: "డార్క్",
    themeLight: "లైట్",
    languageLabel: "భాష",
  },
};
