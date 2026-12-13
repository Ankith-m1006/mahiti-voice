// The five scripted request types, plus a generic one.
// Each case has: words that trigger it, the follow-up question for place,
// one or more possible offices (with the id of the fact in
// rules/authorities-karnataka.json that backs it), and the numbered points
// of information, in Kannada, Hindi and English.
//
// Points never quote the place or period inline; they say "the place
// mentioned above" / "the period mentioned above" and the form carries the
// place and period as separate fields. That keeps the grammar correct in
// all three languages whatever the user says.

export const CASES = {
  road_repair: {
    keywords: ['road', 'street', 'pothole', 'potholes', 'rasthe', 'raste', 'rasta', 'ರಸ್ತೆ', 'ರೋಡ್', 'ರೋಡು', 'ಗುಂಡಿ', 'ಡಾಂಬರ್', 'सड़क', 'रोड', 'गड्ढ'],
    topic: { en: 'road repair', kn: 'ರಸ್ತೆ ದುರಸ್ತಿಯ', hi: 'सड़क की मरम्मत' },
    subject: {
      en: 'Records of the road repair work at the place mentioned below',
      kn: 'ಕೆಳಗೆ ತಿಳಿಸಿದ ಸ್ಥಳದ ರಸ್ತೆ ದುರಸ್ತಿ ಕಾಮಗಾರಿಯ ದಾಖಲೆಗಳು',
      hi: 'नीचे बताई गई जगह पर सड़क मरम्मत के काम के रिकॉर्ड',
    },
    askPlace: 'askPlaceRoad',
    offices: { urban: ['city_corporation'], rural: ['gram_panchayat'], unknown: ['city_corporation', 'gram_panchayat'] },
    points: {
      en: [
        'A certified copy of the sanctioned estimate for the repair of the road at the place mentioned above, for the period mentioned above.',
        'Copies of the work order(s) issued for this work, with the name of the contractor and the amount of each work order.',
        'A copy of the completion certificate for this work and the measurement book entries recorded for it.',
        'Copies of the complaints received about this road and the action taken report on each.',
      ],
      kn: [
        'ಮೇಲೆ ತಿಳಿಸಿದ ಸ್ಥಳದ ರಸ್ತೆ ದುರಸ್ತಿಗೆ ಮೇಲೆ ತಿಳಿಸಿದ ಅವಧಿಯಲ್ಲಿ ಮಂಜೂರಾದ ಅಂದಾಜು ಪಟ್ಟಿಯ ದೃಢೀಕೃತ ಪ್ರತಿ.',
        'ಈ ಕಾಮಗಾರಿಗೆ ಹೊರಡಿಸಿದ ಕಾರ್ಯಾದೇಶಗಳ ಪ್ರತಿಗಳು, ಗುತ್ತಿಗೆದಾರರ ಹೆಸರು ಮತ್ತು ಪ್ರತಿ ಕಾರ್ಯಾದೇಶದ ಮೊತ್ತದೊಂದಿಗೆ.',
        'ಈ ಕಾಮಗಾರಿ ಪೂರ್ಣಗೊಂಡ ಪ್ರಮಾಣಪತ್ರದ ಪ್ರತಿ ಮತ್ತು ಅದಕ್ಕೆ ಅಳತೆ ಪುಸ್ತಕದಲ್ಲಿ (ಎಂ.ಬಿ.) ದಾಖಲಿಸಿದ ನಮೂದುಗಳು.',
        'ಈ ರಸ್ತೆಯ ಬಗ್ಗೆ ಬಂದಿರುವ ದೂರುಗಳ ಪ್ರತಿಗಳು ಮತ್ತು ಪ್ರತಿಯೊಂದರ ಮೇಲೆ ಕೈಗೊಂಡ ಕ್ರಮದ ವರದಿ.',
      ],
      hi: [
        'ऊपर बताई गई जगह की सड़क की मरम्मत के लिए ऊपर बताई गई अवधि में स्वीकृत अनुमान (एस्टिमेट) की प्रमाणित प्रति।',
        'इस काम के लिए जारी कार्यादेशों की प्रतियाँ, ठेकेदार के नाम और हर कार्यादेश की राशि के साथ।',
        'इस काम के पूरा होने के प्रमाणपत्र की प्रति और इसके लिए माप पुस्तिका (एमबी) में दर्ज प्रविष्टियाँ।',
        'इस सड़क के बारे में मिली शिकायतों की प्रतियाँ और हर शिकायत पर की गई कार्रवाई की रिपोर्ट।',
      ],
    },
  },

  ration_card: {
    keywords: ['ration', 'ration card', 'ಪಡಿತರ', 'ರೇಷನ್', 'ರೇಶನ್', 'राशन'],
    topic: { en: 'the delay in your ration card', kn: 'ಪಡಿತರ ಚೀಟಿ ವಿಳಂಬದ', hi: 'राशन कार्ड में देरी' },
    subject: {
      en: 'Delay in deciding my ration card application',
      kn: 'ನನ್ನ ಪಡಿತರ ಚೀಟಿ ಅರ್ಜಿಯ ವಿಲೇವಾರಿಯಲ್ಲಿ ವಿಳಂಬ',
      hi: 'मेरे राशन कार्ड आवेदन पर निर्णय में देरी',
    },
    askPlace: 'askPlaceHome',
    offices: { urban: ['food_office'], rural: ['food_office'], unknown: ['food_office'] },
    points: {
      en: [
        'The current status of the ration card application submitted by me, and the name and designation of the officer with whom it is now pending.',
        'Copies of the file notings and of the verification or inspection reports recorded on my application.',
        'The time limit fixed for deciding a ration card application, with a copy of the order or circular that fixes it.',
        'The reasons recorded for the delay in deciding my application.',
        'The number of ration card applications received by this office during the period mentioned above, and how many of them are still pending.',
      ],
      kn: [
        'ನಾನು ಸಲ್ಲಿಸಿದ ಪಡಿತರ ಚೀಟಿ ಅರ್ಜಿಯ ಈಗಿನ ಸ್ಥಿತಿ, ಮತ್ತು ಅದು ಈಗ ಬಾಕಿ ಇರುವ ಅಧಿಕಾರಿಯ ಹೆಸರು ಮತ್ತು ಹುದ್ದೆ.',
        'ನನ್ನ ಅರ್ಜಿಯ ಮೇಲೆ ದಾಖಲಿಸಿರುವ ಕಡತ ಟಿಪ್ಪಣಿಗಳು ಮತ್ತು ಪರಿಶೀಲನಾ ಅಥವಾ ತಪಾಸಣಾ ವರದಿಗಳ ಪ್ರತಿಗಳು.',
        'ಪಡಿತರ ಚೀಟಿ ಅರ್ಜಿಯನ್ನು ವಿಲೇವಾರಿ ಮಾಡಲು ನಿಗದಿಪಡಿಸಿರುವ ಕಾಲಮಿತಿ, ಮತ್ತು ಅದನ್ನು ನಿಗದಿಪಡಿಸಿದ ಆದೇಶ ಅಥವಾ ಸುತ್ತೋಲೆಯ ಪ್ರತಿ.',
        'ನನ್ನ ಅರ್ಜಿಯ ವಿಲೇವಾರಿಯಲ್ಲಿ ಆಗಿರುವ ವಿಳಂಬಕ್ಕೆ ದಾಖಲಿಸಿರುವ ಕಾರಣಗಳು.',
        'ಮೇಲೆ ತಿಳಿಸಿದ ಅವಧಿಯಲ್ಲಿ ಈ ಕಚೇರಿಗೆ ಬಂದ ಪಡಿತರ ಚೀಟಿ ಅರ್ಜಿಗಳ ಸಂಖ್ಯೆ, ಮತ್ತು ಅವುಗಳಲ್ಲಿ ಇನ್ನೂ ಬಾಕಿ ಇರುವ ಅರ್ಜಿಗಳ ಸಂಖ್ಯೆ.',
      ],
      hi: [
        'मेरे द्वारा जमा किए गए राशन कार्ड आवेदन की वर्तमान स्थिति, और जिस अधिकारी के पास यह अभी लंबित है उनका नाम और पद।',
        'मेरे आवेदन पर दर्ज फ़ाइल नोटिंग और सत्यापन या जाँच रिपोर्टों की प्रतियाँ।',
        'राशन कार्ड आवेदन पर निर्णय के लिए तय समय-सीमा, और उसे तय करने वाले आदेश या परिपत्र की प्रति।',
        'मेरे आवेदन पर निर्णय में हुई देरी के दर्ज कारण।',
        'ऊपर बताई गई अवधि में इस कार्यालय को मिले राशन कार्ड आवेदनों की संख्या, और उनमें से कितने अभी लंबित हैं।',
      ],
    },
  },

  pension: {
    keywords: ['pension', 'old age', 'widow', 'ಪಿಂಚಣಿ', 'ಪೆನ್ಷನ್', 'ಪೆನ್ಶನ್', 'ಮಾಸಾಶನ', 'ವೃದ್ಧಾಪ್ಯ', 'ವಿಧವಾ', 'पेंशन', 'पेन्शन', 'वृद्धावस्था'],
    topic: { en: 'your pension', kn: 'ನಿಮ್ಮ ಪಿಂಚಣಿಯ', hi: 'आपकी पेंशन' },
    subject: {
      en: 'Stoppage or non-payment of my social security pension',
      kn: 'ನನ್ನ ಸಾಮಾಜಿಕ ಭದ್ರತಾ ಪಿಂಚಣಿ ನಿಂತಿರುವುದು ಅಥವಾ ಪಾವತಿಯಾಗದಿರುವುದು',
      hi: 'मेरी सामाजिक सुरक्षा पेंशन रुकना या भुगतान न होना',
    },
    askPlace: 'askPlaceHome',
    offices: { urban: ['tahsildar'], rural: ['tahsildar'], unknown: ['tahsildar'] },
    points: {
      en: [
        'The reasons recorded for stopping or not paying my pension, and a copy of any order passed to stop it.',
        'Month-wise details of the pension amounts paid into my account during the period mentioned above, with the dates of payment.',
        'The current status of my pension file, and the name and designation of the officer with whom it is pending.',
        'Copies of any verification or inspection report on my eligibility.',
        'A copy of the order or circular that lists the documents needed to restart a stopped pension.',
      ],
      kn: [
        'ನನ್ನ ಪಿಂಚಣಿಯನ್ನು ನಿಲ್ಲಿಸಲು ಅಥವಾ ಪಾವತಿಸದಿರಲು ದಾಖಲಿಸಿರುವ ಕಾರಣಗಳು, ಮತ್ತು ಅದನ್ನು ನಿಲ್ಲಿಸಲು ಹೊರಡಿಸಿದ ಆದೇಶವಿದ್ದರೆ ಅದರ ಪ್ರತಿ.',
        'ಮೇಲೆ ತಿಳಿಸಿದ ಅವಧಿಯಲ್ಲಿ ನನ್ನ ಖಾತೆಗೆ ಪಾವತಿಸಿದ ಪಿಂಚಣಿ ಮೊತ್ತದ ತಿಂಗಳುವಾರು ವಿವರ ಮತ್ತು ಪಾವತಿಯ ದಿನಾಂಕಗಳು.',
        'ನನ್ನ ಪಿಂಚಣಿ ಕಡತದ ಈಗಿನ ಸ್ಥಿತಿ, ಮತ್ತು ಅದು ಬಾಕಿ ಇರುವ ಅಧಿಕಾರಿಯ ಹೆಸರು ಮತ್ತು ಹುದ್ದೆ.',
        'ನನ್ನ ಅರ್ಹತೆಯ ಬಗ್ಗೆ ನಡೆಸಿದ ಪರಿಶೀಲನಾ ಅಥವಾ ತಪಾಸಣಾ ವರದಿಗಳ ಪ್ರತಿಗಳು.',
        'ನಿಂತುಹೋದ ಪಿಂಚಣಿಯನ್ನು ಮತ್ತೆ ಆರಂಭಿಸಲು ಬೇಕಾದ ದಾಖಲೆಗಳನ್ನು ತಿಳಿಸುವ ಆದೇಶ ಅಥವಾ ಸುತ್ತೋಲೆಯ ಪ್ರತಿ.',
      ],
      hi: [
        'मेरी पेंशन रोकने या भुगतान न करने के दर्ज कारण, और इसे रोकने का कोई आदेश हो तो उसकी प्रति।',
        'ऊपर बताई गई अवधि में मेरे खाते में भेजी गई पेंशन राशि का महीनेवार विवरण और भुगतान की तारीखें।',
        'मेरी पेंशन फ़ाइल की वर्तमान स्थिति, और जिस अधिकारी के पास यह लंबित है उनका नाम और पद।',
        'मेरी पात्रता पर की गई सत्यापन या जाँच रिपोर्टों की प्रतियाँ।',
        'रुकी हुई पेंशन दोबारा शुरू करने के लिए ज़रूरी दस्तावेज़ बताने वाले आदेश या परिपत्र की प्रति।',
      ],
    },
  },

  mid_day_meal: {
    keywords: ['mid day meal', 'mid-day meal', 'midday meal', 'midday', 'school meal', 'poshan', 'bisiyoota', 'bisi oota', 'ಬಿಸಿಯೂಟ', 'ಬಿಸಿ ಊಟ', 'ಮಧ್ಯಾಹ್ನದ ಊಟ', 'ಅಕ್ಷರ ದಾಸೋಹ', 'ಪೋಷಣ್', 'मिड डे', 'मिड-डे', 'मध्याह्न भोजन', 'पोषण', 'स्कूल का खाना'],
    topic: { en: 'the school mid-day meal funds', kn: 'ಶಾಲೆಯ ಬಿಸಿಯೂಟ ಅನುದಾನದ', hi: 'स्कूल के मिड-डे मील के पैसे' },
    subject: {
      en: 'Funds and records of the mid-day meal (PM POSHAN) scheme at the school mentioned below',
      kn: 'ಕೆಳಗೆ ತಿಳಿಸಿದ ಶಾಲೆಯ ಬಿಸಿಯೂಟ (ಪಿಎಂ ಪೋಷಣ್) ಯೋಜನೆಯ ಅನುದಾನ ಮತ್ತು ದಾಖಲೆಗಳು',
      hi: 'नीचे बताए गए स्कूल में मिड-डे मील (पीएम पोषण) योजना के पैसे और रिकॉर्ड',
    },
    askPlace: 'askPlaceSchool',
    offices: { urban: ['beo'], rural: ['beo'], unknown: ['beo'] },
    points: {
      en: [
        'Month-wise details of the funds and food grains sanctioned and released for the mid-day meal scheme to the school mentioned above during the period mentioned above.',
        'Copies of the stock register and the daily meal register (number of children served each day) for this period.',
        'Copies of the bills and vouchers for vegetables, cooking oil, gas and other items bought for this period.',
        'The prescribed menu and quantity per child under the scheme, with a copy of the applicable order.',
        'Copies of inspection reports on the mid-day meal at this school during this period, and the action taken on them.',
      ],
      kn: [
        'ಮೇಲೆ ತಿಳಿಸಿದ ಶಾಲೆಗೆ ಮೇಲೆ ತಿಳಿಸಿದ ಅವಧಿಯಲ್ಲಿ ಬಿಸಿಯೂಟ ಯೋಜನೆಗಾಗಿ ಮಂಜೂರಾದ ಮತ್ತು ಬಿಡುಗಡೆಯಾದ ಅನುದಾನ ಹಾಗೂ ಆಹಾರ ಧಾನ್ಯದ ತಿಂಗಳುವಾರು ವಿವರ.',
        'ಈ ಅವಧಿಯ ದಾಸ್ತಾನು ವಹಿ ಮತ್ತು ದೈನಂದಿನ ಬಿಸಿಯೂಟ ವಹಿಯ (ಪ್ರತಿದಿನ ಊಟ ಪಡೆದ ಮಕ್ಕಳ ಸಂಖ್ಯೆ) ಪ್ರತಿಗಳು.',
        'ಈ ಅವಧಿಗೆ ಖರೀದಿಸಿದ ತರಕಾರಿ, ಅಡುಗೆ ಎಣ್ಣೆ, ಅಡುಗೆ ಅನಿಲ ಮತ್ತು ಇತರ ವಸ್ತುಗಳ ಬಿಲ್ಲುಗಳು ಮತ್ತು ವೋಚರ್‌ಗಳ ಪ್ರತಿಗಳು.',
        'ಯೋಜನೆಯಡಿ ನಿಗದಿಪಡಿಸಿರುವ ಊಟದ ಪಟ್ಟಿ ಮತ್ತು ಪ್ರತಿ ಮಗುವಿಗೆ ನೀಡಬೇಕಾದ ಪ್ರಮಾಣ, ಸಂಬಂಧಿಸಿದ ಆದೇಶದ ಪ್ರತಿಯೊಂದಿಗೆ.',
        'ಈ ಅವಧಿಯಲ್ಲಿ ಈ ಶಾಲೆಯ ಬಿಸಿಯೂಟದ ಬಗ್ಗೆ ನಡೆಸಿದ ತಪಾಸಣಾ ವರದಿಗಳ ಪ್ರತಿಗಳು ಮತ್ತು ಅವುಗಳ ಮೇಲೆ ಕೈಗೊಂಡ ಕ್ರಮ.',
      ],
      hi: [
        'ऊपर बताए गए स्कूल को ऊपर बताई गई अवधि में मिड-डे मील योजना के लिए स्वीकृत और जारी किए गए पैसे और अनाज का महीनेवार विवरण।',
        'इस अवधि के स्टॉक रजिस्टर और रोज़ के भोजन रजिस्टर (हर दिन खाना पाने वाले बच्चों की संख्या) की प्रतियाँ।',
        'इस अवधि के लिए ख़रीदी गई सब्ज़ी, खाने का तेल, गैस और दूसरी चीज़ों के बिलों और वाउचरों की प्रतियाँ।',
        'योजना में तय मेन्यू और हर बच्चे के लिए तय मात्रा, लागू आदेश की प्रति के साथ।',
        'इस अवधि में इस स्कूल के मिड-डे मील की जाँच रिपोर्टों की प्रतियाँ और उन पर की गई कार्रवाई।',
      ],
    },
  },

  crop_insurance: {
    keywords: ['crop insurance', 'crop', 'insurance', 'pmfby', 'fasal bima', 'bele vime', 'ಬೆಳೆ ವಿಮೆ', 'ಬೆಳೆವಿಮೆ', 'ಬೆಳೆ', 'ವಿಮೆ', 'ಫಸಲ್', 'फसल', 'फ़सल', 'बीमा'],
    topic: { en: 'your crop insurance claim', kn: 'ಬೆಳೆ ವಿಮೆ ಪರಿಹಾರದ', hi: 'आपके फ़सल बीमा दावे' },
    subject: {
      en: 'Status of my crop insurance (PMFBY) claim',
      kn: 'ನನ್ನ ಬೆಳೆ ವಿಮೆ (ಪಿಎಂಎಫ್‌ಬಿವೈ) ಪರಿಹಾರದ ಸ್ಥಿತಿ',
      hi: 'मेरे फ़सल बीमा (पीएमएफ़बीवाई) दावे की स्थिति',
    },
    askPlace: 'askPlaceFarm',
    offices: { urban: ['agriculture_office'], rural: ['agriculture_office'], unknown: ['agriculture_office'] },
    points: {
      en: [
        'The status of the crop insurance claim for my land at the place mentioned above, for the season mentioned above, and the reasons if it has not been settled.',
        'Copies of the crop cutting experiment results and yield data used to decide claims for my village or insurance unit for that season.',
        'The total number of farmers insured in my village for that season, and the number whose claims were paid.',
        'Copies of any crop loss survey or report made for my village for that season.',
        'The name of the insurance company assigned to this district for that season, and the date on which claim data for my village was sent to it.',
      ],
      kn: [
        'ಮೇಲೆ ತಿಳಿಸಿದ ಸ್ಥಳದಲ್ಲಿರುವ ನನ್ನ ಜಮೀನಿಗೆ, ಮೇಲೆ ತಿಳಿಸಿದ ಹಂಗಾಮಿನ ಬೆಳೆ ವಿಮೆ ಪರಿಹಾರದ ಸ್ಥಿತಿ, ಮತ್ತು ಅದು ಇತ್ಯರ್ಥವಾಗದಿದ್ದರೆ ಅದಕ್ಕೆ ಕಾರಣಗಳು.',
        'ಆ ಹಂಗಾಮಿಗೆ ನನ್ನ ಗ್ರಾಮ ಅಥವಾ ವಿಮಾ ಘಟಕದ ಪರಿಹಾರ ನಿರ್ಧರಿಸಲು ಬಳಸಿದ ಬೆಳೆ ಕಟಾವು ಪ್ರಯೋಗದ ಫಲಿತಾಂಶ ಮತ್ತು ಇಳುವರಿ ಮಾಹಿತಿಯ ಪ್ರತಿಗಳು.',
        'ಆ ಹಂಗಾಮಿನಲ್ಲಿ ನನ್ನ ಗ್ರಾಮದಲ್ಲಿ ವಿಮೆ ಮಾಡಿಸಿದ ರೈತರ ಒಟ್ಟು ಸಂಖ್ಯೆ, ಮತ್ತು ಪರಿಹಾರ ಪಡೆದ ರೈತರ ಸಂಖ್ಯೆ.',
        'ಆ ಹಂಗಾಮಿನಲ್ಲಿ ನನ್ನ ಗ್ರಾಮಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ ನಡೆಸಿದ ಬೆಳೆ ಹಾನಿ ಸಮೀಕ್ಷೆ ಅಥವಾ ವರದಿಗಳ ಪ್ರತಿಗಳು.',
        'ಆ ಹಂಗಾಮಿಗೆ ಈ ಜಿಲ್ಲೆಗೆ ನಿಯೋಜಿಸಿದ ವಿಮಾ ಕಂಪನಿಯ ಹೆಸರು, ಮತ್ತು ನನ್ನ ಗ್ರಾಮದ ಪರಿಹಾರ ಮಾಹಿತಿಯನ್ನು ಅದಕ್ಕೆ ಕಳುಹಿಸಿದ ದಿನಾಂಕ.',
      ],
      hi: [
        'ऊपर बताई गई जगह पर मेरी ज़मीन के लिए ऊपर बताए गए मौसम के फ़सल बीमा दावे की स्थिति, और निपटारा न हुआ हो तो उसके कारण।',
        'उस मौसम के लिए मेरे गाँव या बीमा इकाई के दावे तय करने में इस्तेमाल किए गए फ़सल कटाई प्रयोग के नतीजों और उपज के आँकड़ों की प्रतियाँ।',
        'उस मौसम में मेरे गाँव में बीमा कराने वाले किसानों की कुल संख्या, और जिन्हें दावे की राशि मिली उनकी संख्या।',
        'उस मौसम में मेरे गाँव के लिए किए गए फ़सल नुकसान सर्वे या रिपोर्टों की प्रतियाँ।',
        'उस मौसम के लिए इस ज़िले को सौंपी गई बीमा कंपनी का नाम, और मेरे गाँव के दावे का डेटा उसे भेजने की तारीख।',
      ],
    },
  },

  generic: {
    keywords: [],
    topic: { en: '', kn: '', hi: '' },
    subject: { en: '{q}', kn: '{q}', hi: '{q}' },
    askPlace: 'askPlaceHome',
    offices: { urban: ['user_named'], rural: ['user_named'], unknown: ['user_named'] },
    points: {
      en: [
        'Information about the following matter, as stated by me: "{q}".',
        'Certified copies of the records, files and orders relating to this matter for the period mentioned above.',
        'The name and designation of the officer responsible for this matter, and the action taken so far, with dates.',
      ],
      kn: [
        'ನಾನು ತಿಳಿಸಿರುವ ಈ ವಿಷಯದ ಬಗ್ಗೆ ಮಾಹಿತಿ: "{q}".',
        'ಮೇಲೆ ತಿಳಿಸಿದ ಅವಧಿಯಲ್ಲಿ ಈ ವಿಷಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ದಾಖಲೆಗಳು, ಕಡತಗಳು ಮತ್ತು ಆದೇಶಗಳ ದೃಢೀಕೃತ ಪ್ರತಿಗಳು.',
        'ಈ ವಿಷಯದ ಹೊಣೆ ಹೊತ್ತ ಅಧಿಕಾರಿಯ ಹೆಸರು ಮತ್ತು ಹುದ್ದೆ, ಮತ್ತು ಇದುವರೆಗೆ ಕೈಗೊಂಡ ಕ್ರಮದ ದಿನಾಂಕವಾರು ವಿವರ.',
      ],
      hi: [
        'मेरे द्वारा बताए गए इस विषय के बारे में जानकारी: "{q}"।',
        'ऊपर बताई गई अवधि में इस विषय से जुड़े रिकॉर्ड, फ़ाइलों और आदेशों की प्रमाणित प्रतियाँ।',
        'इस विषय के ज़िम्मेदार अधिकारी का नाम और पद, और अब तक की गई कार्रवाई का तारीखवार विवरण।',
      ],
    },
  },
};

// Offices. `fact` points at rules/authorities-karnataka.json, where the
// office name is checked against an official source.
// {place} is filled with what the user said.
export const OFFICES = {
  city_corporation: {
    fact: 'auth_bengaluru_civic',
    name: {
      en: 'The Public Information Officer, Office of the Executive Engineer (division), city corporation covering {place}, Greater Bengaluru Authority',
      kn: 'ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ, ಕಾರ್ಯಪಾಲಕ ಎಂಜಿನಿಯರ್ (ವಿಭಾಗ) ಅವರ ಕಚೇರಿ, {place} ವ್ಯಾಪ್ತಿಯ ನಗರ ಪಾಲಿಕೆ, ಬೆಂಗಳೂರು',
      hi: 'लोक सूचना अधिकारी, कार्यपालक अभियंता (डिवीज़न) का कार्यालय, {place} क्षेत्र का नगर निगम, ग्रेटर बेंगलुरु प्राधिकरण',
    },
    short: { en: 'the city corporation ward office', kn: 'ನಗರ ಪಾಲಿಕೆಯ ವಾರ್ಡ್ ಕಚೇರಿ', hi: 'नगर निगम का वार्ड कार्यालय' },
  },
  // Outside Bengaluru: a known city corporation town.
  town_corporation: {
    fact: 'auth_urban_local_body',
    name: {
      en: 'The Public Information Officer, Office of the Executive Engineer, {townEn} City Corporation, {place}',
      kn: 'ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ, ಕಾರ್ಯಪಾಲಕ ಎಂಜಿನಿಯರ್ ಅವರ ಕಚೇರಿ, {townKn} ಮಹಾನಗರ ಪಾಲಿಕೆ, {place}',
      hi: 'लोक सूचना अधिकारी, कार्यपालक अभियंता का कार्यालय, {townHi} नगर निगम, {place}',
    },
    short: { en: 'the {townEn} City Corporation', kn: '{townKn} ಮಹಾನಗರ ಪಾಲಿಕೆ', hi: '{townHi} नगर निगम' },
  },
  // Any other town or an unnamed city: never assume Bengaluru.
  urban_local_body: {
    fact: 'auth_urban_local_body',
    name: {
      en: 'The Public Information Officer, Office of the Executive Engineer, City Corporation / City Municipal Council / Town Municipal Council covering {place}',
      kn: 'ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ, ಕಾರ್ಯಪಾಲಕ ಎಂಜಿನಿಯರ್ ಅವರ ಕಚೇರಿ, {place} ವ್ಯಾಪ್ತಿಯ ಮಹಾನಗರ ಪಾಲಿಕೆ / ನಗರಸಭೆ / ಪುರಸಭೆ',
      hi: 'लोक सूचना अधिकारी, कार्यपालक अभियंता का कार्यालय, {place} क्षेत्र का नगर निगम / नगर परिषद / नगर पंचायत',
    },
    short: { en: 'the city corporation or municipal council', kn: 'ನಗರ ಪಾಲಿಕೆ / ನಗರಸಭೆ / ಪುರಸಭೆ', hi: 'नगर निगम या नगर परिषद' },
  },
  gram_panchayat: {
    fact: 'auth_gram_panchayat_pio',
    name: {
      en: 'The Public Information Officer (Panchayat Development Officer), Grama Panchayat office, {place}',
      kn: 'ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ (ಪಂಚಾಯಿತಿ ಅಭಿವೃದ್ಧಿ ಅಧಿಕಾರಿ), ಗ್ರಾಮ ಪಂಚಾಯಿತಿ ಕಚೇರಿ, {place}',
      hi: 'लोक सूचना अधिकारी (पंचायत विकास अधिकारी), ग्राम पंचायत कार्यालय, {place}',
    },
    short: { en: 'the gram panchayat', kn: 'ಗ್ರಾಮ ಪಂಚಾಯಿತಿ', hi: 'ग्राम पंचायत' },
  },
  food_office: {
    fact: 'auth_ration_card',
    name: {
      en: 'The Public Information Officer, Office of the Tahsildar (Food Section), Food, Civil Supplies and Consumer Affairs Department, {place}',
      kn: 'ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ, ತಹಶೀಲ್ದಾರ್ ಅವರ ಕಚೇರಿ (ಆಹಾರ ಶಾಖೆ), ಆಹಾರ, ನಾಗರಿಕ ಸರಬರಾಜು ಮತ್ತು ಗ್ರಾಹಕರ ವ್ಯವಹಾರಗಳ ಇಲಾಖೆ, {place}',
      hi: 'लोक सूचना अधिकारी, तहसीलदार कार्यालय (खाद्य शाखा), खाद्य, नागरिक आपूर्ति और उपभोक्ता मामले विभाग, {place}',
    },
    short: { en: 'the taluk food office', kn: 'ತಾಲ್ಲೂಕು ಆಹಾರ ಕಚೇರಿ', hi: 'तालुक खाद्य कार्यालय' },
  },
  tahsildar: {
    fact: 'auth_social_security_pension',
    name: {
      en: 'The Public Information Officer, Office of the Tahsildar (social security pensions), {place}',
      kn: 'ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ, ತಹಶೀಲ್ದಾರ್ ಅವರ ಕಚೇರಿ (ಸಾಮಾಜಿಕ ಭದ್ರತಾ ಪಿಂಚಣಿ), {place}',
      hi: 'लोक सूचना अधिकारी, तहसीलदार कार्यालय (सामाजिक सुरक्षा पेंशन), {place}',
    },
    short: { en: 'the Tahsildar office', kn: 'ತಹಶೀಲ್ದಾರ್ ಕಚೇರಿ', hi: 'तहसीलदार कार्यालय' },
  },
  beo: {
    fact: 'auth_mid_day_meal',
    name: {
      en: 'The Public Information Officer, Office of the Assistant Director (Akshara Dasoha), Taluk Panchayat, {place}',
      kn: 'ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ, ಸಹಾಯಕ ನಿರ್ದೇಶಕರ (ಅಕ್ಷರ ದಾಸೋಹ) ಕಚೇರಿ, ತಾಲ್ಲೂಕು ಪಂಚಾಯಿತಿ, {place}',
      hi: 'लोक सूचना अधिकारी, सहायक निदेशक (अक्षर दासोह) का कार्यालय, तालुक पंचायत, {place}',
    },
    short: { en: 'the Akshara Dasoha office', kn: 'ಅಕ್ಷರ ದಾಸೋಹ ಕಚೇರಿ', hi: 'अक्षर दासोह कार्यालय' },
  },
  agriculture_office: {
    fact: 'auth_crop_insurance',
    name: {
      en: 'The Public Information Officer, Office of the Assistant Director of Agriculture, {place}',
      kn: 'ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ, ಸಹಾಯಕ ಕೃಷಿ ನಿರ್ದೇಶಕರ ಕಚೇರಿ, {place}',
      hi: 'लोक सूचना अधिकारी, सहायक कृषि निदेशक का कार्यालय, {place}',
    },
    short: { en: 'the taluk agriculture office', kn: 'ತಾಲ್ಲೂಕು ಕೃಷಿ ಕಚೇರಿ', hi: 'तालुक कृषि कार्यालय' },
  },
  user_named: {
    fact: null,
    name: {
      en: 'The Public Information Officer, {office}, {place}',
      kn: 'ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ, {office}, {place}',
      hi: 'लोक सूचना अधिकारी, {office}, {place}',
    },
    short: { en: '{office}', kn: '{office}', hi: '{office}' },
  },
};

// Pick the case whose keywords appear most often. Ties go to the earlier
// case in the list; no match means generic.
export function detectCase(text, matcher) {
  let best = 'generic';
  let bestScore = 0;
  for (const [id, c] of Object.entries(CASES)) {
    if (id === 'generic') continue;
    const score = c.keywords.filter((k) => matcher(text, [k])).length;
    if (score > bestScore) {
      best = id;
      bestScore = score;
    }
  }
  return best;
}
