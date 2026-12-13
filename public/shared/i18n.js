// What Mahiti says (spoken and shown) and the labels on screen.
// Every spoken line is at most two short sentences.

export const LANGS = {
  kn: { label: 'ಕನ್ನಡ', speech: 'kn-IN', locale: 'kn-IN' },
  hi: { label: 'हिन्दी', speech: 'hi-IN', locale: 'hi-IN' },
  en: { label: 'English', speech: 'en-IN', locale: 'en-IN' },
};

export const SAY = {
  greet: {
    en: 'Namaskara. What do you want to know from the government? Say it in your own words.',
    kn: 'ನಮಸ್ಕಾರ. ಸರ್ಕಾರದಿಂದ ನಿಮಗೆ ಯಾವ ಮಾಹಿತಿ ಬೇಕು? ನಿಮ್ಮದೇ ಮಾತಿನಲ್ಲಿ ಹೇಳಿ.',
    hi: 'नमस्ते। आप सरकार से क्या जानना चाहते हैं? अपने शब्दों में बताइए।',
  },
  restateCase: {
    en: 'You want information about {topic}.',
    kn: 'ನಿಮಗೆ {topic} ಬಗ್ಗೆ ಮಾಹಿತಿ ಬೇಕು.',
    hi: 'आपको {topic} के बारे में जानकारी चाहिए।',
  },
  restateGeneric: {
    en: 'You want information about this: {q}.',
    kn: 'ನಿಮಗೆ ಈ ವಿಷಯದ ಬಗ್ಗೆ ಮಾಹಿತಿ ಬೇಕು: {q}.',
    hi: 'आपको इस बारे में जानकारी चाहिए: {q}।',
  },
  askOffice: {
    en: 'Which office or department is this about?',
    kn: 'ಇದು ಯಾವ ಕಚೇರಿ ಅಥವಾ ಇಲಾಖೆಗೆ ಸಂಬಂಧಿಸಿದ್ದು?',
    hi: 'यह किस दफ़्तर या विभाग से जुड़ा है?',
  },
  askPlaceRoad: {
    en: 'Which ward or village is this road in? Say the ward number and area, or the village and taluk.',
    kn: 'ಈ ರಸ್ತೆ ಯಾವ ವಾರ್ಡ್ ಅಥವಾ ಗ್ರಾಮದಲ್ಲಿದೆ? ವಾರ್ಡ್ ಸಂಖ್ಯೆ ಮತ್ತು ಬಡಾವಣೆ, ಅಥವಾ ಗ್ರಾಮ ಮತ್ತು ತಾಲ್ಲೂಕು ಹೇಳಿ.',
    hi: 'यह सड़क किस वार्ड या गाँव में है? वार्ड नंबर और इलाका, या गाँव और तालुक बताइए।',
  },
  askPlaceHome: {
    en: 'Which village or ward do you live in, and which taluk?',
    kn: 'ನಿಮ್ಮ ಗ್ರಾಮ ಅಥವಾ ವಾರ್ಡ್ ಯಾವುದು, ಮತ್ತು ಯಾವ ತಾಲ್ಲೂಕು?',
    hi: 'आप किस गाँव या वार्ड में रहते हैं, और कौन-सा तालुक?',
  },
  askPlaceSchool: {
    en: 'Which school? Say the school name and the village or ward.',
    kn: 'ಯಾವ ಶಾಲೆ? ಶಾಲೆಯ ಹೆಸರು ಮತ್ತು ಗ್ರಾಮ ಅಥವಾ ವಾರ್ಡ್ ಹೇಳಿ.',
    hi: 'कौन-सा स्कूल? स्कूल का नाम और गाँव या वार्ड बताइए।',
  },
  askPlaceFarm: {
    en: 'Where is your land? Say the village and taluk.',
    kn: 'ನಿಮ್ಮ ಜಮೀನು ಎಲ್ಲಿದೆ? ಗ್ರಾಮ ಮತ್ತು ತಾಲ್ಲೂಕು ಹೇಳಿ.',
    hi: 'आपकी ज़मीन कहाँ है? गाँव और तालुक बताइए।',
  },
  confirmPlace: {
    en: '{place}. Is that correct? Say yes or no.',
    kn: '{place}. ಸರಿಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.',
    hi: '{place}। क्या यह सही है? हाँ या नहीं बोलिए।',
  },
  placeAgain: {
    en: 'Sorry. Please say the place again, slowly. You can say numbers digit by digit.',
    kn: 'ಕ್ಷಮಿಸಿ. ದಯವಿಟ್ಟು ಸ್ಥಳವನ್ನು ನಿಧಾನವಾಗಿ ಮತ್ತೆ ಹೇಳಿ. ಸಂಖ್ಯೆಯನ್ನು ಒಂದೊಂದೇ ಅಂಕಿಯಾಗಿ ಹೇಳಬಹುದು.',
    hi: 'माफ़ कीजिए। जगह फिर से धीरे बोलिए। नंबर एक-एक अंक करके बोल सकते हैं।',
  },
  chooseOffice: {
    en: 'This can go to two offices. First, {a}. Second, {b}. Say first or second.',
    kn: 'ಇದು ಎರಡು ಕಚೇರಿಗಳಿಗೆ ಹೋಗಬಹುದು. ಮೊದಲನೆಯದು {a}, ಎರಡನೆಯದು {b}. ಮೊದಲನೆಯದು ಅಥವಾ ಎರಡನೆಯದು ಎಂದು ಹೇಳಿ.',
    hi: 'यह दो दफ़्तरों में जा सकता है। पहला, {a}। दूसरा, {b}। पहला या दूसरा बोलिए।',
  },
  askPeriod: {
    en: 'Since when? For example, since March, or for six months.',
    kn: 'ಯಾವಾಗಿನಿಂದ? ಉದಾಹರಣೆಗೆ, ಮಾರ್ಚ್‌ನಿಂದ, ಅಥವಾ ಆರು ತಿಂಗಳಿಂದ.',
    hi: 'कब से? जैसे, मार्च से, या छह महीने से।',
  },
  askName: {
    en: 'Now your details for the application. Please say your full name.',
    kn: 'ಈಗ ಅರ್ಜಿಗೆ ನಿಮ್ಮ ವಿವರಗಳು. ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ಹೇಳಿ.',
    hi: 'अब आवेदन के लिए आपका विवरण। अपना पूरा नाम बताइए।',
  },
  askAddress: {
    en: 'Now your postal address, where the reply should come.',
    kn: 'ಈಗ ಉತ್ತರ ಬರಬೇಕಾದ ನಿಮ್ಮ ಅಂಚೆ ವಿಳಾಸ ಹೇಳಿ.',
    hi: 'अब अपना डाक पता बताइए, जहाँ जवाब आना चाहिए।',
  },
  askBpl: {
    en: 'Do you have a BPL card? Say yes or no.',
    kn: 'ನಿಮ್ಮ ಬಳಿ ಬಿಪಿಎಲ್ ಕಾರ್ಡ್ ಇದೆಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.',
    hi: 'क्या आपके पास बीपीएल कार्ड है? हाँ या नहीं बोलिए।',
  },
  yesOrNo: {
    en: 'Please say yes or no.',
    kn: 'ದಯವಿಟ್ಟು ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.',
    hi: 'कृपया हाँ या नहीं बोलिए।',
  },
  firstOrSecond: {
    en: 'Please say first or second.',
    kn: 'ದಯವಿಟ್ಟು ಮೊದಲನೆಯದು ಅಥವಾ ಎರಡನೆಯದು ಎಂದು ಹೇಳಿ.',
    hi: 'कृपया पहला या दूसरा बोलिए।',
  },
  draftReady: {
    en: 'Your application is ready. I will read each point; after each one, say OK, change, or remove.',
    kn: 'ನಿಮ್ಮ ಅರ್ಜಿ ಸಿದ್ಧವಾಗಿದೆ. ಪ್ರತಿ ಅಂಶ ಓದಿದ ನಂತರ ಸರಿ, ಬದಲಿಸಿ, ಅಥವಾ ತೆಗೆದುಹಾಕಿ ಎಂದು ಹೇಳಿ.',
    hi: 'आपका आवेदन तैयार है। हर बिंदु के बाद ठीक, बदलो, या हटाओ बोलिए।',
  },
  readHeader: {
    en: 'To: {office}. Subject: {subject}.',
    kn: 'ಇವರಿಗೆ: {office}. ವಿಷಯ: {subject}.',
    hi: 'सेवा में: {office}। विषय: {subject}।',
  },
  readPoint: {
    en: 'Point {n}. {text}',
    kn: 'ಅಂಶ {n}. {text}',
    hi: 'बिंदु {n}। {text}',
  },
  askChange: {
    en: 'Say the new wording for point {n}.',
    kn: 'ಅಂಶ {n}: ಹೊಸದಾಗಿ ಏನು ಬರೆಯಬೇಕು ಎಂದು ಹೇಳಿ.',
    hi: 'बिंदु {n} के लिए नए शब्द बोलिए।',
  },
  askAdd: {
    en: 'Say the new point you want to add.',
    kn: 'ಸೇರಿಸಬೇಕಾದ ಹೊಸ ಅಂಶವನ್ನು ಹೇಳಿ.',
    hi: 'जो नया बिंदु जोड़ना है, वह बोलिए।',
  },
  changed: { en: 'Changed.', kn: 'ಬದಲಿಸಲಾಗಿದೆ.', hi: 'बदल दिया।' },
  removed: { en: 'Removed.', kn: 'ತೆಗೆದುಹಾಕಲಾಗಿದೆ.', hi: 'हटा दिया।' },
  added: { en: 'Added.', kn: 'ಸೇರಿಸಲಾಗಿದೆ.', hi: 'जोड़ दिया।' },
  keepOne: {
    en: 'An application needs at least one point, so I kept this one.',
    kn: 'ಅರ್ಜಿಯಲ್ಲಿ ಕನಿಷ್ಠ ಒಂದು ಅಂಶ ಇರಬೇಕು, ಆದ್ದರಿಂದ ಇದನ್ನು ಉಳಿಸಿದ್ದೇನೆ.',
    hi: 'आवेदन में कम से कम एक बिंदु होना चाहिए, इसलिए इसे रखा है।',
  },
  reviewHelp: {
    en: 'Say OK, change, or remove. Say done when you are finished.',
    kn: 'ಸರಿ, ಬದಲಿಸಿ, ಅಥವಾ ತೆಗೆದುಹಾಕಿ ಎಂದು ಹೇಳಿ. ಮುಗಿದಾಗ ಮುಗಿಯಿತು ಎಂದು ಹೇಳಿ.',
    hi: 'ठीक, बदलो, या हटाओ बोलिए। पूरा होने पर हो गया बोलिए।',
  },
  allRead: {
    en: 'That was the last point. Say done to make the PDF, or say add for one more point.',
    kn: 'ಇದು ಕೊನೆಯ ಅಂಶ. ಪಿಡಿಎಫ್ ಮಾಡಲು ಮುಗಿಯಿತು ಎಂದು ಹೇಳಿ; ಇನ್ನೊಂದು ಅಂಶ ಬೇಕಿದ್ದರೆ ಸೇರಿಸಿ ಎಂದು ಹೇಳಿ.',
    hi: 'यह आख़िरी बिंदु था। पीडीएफ़ के लिए हो गया बोलिए, एक और बिंदु के लिए जोड़ो बोलिए।',
  },
  final: {
    en: 'Done. Your application is ready to file. The office must reply within {days} days of receiving it; if you file today, that is by {date}.',
    kn: 'ಆಯ್ತು, ನಿಮ್ಮ ಅರ್ಜಿ ಸಲ್ಲಿಸಲು ಸಿದ್ಧವಾಗಿದೆ. ಕಚೇರಿ ಅರ್ಜಿ ಪಡೆದ {days} ದಿನಗಳ ಒಳಗೆ ಉತ್ತರಿಸಬೇಕು; ಇಂದು ಸಲ್ಲಿಸಿದರೆ {date} ರೊಳಗೆ.',
    hi: 'हो गया, आपका आवेदन जमा करने के लिए तैयार है। दफ़्तर को आवेदन मिलने के {days} दिन में जवाब देना होगा; आज जमा करें तो {date} तक।',
  },
  notHeard: {
    en: 'I could not hear that clearly. Please hold the phone closer and say it again.',
    kn: 'ನನಗೆ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಫೋನ್ ಹತ್ತಿರ ಹಿಡಿದು ಮತ್ತೆ ಹೇಳಿ.',
    hi: 'मुझे साफ़ सुनाई नहीं दिया। फ़ोन पास रखकर फिर से बोलिए।',
  },
  didYouMean: {
    en: 'I heard: {t}. Is this what you meant? Say yes or no.',
    kn: 'ನಾನು ಕೇಳಿದ್ದು: {t}. ನೀವು ಹೇಳಿದ್ದು ಇದೇನಾ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.',
    hi: 'मैंने सुना: {t}। क्या आपका यही मतलब था? हाँ या नहीं बोलिए।',
  },
  sayAgain: {
    en: 'All right, please say it again.',
    kn: 'ಸರಿ, ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.',
    hi: 'ठीक है, फिर से बोलिए।',
  },
  offerText: {
    en: 'You can also type it in the box below.',
    kn: 'ಕೆಳಗಿನ ಪೆಟ್ಟಿಗೆಯಲ್ಲಿ ಟೈಪ್ ಕೂಡ ಮಾಡಬಹುದು.',
    hi: 'आप नीचे वाले बॉक्स में टाइप भी कर सकते हैं।',
  },
  restart: {
    en: 'Starting again.',
    kn: 'ಮತ್ತೆ ಮೊದಲಿನಿಂದ ಶುರು ಮಾಡೋಣ.',
    hi: 'फिर से शुरू करते हैं।',
  },
  wentBack: { en: 'Going back.', kn: 'ಹಿಂದಿನ ಪ್ರಶ್ನೆಗೆ ಹೋಗೋಣ.', hi: 'पिछले सवाल पर चलते हैं।' },
  langSwitched: { en: 'Switched to English.', kn: 'ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗಿದೆ.', hi: 'हिन्दी में बदल दिया।' },
  warnIntro: {
    en: 'Before the PDF, please check this.',
    kn: 'ಪಿಡಿಎಫ್ ಮಾಡುವ ಮೊದಲು ಇದನ್ನು ಪರಿಶೀಲಿಸಿ.',
    hi: 'पीडीएफ़ से पहले यह जाँच लें।',
  },
  warn_tooLong: {
    en: 'Rule 14: an RTI should stay under {max} words. This one has {n}. Remove a point, or say done to keep it.',
    kn: 'ನಿಯಮ 14: ಅರ್ಜಿ {max} ಪದಗಳ ಒಳಗಿರಬೇಕು. ಇದರಲ್ಲಿ {n} ಪದಗಳಿವೆ. ಒಂದು ಅಂಶ ತೆಗೆಯಿರಿ, ಅಥವಾ ಹಾಗೇ ಇರಲಿ ಎಂದರೆ ಮುಗಿಯಿತು ಎನ್ನಿ.',
    hi: 'नियम 14: आरटीआई {max} शब्दों के अंदर होनी चाहिए। इसमें {n} शब्द हैं। कोई बिंदु हटाइए, या ऐसे ही रखने के लिए हो गया बोलिए।',
  },
  warn_twoSubjects: {
    en: 'Rule 14: one RTI should have one subject. A point you added is about something else; file it as a separate RTI.',
    kn: 'ನಿಯಮ 14: ಒಂದು ಅರ್ಜಿಗೆ ಒಂದೇ ವಿಷಯ. ನೀವು ಸೇರಿಸಿದ ಅಂಶ ಬೇರೆ ವಿಷಯದ್ದು; ಅದನ್ನು ಬೇರೆ ಅರ್ಜಿಯಾಗಿ ಹಾಕಿ.',
    hi: 'नियम 14: एक आरटीआई में एक ही विषय हो। आपका जोड़ा बिंदु दूसरे विषय का है; उसे अलग आरटीआई में डालें।',
  },
  warn_whyQuestion: {
    en: 'A "why" question is not information under section 2(f). Ask for the records, like the file notings or the order.',
    kn: '"ಯಾಕೆ" ಎಂಬ ಪ್ರಶ್ನೆ ಪ್ರಕರಣ 2(ಎಫ್) ಪ್ರಕಾರ ಮಾಹಿತಿ ಅಲ್ಲ. ಕಡತ ಟಿಪ್ಪಣಿ ಅಥವಾ ಆದೇಶದಂತಹ ದಾಖಲೆಗಳನ್ನು ಕೇಳಿ.',
    hi: '"क्यों" वाला सवाल धारा 2(एफ़) में सूचना नहीं है। फ़ाइल नोटिंग या आदेश जैसे रिकॉर्ड माँगिए।',
  },
  warn_centralBody: {
    en: 'This looks like a central government office. The Karnataka portal returns those without refunding the fee; use rtionline.gov.in instead.',
    kn: 'ಇದು ಕೇಂದ್ರ ಸರ್ಕಾರದ ಕಚೇರಿಯಂತೆ ಕಾಣುತ್ತದೆ. ಕರ್ನಾಟಕ ಪೋರ್ಟಲ್ ಅಂತಹ ಅರ್ಜಿಗಳನ್ನು ಶುಲ್ಕ ಮರುಪಾವತಿ ಇಲ್ಲದೆ ಹಿಂದಿರುಗಿಸುತ್ತದೆ; rtionline.gov.in ಬಳಸಿ.',
    hi: 'यह केंद्र सरकार का दफ़्तर लगता है। कर्नाटक पोर्टल ऐसे आवेदन बिना शुल्क लौटाए वापस कर देता है; rtionline.gov.in इस्तेमाल करें।',
  },
  warnDoneAgain: {
    en: 'Say done again to make the PDF anyway.',
    kn: 'ಹಾಗೇ ಪಿಡಿಎಫ್ ಬೇಕಿದ್ದರೆ ಮತ್ತೆ ಮುಗಿಯಿತು ಎನ್ನಿ.',
    hi: 'फिर भी पीडीएफ़ चाहिए तो दोबारा हो गया बोलिए।',
  },
  wardChanged: { en: 'OK, made it ward {n}.', kn: 'ಸರಿ, ವಾರ್ಡ್ {n} ಮಾಡಿದೆ.', hi: 'ठीक है, वार्ड {n} कर दिया।' },
  wardSame: { en: 'It is already ward {n}.', kn: 'ಈಗಾಗಲೇ ವಾರ್ಡ್ {n} ಇದೆ.', hi: 'पहले से वार्ड {n} है।' },
  fieldChanged: { en: 'OK, changed the {field}. {v}', kn: 'ಸರಿ, {field} ಬದಲಿಸಿದೆ. {v}', hi: 'ठीक है, {field} बदल दिया। {v}' },
  fieldSame: { en: 'That is already what it says.', kn: 'ಈಗಾಗಲೇ ಹಾಗೇ ಇದೆ.', hi: 'पहले से यही लिखा है।' },
  fieldUnchanged: { en: 'I did not change anything.', kn: 'ಏನನ್ನೂ ಬದಲಿಸಿಲ್ಲ.', hi: 'कुछ नहीं बदला।' },
  askField: { en: 'Say the new {field}.', kn: 'ಹೊಸ {field} ಹೇಳಿ.', hi: 'नया {field} बताइए।' },
  field_name: { en: 'name', kn: 'ಹೆಸರು', hi: 'नाम' },
  field_address: { en: 'address', kn: 'ವಿಳಾಸ', hi: 'पता' },
  field_period: { en: 'period', kn: 'ಅವಧಿ', hi: 'अवधि' },
  field_place: { en: 'place', kn: 'ಸ್ಥಳ', hi: 'स्थान' },
  field_bpl: { en: 'BPL status', kn: 'ಬಿಪಿಎಲ್ ವಿವರ', hi: 'बीपीएल स्थिति' },
  field_ward: { en: 'ward', kn: 'ವಾರ್ಡ್', hi: 'वार्ड' },
  appealIntro: {
    en: 'Here is your First Appeal. It goes to the First Appellate Authority. You can file it until {date}.',
    kn: 'ಇದು ನಿಮ್ಮ ಪ್ರಥಮ ಮೇಲ್ಮನವಿ. ಇದು ಪ್ರಥಮ ಮೇಲ್ಮನವಿ ಪ್ರಾಧಿಕಾರಿಗೆ ಹೋಗುತ್ತದೆ; {date} ರವರೆಗೆ ಸಲ್ಲಿಸಬಹುದು.',
    hi: 'यह आपकी प्रथम अपील है। यह प्रथम अपील अधिकारी के पास जाती है; {date} तक जमा कर सकते हैं।',
  },
};

export const UI = {
  tagline: {
    en: 'File a Right to Information request by speaking.',
    kn: 'ಮಾತನಾಡಿ ಮಾಹಿತಿ ಹಕ್ಕು ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.',
    hi: 'बोलकर सूचना का अधिकार आवेदन दाखिल करें।',
  },
  how1: { en: 'Say your question in your own words.', kn: 'ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ನಿಮ್ಮದೇ ಮಾತಿನಲ್ಲಿ ಹೇಳಿ.', hi: 'अपना सवाल अपने शब्दों में बोलिए।' },
  how2: { en: 'Answer a few short questions: place, since when, your name.', kn: 'ಕೆಲವು ಸಣ್ಣ ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸಿ: ಸ್ಥಳ, ಯಾವಾಗಿನಿಂದ, ನಿಮ್ಮ ಹೆಸರು.', hi: 'कुछ छोटे सवालों के जवाब दीजिए: जगह, कब से, आपका नाम।' },
  how3: { en: 'Hear the draft, fix it by voice, download the PDF.', kn: 'ಕರಡು ಕೇಳಿ, ಧ್ವನಿಯಲ್ಲೇ ತಿದ್ದಿ, ಪಿಡಿಎಫ್ ಪಡೆಯಿರಿ.', hi: 'ड्राफ़्ट सुनिए, आवाज़ से सुधारिए, पीडीएफ़ लीजिए।' },
  officeCheck: {
    en: 'Confirm this office and the PIO\'s address before filing. Mahiti\'s office table is not yet checked against an official list.',
    kn: 'ಸಲ್ಲಿಸುವ ಮೊದಲು ಈ ಕಚೇರಿ ಮತ್ತು ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿಯ ವಿಳಾಸವನ್ನು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ. ಕಚೇರಿಗಳ ಪಟ್ಟಿಯನ್ನು ಇನ್ನೂ ಅಧಿಕೃತ ಮೂಲದೊಂದಿಗೆ ಪರಿಶೀಲಿಸಿಲ್ಲ.',
    hi: 'जमा करने से पहले यह दफ़्तर और लोक सूचना अधिकारी का पता पक्का कर लें। दफ़्तरों की सूची अभी आधिकारिक स्रोत से जाँची नहीं गई है।',
  },
  edited: { en: 'your words', kn: 'ನಿಮ್ಮ ಮಾತು', hi: 'आपके शब्द' },
  appealTitle: { en: 'First Appeal', kn: 'ಪ್ರಥಮ ಮೇಲ್ಮನವಿ', hi: 'प्रथम अपील' },
  appealBy: { en: 'File the First Appeal by', kn: 'ಪ್ರಥಮ ಮೇಲ್ಮನವಿ ಸಲ್ಲಿಸಲು ಕೊನೆಯ ದಿನ', hi: 'प्रथम अपील की आख़िरी तारीख' },
  readAloud: { en: 'Read aloud', kn: 'ಓದಿ ಹೇಳಿ', hi: 'पढ़कर सुनाएँ' },
  pdfFailed: { en: 'Could not make the PDF. Please try again.', kn: 'ಪಿಡಿಎಫ್ ಮಾಡಲು ಆಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', hi: 'पीडीएफ़ नहीं बन सका। फिर से कोशिश करें।' },
  chooseLang: { en: 'Choose your language', kn: 'ನಿಮ್ಮ ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ', hi: 'अपनी भाषा चुनें' },
  tapToSpeak: { en: 'Tap to speak', kn: 'ಮಾತನಾಡಲು ಒತ್ತಿ', hi: 'बोलने के लिए दबाएँ' },
  listening: { en: 'Listening… tap to stop', kn: 'ಕೇಳುತ್ತಿದೆ… ನಿಲ್ಲಿಸಲು ಒತ್ತಿ', hi: 'सुन रहा है… रोकने के लिए दबाएँ' },
  speaking: { en: 'Speaking…', kn: 'ಮಾತನಾಡುತ್ತಿದೆ…', hi: 'बोल रहा है…' },
  typeInstead: { en: 'Type instead', kn: 'ಟೈಪ್ ಮಾಡಿ', hi: 'टाइप करें' },
  send: { en: 'Send', kn: 'ಕಳುಹಿಸಿ', hi: 'भेजें' },
  typeHere: { en: 'Type your answer', kn: 'ನಿಮ್ಮ ಉತ್ತರ ಟೈಪ್ ಮಾಡಿ', hi: 'अपना जवाब टाइप करें' },
  noMic: {
    en: 'Voice input is not available in this browser. Use Chrome or Edge, or type below.',
    kn: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಲಭ್ಯವಿಲ್ಲ. ಕ್ರೋಮ್ ಅಥವಾ ಎಡ್ಜ್ ಬಳಸಿ, ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
    hi: 'इस ब्राउज़र में आवाज़ इनपुट उपलब्ध नहीं है। क्रोम या एज इस्तेमाल करें, या नीचे टाइप करें।',
  },
  noVoice: {
    en: 'This device has no voice for this language, so replies are shown as text.',
    kn: 'ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇಲ್ಲ, ಆದ್ದರಿಂದ ಉತ್ತರಗಳನ್ನು ಪಠ್ಯವಾಗಿ ತೋರಿಸಲಾಗುತ್ತದೆ.',
    hi: 'इस डिवाइस में हिन्दी आवाज़ नहीं है, इसलिए जवाब लिखकर दिखाए जाते हैं।',
  },
  draftTitle: { en: 'Your RTI application', kn: 'ನಿಮ್ಮ ಮಾಹಿತಿ ಹಕ್ಕು ಅರ್ಜಿ', hi: 'आपका आरटीआई आवेदन' },
  to: { en: 'To', kn: 'ಇವರಿಗೆ', hi: 'सेवा में' },
  subject: { en: 'Subject', kn: 'ವಿಷಯ', hi: 'विषय' },
  place: { en: 'Place', kn: 'ಸ್ಥಳ', hi: 'स्थान' },
  period: { en: 'Period', kn: 'ಅವಧಿ', hi: 'अवधि' },
  infoSought: { en: 'Information sought', kn: 'ಕೋರಿರುವ ಮಾಹಿತಿ', hi: 'माँगी गई जानकारी' },
  fee: { en: 'Fee', kn: 'ಶುಲ್ಕ', hi: 'शुल्क' },
  applicant: { en: 'Applicant', kn: 'ಅರ್ಜಿದಾರರು', hi: 'आवेदक' },
  ok: { en: 'OK', kn: 'ಸರಿ', hi: 'ठीक' },
  change: { en: 'Change', kn: 'ಬದಲಿಸಿ', hi: 'बदलो' },
  remove: { en: 'Remove', kn: 'ತೆಗೆದುಹಾಕಿ', hi: 'हटाओ' },
  done: { en: 'Done', kn: 'ಮುಗಿಯಿತು', hi: 'हो गया' },
  add: { en: 'Add a point', kn: 'ಅಂಶ ಸೇರಿಸಿ', hi: 'बिंदु जोड़ें' },
  readAgain: { en: 'Read again', kn: 'ಮತ್ತೆ ಓದಿ', hi: 'फिर से पढ़ें' },
  downloadPdf: { en: 'Download PDF', kn: 'ಪಿಡಿಎಫ್ ಡೌನ್‌ಲೋಡ್', hi: 'पीडीएफ़ डाउनलोड' },
  copyText: { en: 'Copy text for RTI Online', kn: 'RTI ಆನ್‌ಲೈನ್‌ಗೆ ಪಠ್ಯ ನಕಲಿಸಿ', hi: 'आरटीआई ऑनलाइन के लिए टेक्स्ट कॉपी करें' },
  copied: { en: 'Copied', kn: 'ನಕಲಿಸಲಾಗಿದೆ', hi: 'कॉपी हो गया' },
  shareWhatsApp: { en: 'Share on WhatsApp', kn: 'ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಹಂಚಿ', hi: 'व्हाट्सऐप पर भेजें' },
  replyDue: { en: 'Reply due by', kn: 'ಉತ್ತರಿಸಬೇಕಾದ ಕೊನೆಯ ದಿನ', hi: 'जवाब की आख़िरी तारीख' },
  ifFiledToday: { en: 'if you file today', kn: 'ಇಂದು ಸಲ್ಲಿಸಿದರೆ', hi: 'अगर आज जमा करें' },
  myRequests: { en: 'My requests', kn: 'ನನ್ನ ಅರ್ಜಿಗಳು', hi: 'मेरे आवेदन' },
  newRequest: { en: 'New request', kn: 'ಹೊಸ ಅರ್ಜಿ', hi: 'नया आवेदन' },
  noRequests: { en: 'No saved requests yet.', kn: 'ಇನ್ನೂ ಯಾವುದೇ ಅರ್ಜಿ ಉಳಿಸಿಲ್ಲ.', hi: 'अभी कोई आवेदन सहेजा नहीं गया।' },
  daysLeft: { en: '{n} days left', kn: '{n} ದಿನ ಬಾಕಿ', hi: '{n} दिन बाकी' },
  overdue: { en: 'Reply overdue', kn: 'ಉತ್ತರದ ಅವಧಿ ಮೀರಿದೆ', hi: 'जवाब की तारीख निकल गई' },
  noReply: { en: 'No reply? Draft First Appeal', kn: 'ಉತ್ತರ ಬಂದಿಲ್ಲವೇ? ಪ್ರಥಮ ಮೇಲ್ಮನವಿ ತಯಾರಿಸಿ', hi: 'जवाब नहीं आया? प्रथम अपील बनाएँ' },
  appealPdf: { en: 'Download First Appeal PDF', kn: 'ಪ್ರಥಮ ಮೇಲ್ಮನವಿ ಪಿಡಿಎಫ್', hi: 'प्रथम अपील पीडीएफ़' },
  filedOn: { en: 'Saved on', kn: 'ಉಳಿಸಿದ ದಿನ', hi: 'सहेजने की तारीख' },
  deleteReq: { en: 'Delete', kn: 'ಅಳಿಸಿ', hi: 'हटाएँ' },
  checkNote: {
    en: 'Check every line before you sign and file. Mahiti never files for you.',
    kn: 'ಸಹಿ ಮಾಡಿ ಸಲ್ಲಿಸುವ ಮೊದಲು ಪ್ರತಿ ಸಾಲನ್ನು ಪರಿಶೀಲಿಸಿ. ಮಾಹಿತಿ ನಿಮ್ಮ ಪರವಾಗಿ ಏನನ್ನೂ ಸಲ್ಲಿಸುವುದಿಲ್ಲ.',
    hi: 'हस्ताक्षर करके जमा करने से पहले हर पंक्ति जाँच लें। माहिती आपकी ओर से कुछ भी जमा नहीं करता।',
  },
  howToFile: { en: 'How to file', kn: 'ಹೇಗೆ ಸಲ್ಲಿಸುವುದು', hi: 'कैसे जमा करें' },
  sources: { en: 'Legal sources', kn: 'ಕಾನೂನು ಆಧಾರಗಳು', hi: 'क़ानूनी स्रोत' },
  aiOn: { en: 'Smart drafting on', kn: 'ಸ್ಮಾರ್ಟ್ ಕರಡು ಚಾಲೂ', hi: 'स्मार्ट ड्राफ़्ट चालू' },
  aiOff: { en: 'Offline drafting (no key needed)', kn: 'ಕೀ ಇಲ್ಲದ ಕರಡು', hi: 'बिना की के ड्राफ़्ट' },
  modeNote: {
    en: 'Speak in Kannada, Hindi or English. Mahiti never files for you.',
    kn: 'ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತನಾಡಿ. ಮಾಹಿತಿ ನಿಮ್ಮ ಪರವಾಗಿ ಏನನ್ನೂ ಸಲ್ಲಿಸುವುದಿಲ್ಲ.',
    hi: 'कन्नड़, हिन्दी या अंग्रेज़ी में बोलिए। माहिती आपकी ओर से कुछ भी जमा नहीं करता।',
  },
  notVerified: { en: 'not yet verified', kn: 'ಇನ್ನೂ ಪರಿಶೀಲಿಸಿಲ್ಲ', hi: 'अभी जाँचा नहीं गया' },
  bplYes: { en: 'BPL card holder: fee exemption requested', kn: 'ಬಿಪಿಎಲ್ ಕಾರ್ಡ್‌ದಾರರು: ಶುಲ್ಕ ವಿನಾಯಿತಿ ಕೋರಲಾಗಿದೆ', hi: 'बीपीएल कार्ड धारक: शुल्क छूट माँगी गई' },
};

export function t(table, key, lang, vars = {}) {
  const entry = table[key];
  if (!entry) return key;
  let s = entry[lang] ?? entry.en;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
