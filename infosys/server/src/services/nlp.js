/**
 * Document understanding engine (shared by the React app and the Express server).
 * Input: text read from a prescription, discharge summary or lab report (OCR output or typed).
 * Output: structured data (medicines, conditions, lab values, advice, follow-up) and a localized
 * explanation in English, Hindi, Telugu or Tamil.
 *
 * It is rule-based and only states what it can find in the text. Anything it cannot recognise is
 * returned untouched so the UI can say so instead of guessing.
 */
const L = (en, hi, te, ta) => ({ en, hi, te, ta });
const pick = (o, lang) => (o && (o[lang] || o.en)) || '';
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/* ------------------------------------------------------------------ frequency, food, forms */
export const FREQ = {
  OD: { times: ['08:00'], t: L('once a day', 'दिन में एक बार', 'రోజుకు ఒకసారి', 'ஒரு நாளைக்கு ஒரு முறை') },
  BD: { times: ['08:00', '20:00'], t: L('twice a day (morning and night)', 'दिन में दो बार (सुबह और रात)', 'రోజుకు రెండుసార్లు (ఉదయం, రాత్రి)', 'ஒரு நாளைக்கு இரண்டு முறை (காலை, இரவு)') },
  TDS: { times: ['08:00', '14:00', '20:00'], t: L('three times a day', 'दिन में तीन बार', 'రోజుకు మూడుసార్లు', 'ஒரு நாளைக்கு மூன்று முறை') },
  QID: { times: ['08:00', '12:00', '16:00', '20:00'], t: L('four times a day', 'दिन में चार बार', 'రోజుకు నాలుగుసార్లు', 'ஒரு நாளைக்கு நான்கு முறை') },
  AM: { times: ['08:00'], t: L('in the morning', 'सुबह', 'ఉదయం', 'காலை') },
  EVE: { times: ['18:00'], t: L('in the evening', 'शाम को', 'సాయంత్రం', 'மாலை') },
  HS: { times: ['21:30'], t: L('at bedtime', 'सोने से पहले', 'పడుకునే ముందు', 'படுக்கைக்கு முன்') },
  SOS: { times: [], t: L('only when needed', 'ज़रूरत पड़ने पर ही', 'అవసరమైనప్పుడు మాత్రమే', 'தேவைப்படும்போது மட்டும்') },
};
const SLOT = {
  m: { time: '08:00', t: L('in the morning', 'सुबह', 'ఉదయం', 'காலை') },
  a: { time: '14:00', t: L('at noon', 'दोपहर में', 'మధ్యాహ్నం', 'மதியம்') },
  n: { time: '20:00', t: L('at night', 'रात में', 'రాత్రి', 'இரவு') },
};
const AND = { en: ' and ', hi: ' और ', te: ' మరియు ', ta: ' மற்றும் ' };
const EACH = L('(%n each time)', '(हर बार %n)', '(ప్రతిసారి %n)', '(ஒவ்வொரு முறையும் %n)');
const NOFREQ = L('how often: please ask your doctor or pharmacist', 'कितनी बार: कृपया डॉक्टर या फार्मासिस्ट से पूछें', 'ఎన్నిసార్లు: దయచేసి డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి', 'எத்தனை முறை: மருத்துவர் அல்லது மருந்தாளரிடம் கேளுங்கள்');
const FOOD = {
  after: L('after food', 'खाने के बाद', 'భోజనం తర్వాత', 'உணவுக்குப் பிறகு'),
  before: L('before food', 'खाने से पहले', 'భోజనానికి ముందు', 'உணவுக்கு முன்'),
  with: L('with food', 'खाने के साथ', 'భోజనంతో పాటు', 'உணவுடன்'),
};
const FORM = {
  tablet: L('Tablet', 'टैबलेट', 'టాబ్లెట్', 'மாத்திரை'), capsule: L('Capsule', 'कैप्सूल', 'క్యాప్సూల్', 'காப்ஸ்யூல்'),
  syrup: L('Syrup', 'सिरप', 'సిరప్', 'சிரப்'), sachet: L('Sachet', 'सैशे', 'సాచెట్', 'சாசெட்'), injection: L('Injection', 'इंजेक्शन', 'ఇంజెక్షన్', 'ஊசி'),
  ointment: L('Ointment', 'मरहम', 'ఆయింట్‌మెంట్', 'களிம்பு'), drops: L('Drops', 'ड्रॉप्स', 'డ్రాప్స్', 'சொட்டு மருந்து'),
};
const DAYS = { en: (n) => `${n} day${n > 1 ? 's' : ''}`, hi: (n) => `${n} दिन तक`, te: (n) => `${n} రోజులు`, ta: (n) => `${n} நாட்கள்` };
const TAKE = {
  en: (m, f, fo, d) => `Take ${m}, ${f}${fo ? ', ' + fo : ''}${d ? ', for ' + d : ''}.`,
  hi: (m, f, fo, d) => `${m} लें, ${f}${fo ? ', ' + fo : ''}${d ? ', ' + d : ''}।`,
  te: (m, f, fo, d) => `${m} తీసుకోండి, ${f}${fo ? ', ' + fo : ''}${d ? ', ' + d : ''}.`,
  ta: (m, f, fo, d) => `${m} எடுத்துக்கொள்ளுங்கள், ${f}${fo ? ', ' + fo : ''}${d ? ', ' + d : ''}.`,
};
const USE = (m, f, fo, d) => `${m}: ${f}${fo ? ', ' + fo : ''}${d ? ', ' + d : ''}.`;

/* ------------------------------------------------------------------ medicines (purpose) */
const DRUGS = [
  [/\b(paracetamol|acetaminophen|dolo|crocin|calpol|pcm)\b/i, L('Relieves fever and mild pain.', 'बुखार और हल्के दर्द में राहत देती है।', 'జ్వరం, తేలికపాటి నొప్పిని తగ్గిస్తుంది.', 'காய்ச்சல், லேசான வலியைக் குறைக்கும்.')],
  [/\b(amoxicillin|amoxycillin|augmentin|mox|clavulan\w*)\b/i, L('Antibiotic for bacterial infections. Finish the full course.', 'बैक्टीरिया के संक्रमण की एंटीबायोटिक। पूरा कोर्स खत्म करें।', 'బ్యాక్టీరియా ఇన్ఫెక్షన్లకు యాంటీబయాటిక్. కోర్సు పూర్తిగా వాడండి.', 'பாக்டீரியா தொற்றுக்கான நுண்ணுயிர்க்கொல்லி. முழு காலமும் எடுங்கள்.')],
  [/\b(azithromycin|azithral|azee|cefixime|cefpodoxime|cefuroxime|ciprofloxacin|ofloxacin|levofloxacin|norfloxacin|doxycycline|metronidazole|flagyl)\b/i, L('Antibiotic for infections. Finish the full course.', 'संक्रमण की एंटीबायोटिक। पूरा कोर्स खत्म करें।', 'ఇన్ఫెక్షన్లకు యాంటీబయాటిక్. కోర్సు పూర్తిగా వాడండి.', 'தொற்றுக்கான நுண்ணுயிர்க்கொல்லி. முழு காலமும் எடுங்கள்.')],
  [/\b(metformin|glycomet|glimepiride|gliclazide|glipizide|sitagliptin|vildagliptin|teneligliptin|insulin)\b/i, L('Controls blood sugar in diabetes.', 'मधुमेह में खून की शक्कर को काबू में रखती है।', 'మధుమేహంలో రక్తంలో చక్కెరను అదుపులో ఉంచుతుంది.', 'நீரிழிவில் இரத்த சர்க்கரையைக் கட்டுப்படுத்தும்.')],
  [/\b(amlodipine|amlong|telmisartan|telma|losartan|olmesartan|atenolol|metoprolol|enalapril|ramipril|nifedipine|hydrochlorothiazide)\b/i, L('Lowers blood pressure.', 'रक्तचाप कम करती है।', 'రక్తపోటును తగ్గిస్తుంది.', 'இரத்த அழுத்தத்தைக் குறைக்கும்.')],
  [/\b(atorvastatin|rosuvastatin|simvastatin|storvas)\b/i, L('Lowers cholesterol.', 'कोलेस्ट्रॉल कम करती है।', 'కొలెస్ట్రాల్‌ను తగ్గిస్తుంది.', 'கொலஸ்ட்ராலைக் குறைக்கும்.')],
  [/\b(aspirin|ecosprin|clopidogrel|clopitab)\b/i, L('Keeps blood thin and protects the heart.', 'खून को पतला रखकर दिल की रक्षा करती है।', 'రక్తాన్ని పలుచగా ఉంచి గుండెను కాపాడుతుంది.', 'இரத்தத்தை மெலிதாக்கி இதயத்தைப் பாதுகாக்கும்.')],
  [/\b(pantoprazole|pantop|pan-?d?|omeprazole|esomeprazole|rabeprazole|ranitidine|famotidine)\b/i, L('Reduces stomach acid and gas.', 'पेट में एसिड और गैस कम करती है।', 'కడుపులో ఆమ్లం, గ్యాస్‌ను తగ్గిస్తుంది.', 'வயிற்று அமிலம், வாயுவைக் குறைக்கும்.')],
  [/\b(cetirizine|cetzine|levocetirizine|fexofenadine|montelukast|chlorpheniramine)\b/i, L('Relieves allergy, cold and sneezing.', 'एलर्जी, जुकाम और छींक में राहत देती है।', 'అలెర్జీ, జలుబు, తుమ్ములకు ఉపశమనం ఇస్తుంది.', 'ஒவ்வாமை, சளி, தும்மலுக்கு நிவாரணம் தரும்.')],
  [/\b(ibuprofen|diclofenac|aceclofenac|naproxen|combiflam)\b/i, L('Relieves pain and swelling. Take after food.', 'दर्द और सूजन कम करती है। खाने के बाद लें।', 'నొప్పి, వాపును తగ్గిస్తుంది. భోజనం తర్వాత వేసుకోండి.', 'வலி, வீக்கத்தைக் குறைக்கும். உணவுக்குப் பின் எடுக்கவும்.')],
  [/\b(salbutamol|albuterol|ipratropium|budesonide|formoterol|asthalin)\b/i, L('Opens the airways in asthma and breathing trouble.', 'दमा और साँस की तकलीफ़ में साँस की नली खोलती है।', 'ఆస్తమా, శ్వాస ఇబ్బందిలో శ్వాసనాళాలను తెరుస్తుంది.', 'ஆஸ்துமா, மூச்சுத் திணறலில் சுவாசக் குழாயை விரிவாக்கும்.')],
  [/\b(ferrous|iron|folic acid|folvite|autrin|ferrous ascorbate)\b/i, L('Treats low blood (anaemia). Folic acid is important in pregnancy.', 'खून की कमी दूर करती है। गर्भावस्था में फोलिक एसिड ज़रूरी है।', 'రక్తహీనతను తగ్గిస్తుంది. గర్భధారణలో ఫోలిక్ యాసిడ్ ముఖ్యం.', 'இரத்தசோகையைப் போக்கும். கர்ப்பத்தில் ஃபோலிக் அமிலம் முக்கியம்.')],
  [/\b(calcium|shelcal|cholecalciferol|vitamin\s*d3?|vit\.?\s*d3?)\b/i, L('Strengthens bones and teeth.', 'हड्डियों और दाँतों को मज़बूत करती है।', 'ఎముకలు, దంతాలను బలపరుస్తుంది.', 'எலும்பு, பற்களை வலுப்படுத்தும்.')],
  [/\b(b12|b-?complex|zincovit|multivitamin|becosules|neurobion)\b/i, L('Vitamin supplement for weakness.', 'कमज़ोरी के लिए विटामिन।', 'బలహీనతకు విటమిన్ సప్లిమెంట్.', 'பலவீனத்துக்கான வைட்டமின்.')],
  [/\b(ORS|electral)\b/, L('Replaces water and salts lost in loose motions.', 'दस्त में खोया पानी और नमक लौटाता है।', 'విరేచనాల్లో కోల్పోయిన నీరు, లవణాలను భర్తీ చేస్తుంది.', 'வயிற்றுப்போக்கில் இழந்த நீர், உப்பை ஈடுசெய்யும்.')],
  [/\b(domperidone|domstal|ondansetron|ondem)\b/i, L('Stops vomiting and nausea.', 'उल्टी और जी मिचलाना रोकती है।', 'వాంతులు, వికారం ఆపుతుంది.', 'வாந்தி, குமட்டலை நிறுத்தும்.')],
  [/\b(levothyroxine|thyronorm|eltroxin)\b/i, L('Replaces thyroid hormone. Take on an empty stomach.', 'थायरॉइड हार्मोन की पूर्ति करती है। खाली पेट लें।', 'థైరాయిడ్ హార్మోన్‌ను భర్తీ చేస్తుంది. ఖాళీ కడుపుతో వేసుకోండి.', 'தைராய்டு ஹார்மோனை ஈடுசெய்யும். வெறும் வயிற்றில் எடுக்கவும்.')],
  [/\b(dextromethorphan|ambroxol|bromhexine|benadryl|grilinctus|ascoril)\b/i, L('Relieves cough.', 'खाँसी में राहत देता है।', 'దగ్గు నుండి ఉపశమనం ఇస్తుంది.', 'இருமலுக்கு நிவாரணம் தரும்.')],
];
const drugInfo = (name) => { const d = DRUGS.find(([re]) => re.test(name)); return d ? d[1] : null; };

/* ------------------------------------------------------------------ conditions */
export const CONDITIONS = {
  hypertension: L('High blood pressure. The force of blood on your blood vessels is higher than it should be.', 'उच्च रक्तचाप। आपकी नसों पर खून का दबाव ज़्यादा है।', 'అధిక రక్తపోటు. మీ రక్తనాళాలపై రక్తం ఒత్తిడి ఎక్కువగా ఉంది.', 'உயர் இரத்த அழுத்தம். இரத்தக் குழாய்களில் இரத்தத்தின் அழுத்தம் அதிகமாக உள்ளது.'),
  diabetes: L('Diabetes. Sugar stays high in your blood. Food, exercise and medicine keep it in range.', 'मधुमेह। खून में शक्कर ज़्यादा रहती है। खान-पान, कसरत और दवा से यह काबू में रहती है।', 'మధుమేహం. రక్తంలో చక్కెర ఎక్కువగా ఉంటుంది. ఆహారం, వ్యాయామం, మందులతో అదుపులో ఉంటుంది.', 'நீரிழிவு. இரத்தத்தில் சர்க்கரை அதிகமாக இருக்கும். உணவு, உடற்பயிற்சி, மருந்து மூலம் கட்டுப்படுத்தலாம்.'),
  fever: L('Fever. Your body temperature is higher than normal, often from an infection.', 'बुखार। शरीर का तापमान सामान्य से ज़्यादा है, अक्सर संक्रमण से।', 'జ్వరం. శరీర ఉష్ణోగ్రత సాధారణం కంటే ఎక్కువ, తరచుగా ఇన్ఫెక్షన్ వల్ల.', 'காய்ச்சல். உடல் வெப்பநிலை சாதாரணத்தை விட அதிகம், பெரும்பாலும் தொற்றால்.'),
  anaemia: L('Anaemia. Your blood has too little iron or red cells, so you feel tired and weak.', 'खून की कमी। खून में आयरन कम है, इसलिए थकान और कमज़ोरी होती है।', 'రక్తహీనత. రక్తంలో ఇనుము తక్కువ, అందుకే అలసట, బలహీనత.', 'இரத்தசோகை. இரத்தத்தில் இரும்புச்சத்து குறைவு, அதனால் சோர்வு ஏற்படும்.'),
  asthma: L('Asthma. The airways in your lungs get narrow, making it hard to breathe.', 'दमा। फेफड़ों की नलियाँ सँकरी हो जाती हैं, साँस लेना मुश्किल होता है।', 'ఆస్తమా. ఊపిరితిత్తుల నాళాలు సన్నబడి శ్వాస తీసుకోవడం కష్టమవుతుంది.', 'ஆஸ்துமா. நுரையீரல் குழாய்கள் சுருங்கி மூச்சு விடுவது கடினமாகும்.'),
  infection: L('Infection. Germs have made you ill. Take the medicines fully as advised.', 'संक्रमण। कीटाणुओं से बीमारी हुई है। दवा पूरी तरह सलाह अनुसार लें।', 'ఇన్ఫెక్షన్. క్రిముల వల్ల అనారోగ్యం వచ్చింది. మందులను సూచించినట్లు పూర్తిగా వాడండి.', 'தொற்று. கிருமிகளால் நோய் ஏற்பட்டுள்ளது. மருந்துகளை அறிவுறுத்தியபடி முழுமையாக எடுங்கள்.'),
  gastritis: L('Gastritis or acidity. The stomach lining is irritated by acid. Avoid spicy and oily food.', 'गैस्ट्राइटिस या एसिडिटी। पेट की परत एसिड से परेशान है। तीखा और तैलीय खाना न खाएँ।', 'గ్యాస్ట్రైటిస్ లేదా ఆమ్లత్వం. కడుపు లోపలి పొర ఆమ్లంతో చికాకుపడింది. కారం, నూనె పదార్థాలు మానండి.', 'இரைப்பை அழற்சி அல்லது அமிலத்தன்மை. வயிற்றின் உள்புறம் அமிலத்தால் எரிச்சலடைந்துள்ளது. காரம், எண்ணெய் உணவைத் தவிர்க்கவும்.'),
  thyroid: L('Thyroid problem. The thyroid gland makes too little or too much hormone. Medicines and regular tests are needed.', 'थायरॉइड की समस्या। थायरॉइड ग्रंथि हार्मोन कम या ज़्यादा बनाती है। दवा और नियमित जाँच ज़रूरी है।', 'థైరాయిడ్ సమస్య. థైరాయిడ్ గ్రంథి హార్మోన్ తక్కువగా లేదా ఎక్కువగా తయారు చేస్తుంది. మందులు, క్రమం తప్పని పరీక్షలు అవసరం.', 'தைராய்டு பிரச்சினை. தைராய்டு சுரப்பி ஹார்மோனை குறைவாகவோ அதிகமாகவோ சுரக்கிறது. மருந்தும் தொடர் பரிசோதனையும் தேவை.'),
  pneumonia: L('Pneumonia. A lung infection that causes cough, fever and fast breathing.', 'निमोनिया। फेफड़ों का संक्रमण जिससे खाँसी, बुखार और तेज़ साँस होती है।', 'న్యుమోనియా. ఊపిరితిత్తుల ఇన్ఫెక్షన్; దగ్గు, జ్వరం, వేగమైన శ్వాస వస్తాయి.', 'நிமோனியா. நுரையீரல் தொற்று; இருமல், காய்ச்சல், வேகமான சுவாசம் ஏற்படும்.'),
  uti: L('Urinary infection. Germs in the urine passage cause burning and frequent urine. Drink plenty of water.', 'मूत्र संक्रमण। मूत्र मार्ग में कीटाणुओं से जलन और बार-बार पेशाब होता है। खूब पानी पिएँ।', 'మూత్ర ఇన్ఫెక్షన్. మూత్రమార్గంలో క్రిముల వల్ల మంట, తరచుగా మూత్రం వస్తుంది. ఎక్కువ నీరు తాగండి.', 'சிறுநீர்த் தொற்று. சிறுநீர்ப் பாதையில் கிருமிகளால் எரிச்சல், அடிக்கடி சிறுநீர் வரும். நிறைய தண்ணீர் குடியுங்கள்.'),
  malaria: L('Malaria. A fever spread by mosquitoes. Take the full course of medicines.', 'मलेरिया। मच्छरों से फैलने वाला बुखार। दवा का पूरा कोर्स लें।', 'మలేరియా. దోమల ద్వారా వ్యాపించే జ్వరం. మందుల కోర్సు పూర్తిగా వాడండి.', 'மலேரியா. கொசுக்களால் பரவும் காய்ச்சல். மருந்தை முழுமையாக எடுங்கள்.'),
  dengue: L('Dengue. A mosquito fever. Rest, drink fluids and get blood counts checked as advised.', 'डेंगू। मच्छर से होने वाला बुखार। आराम करें, तरल पिएँ और सलाह अनुसार खून की जाँच कराएँ।', 'డెంగ్యూ. దోమ జ్వరం. విశ్రాంతి తీసుకోండి, ద్రవాలు తాగండి, సూచించినట్లు రక్త పరీక్షలు చేయించుకోండి.', 'டெங்கு. கொசுக் காய்ச்சல். ஓய்வெடுங்கள், திரவங்கள் குடியுங்கள், அறிவுறுத்தியபடி இரத்தப் பரிசோதனை செய்யுங்கள்.'),
  typhoid: L('Typhoid. A fever from unsafe food or water. Finish all antibiotics and drink only safe water.', 'टाइफाइड। असुरक्षित खाने या पानी से होने वाला बुखार। पूरी एंटीबायोटिक लें और सुरक्षित पानी पिएँ।', 'టైఫాయిడ్. అపరిశుభ్ర ఆహారం, నీటి వల్ల వచ్చే జ్వరం. యాంటీబయాటిక్స్ పూర్తిగా వాడండి, సురక్షిత నీరే తాగండి.', 'டைபாய்டு. சுத்தமற்ற உணவு, நீரால் வரும் காய்ச்சல். நுண்ணுயிர்க்கொல்லிகளை முழுமையாக எடுங்கள், பாதுகாப்பான நீரையே குடியுங்கள்.'),
  tb: L('Tuberculosis (TB). A lung infection that needs 6 months or more of medicines. Never stop early.', 'क्षय रोग (टीबी)। फेफड़ों का संक्रमण जिसमें 6 महीने या उससे ज़्यादा दवा लगती है। बीच में कभी न छोड़ें।', 'క్షయ (టీబీ). ఊపిరితిత్తుల ఇన్ఫెక్షన్; 6 నెలలు లేదా ఎక్కువ కాలం మందులు అవసరం. మధ్యలో ఎప్పుడూ ఆపవద్దు.', 'காசநோய் (டிபி). நுரையீரல் தொற்று; 6 மாதம் அல்லது அதிகமாக மருந்து தேவை. நடுவில் நிறுத்தாதீர்கள்.'),
};
const CKEYS = [
  ['hypertension', /\b(hypertension|htn|high blood pressure)\b/i], ['diabetes', /\b(diabetes|diabetic|t2dm|dm2|dm)\b/i],
  ['fever', /\b(fever|pyrexia)\b/i], ['anaemia', /\bana?emi[ac]\b/i], ['asthma', /\basthma\b/i],
  ['infection', /\b(infection|sepsis|cellulitis|abscess)\b/i], ['gastritis', /\b(gastritis|acid peptic|acidity|gerd|reflux|peptic ulcer)\b/i],
  ['thyroid', /\b(hypothyroid\w*|hyperthyroid\w*|thyroid)\b/i], ['pneumonia', /\bpneumonia\b/i],
  ['uti', /\b(uti|urinary tract infection|urinary infection)\b/i], ['malaria', /\bmalaria\b/i], ['dengue', /\bdengue\b/i],
  ['typhoid', /\b(typhoid|enteric fever)\b/i], ['tb', /\b(tuberculosis|tb)\b/],
];
const NEG = /\b(no|not|nil|denies|without|ruled out|negative|non|absence of)\b[^.;]{0,30}$/i;
function findConditions(lines) {
  const found = new Set();
  for (const line of lines) for (const [k, re] of CKEYS) {
    const m = re.exec(line);
    if (m && !NEG.test(line.slice(0, m.index))) found.add(k);
  }
  return [...found];
}

/* ------------------------------------------------------------------ lab tests */
const LABS = [
  ['hba1c', /\b(h[bd]\s*a\s*[1lI]\s*c|glyc(?:o)?sylated|glycated)/i, L('HbA1c shows your average blood sugar over the last 3 months.', 'HbA1c पिछले 3 महीनों की औसत शक्कर बताता है।', 'HbA1c గత 3 నెలల సగటు రక్త చక్కెరను చూపిస్తుంది.', 'HbA1c கடந்த 3 மாத சராசரி இரத்த சர்க்கரையைக் காட்டும்.')],
  ['hemoglobin', /\b(h(?:a)?emoglobin|hb|hgb)\b/i, L('Hemoglobin carries oxygen in the blood. Low values mean anaemia.', 'हीमोग्लोबिन खून में ऑक्सीजन ले जाता है। कम होने पर खून की कमी होती है।', 'హిమోగ్లోబిన్ రక్తంలో ఆక్సిజన్ తీసుకువెళ్తుంది. తక్కువైతే రక్తహీనత.', 'ஹீமோகுளோபின் இரத்தத்தில் ஆக்சிஜனை எடுத்துச் செல்கிறது. குறைந்தால் இரத்தசோகை.')],
  ['glucose', /\b(blood\s*(?:sugar|glucose)|glucose|fbs|rbs|ppbs|fasting\s*blood\s*sugar|random\s*blood\s*sugar|post\s*-?\s*prandial)\b/i, L('Blood sugar is the amount of sugar in your blood. High values suggest diabetes.', 'ब्लड शुगर खून में शक्कर की मात्रा है। ज़्यादा होने पर मधुमेह का संकेत है।', 'బ్లడ్ షుగర్ రక్తంలోని చక్కెర మోతాదు. ఎక్కువైతే మధుమేహ సూచన.', 'இரத்த சர்க்கரை என்பது இரத்தத்தில் உள்ள சர்க்கரையின் அளவு. அதிகமாக இருந்தால் நீரிழிவு அறிகுறி.')],
  ['wbc', /\b(wbc|total\s*leu?cocyte\s*count|tlc|white\s*blood\s*cells?)\b/i, L('White cells fight infection. High values often mean infection.', 'श्वेत रक्त कोशिकाएँ संक्रमण से लड़ती हैं। ज़्यादा होने पर अक्सर संक्रमण होता है।', 'తెల్ల రక్తకణాలు ఇన్ఫెక్షన్‌తో పోరాడతాయి. ఎక్కువైతే తరచుగా ఇన్ఫెక్షన్ ఉంటుంది.', 'வெள்ளை அணுக்கள் தொற்றை எதிர்க்கும். அதிகமாக இருந்தால் பெரும்பாலும் தொற்று இருக்கும்.')],
  ['platelets', /\bplatelets?(?:\s*count)?\b/i, L('Platelets help blood clot. Very low values cause bleeding, as in dengue.', 'प्लेटलेट्स खून जमाने में मदद करते हैं। बहुत कम होने पर खून बहता है, जैसे डेंगू में।', 'ప్లేట్‌లెట్లు రక్తం గడ్డకట్టడానికి సహాయపడతాయి. చాలా తక్కువైతే రక్తస్రావం, డెంగ్యూలో లాగా.', 'தட்டணுக்கள் இரத்தம் உறைய உதவும். மிகவும் குறைந்தால் இரத்தப்போக்கு ஏற்படும், டெங்குவில் போல.')],
  ['ldl', /\bldl\b/i, L('LDL is the bad cholesterol. High values harm the heart.', 'LDL खराब कोलेस्ट्रॉल है। ज़्यादा होने पर दिल को नुकसान होता है।', 'LDL చెడు కొలెస్ట్రాల్. ఎక్కువైతే గుండెకు హాని.', 'LDL கெட்ட கொலஸ்ட்ரால். அதிகமானால் இதயத்துக்குத் தீங்கு.')],
  ['hdl', /\bhdl\b/i, L('HDL is the good cholesterol. Low values are a risk for the heart.', 'HDL अच्छा कोलेस्ट्रॉल है। कम होना दिल के लिए जोखिम है।', 'HDL మంచి కొలెస్ట్రాల్. తక్కువైతే గుండెకు ప్రమాదం.', 'HDL நல்ல கொலஸ்ட்ரால். குறைந்தால் இதயத்துக்கு ஆபத்து.')],
  ['cholesterol', /\b(?:total\s*)?cholesterol\b/i, L('Cholesterol is a fat in the blood. High values harm the heart.', 'कोलेस्ट्रॉल खून में चर्बी है। ज़्यादा होने पर दिल को नुकसान होता है।', 'కొలెస్ట్రాల్ రక్తంలోని కొవ్వు. ఎక్కువైతే గుండెకు హాని.', 'கொலஸ்ட்ரால் இரத்தத்தில் உள்ள கொழுப்பு. அதிகமானால் இதயத்துக்குத் தீங்கு.')],
  ['triglycerides', /\btriglycerides?\b/i, L('Triglycerides are blood fats. High values come from sweets, oily food and low activity.', 'ट्राइग्लिसराइड खून की चर्बी है। मीठा, तैलीय खाना और कम गतिविधि से बढ़ती है।', 'ట్రైగ్లిజరైడ్లు రక్తంలోని కొవ్వులు. స్వీట్లు, నూనె ఆహారం, తక్కువ శారీరక శ్రమ వల్ల పెరుగుతాయి.', 'டிரைகிளிசரைடு இரத்தக் கொழுப்பு. இனிப்பு, எண்ணெய் உணவு, குறைந்த உடல் உழைப்பால் உயரும்.')],
  ['creatinine', /\bcreatinine\b/i, L('Creatinine shows how well the kidneys work. High values may mean kidney trouble.', 'क्रिएटिनिन बताता है कि गुर्दे कितना ठीक काम कर रहे हैं। ज़्यादा होने पर गुर्दे की समस्या हो सकती है।', 'క్రియాటినిన్ కిడ్నీలు ఎంత బాగా పనిచేస్తున్నాయో చూపిస్తుంది. ఎక్కువైతే కిడ్నీ సమస్య కావచ్చు.', 'கிரியாட்டினின் சிறுநீரகங்கள் எவ்வளவு நன்கு செயல்படுகின்றன என்பதைக் காட்டும். அதிகமானால் சிறுநீரகப் பிரச்சினை இருக்கலாம்.')],
  ['urea', /\b(?:blood\s*)?urea\b/i, L('Urea is another test of kidney function.', 'यूरिया गुर्दे की कार्यक्षमता की एक और जाँच है।', 'యూరియా కిడ్నీ పనితీరు తెలిపే మరో పరీక్ష.', 'யூரியா சிறுநீரக செயல்பாட்டுக்கான மற்றொரு பரிசோதனை.')],
  ['tsh', /\b(tsh|thyroid\s*stimulating)\b/i, L('TSH shows how well the thyroid works.', 'TSH बताता है कि थायरॉइड कितना ठीक काम कर रहा है।', 'TSH థైరాయిడ్ ఎంత బాగా పనిచేస్తోందో చూపిస్తుంది.', 'TSH தைராய்டு எவ்வளவு நன்கு செயல்படுகிறது என்பதைக் காட்டும்.')],
  ['sgpt', /\b(sgpt|alt)\b/i, L('SGPT shows liver health. High values mean the liver is stressed.', 'SGPT लिवर की सेहत बताता है। ज़्यादा होने पर लिवर पर दबाव है।', 'SGPT కాలేయ ఆరోగ్యాన్ని చూపిస్తుంది. ఎక్కువైతే కాలేయంపై ఒత్తిడి.', 'SGPT கல்லீரல் ஆரோக்கியத்தைக் காட்டும். அதிகமானால் கல்லீரலுக்கு அழுத்தம்.')],
];
const LAB_STATUS = {
  low: L('LOW', 'कम', 'తక్కువ', 'குறைவு'), normal: L('Normal', 'सामान्य', 'సాధారణం', 'இயல்பு'),
  high: L('HIGH', 'ज़्यादा', 'ఎక్కువ', 'அதிகம்'), unknown: L('Range not found', 'सीमा नहीं मिली', 'పరిధి కనబడలేదు', 'வரம்பு கிடைக்கவில்லை'),
  unreadable: L('Value not readable', 'मान पढ़ा नहीं गया', 'విలువ చదవలేకపోయాం', 'மதிப்பு படிக்க இயலவில்லை'),
};
const LAB_SUSPECT = L('This number looks unusual and may have been misread. Please check it against your paper report.', 'यह संख्या असामान्य लगती है और गलत पढ़ी गई हो सकती है। कृपया अपनी कागज़ी रिपोर्ट से मिलाएँ।', 'ఈ సంఖ్య అసాధారణంగా ఉంది, తప్పుగా చదివి ఉండవచ్చు. దయచేసి కాగితం రిపోర్ట్‌తో సరిచూడండి.', 'இந்த எண் வழக்கத்துக்கு மாறாக உள்ளது, தவறாகப் படிக்கப்பட்டிருக்கலாம். காகித அறிக்கையுடன் சரிபாருங்கள்.');
const LAB_NOTE = L('This value is outside the normal range. Please show this report to your doctor.', 'यह मान सामान्य सीमा से बाहर है। कृपया यह रिपोर्ट अपने डॉक्टर को दिखाएँ।', 'ఈ విలువ సాధారణ పరిధి దాటింది. దయచేసి ఈ రిపోర్ట్‌ను మీ డాక్టర్‌కు చూపించండి.', 'இந்த மதிப்பு இயல்பு வரம்புக்கு வெளியே உள்ளது. இந்த அறிக்கையை உங்கள் மருத்துவரிடம் காட்டுங்கள்.');

const FUZZY = { hemoglobin: ['hemoglobin', 'haemoglobin'], glucose: ['glucose'], platelets: ['platelet', 'platelets'], cholesterol: ['cholesterol'], triglycerides: ['triglycerides', 'triglyceride'], creatinine: ['creatinine'] };
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** Test names misread by OCR (for example "Triglyceridos"): match leading words by edit distance. */
function fuzzyLab(line) {
  const re = /[A-Za-z]{5,}/g; let m; let n = 0;
  while ((m = re.exec(line)) && n++ < 3) {
    const w = m[0].toLowerCase();
    for (const [k, words] of Object.entries(FUZZY)) for (const c of words) if (Math.abs(w.length - c.length) <= 2 && lev(w, c) <= (c.length >= 9 ? 2 : 1)) {
      const entry = LABS.find((x) => x[0] === k); return { key: k, about: entry[2], nameEnd: m.index + m[0].length, nameText: m[0] };
    }
  }
  return null;
}
const num = (s) => parseFloat(String(s).replace(/(\d),(?=\d{3}\b)/g, '$1'));
function parseLabLine(line) {
  if (!/\d/.test(line)) return null;
  let key = null, about = null, nameEnd = 0, nameText = '';
  for (const [k, re, a] of LABS) {
    const m = re.exec(line);
    if (m) { key = k; about = a; nameEnd = m.index + m[0].length; nameText = m[0]; break; }
  }
  if (!key) { const f = fuzzyLab(line); if (f) { key = f.key; about = f.about; nameEnd = f.nameEnd; nameText = f.nameText; } }
  let generic = false;
  if (!key) {
    const g = line.match(/^\s*([A-Za-z][A-Za-z ()./%-]{2,40}?)\s{1,}(?=\d)/);
    if (!g || /\b(date|age|phone|mobile|id|no|tab|cap|syp|inj|mg|ml|page|bed|ward|sample|dr)\b/i.test(g[1])) return null;
    nameText = g[1].trim(); nameEnd = g[0].length; generic = true;
  }
  const rest = line.slice(nameEnd).replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2').replace(/(\d):(\d)/g, '$1.$2');
  const v = rest.match(/(\d+(?:\.\d+)?)/);
  if (!v) return null;
  const rangeFirst = /^\s*(?:-|=|to)\s*\d/i.test(rest.slice(v.index + v[0].length));
  const value = rangeFirst ? null : parseFloat(v[1]);
  if (generic && value == null) return null;
  const after = rangeFirst ? rest : rest.slice(v.index + v[0].length);
  let lo = null, hi = null, range = '';
  const r1 = after.match(/(\d+(?:\.\d+)?)\s*(?:-|=|to)\s*(\d+(?:\.\d+)?)/i);
  const r2 = after.match(/(?:<|up\s*to|upto|less than|max\.?)[\s.=]*(\d+(?:\.\d+)?)/i);
  const r3 = after.match(/(?:>|more than|min\.?)[\s.=]*(\d+(?:\.\d+)?)/i);
  if (r1) { lo = parseFloat(r1[1]); hi = parseFloat(r1[2]); range = `${r1[1]} - ${r1[2]}`; }
  else if (r2) { hi = parseFloat(r2[1]); range = `< ${r2[1]}`; }
  else if (r3) { lo = parseFloat(r3[1]); range = `> ${r3[1]}`; }
  if (!range) { // OCR sometimes drops the dash in a range: "0.44.0" means 0.4 - 4.0
    const lost = after.match(/(\d+\.\d)(\d{1,2}\.\d)\b/);
    if (lost) { lo = parseFloat(lost[1]); hi = parseFloat(lost[2]); range = `${lost[1]} - ${lost[2]}`; }
  }
  if (generic && !range) return null;
  const u = rangeFirst ? null : after.match(/^\s*([A-Za-zµ%\/][A-Za-z0-9µ%\/^.*-]{0,14}|x?\s?10\s?[\^*]?\s?\d\s?\/\s?[A-Za-zµ]+)/);
  let unit = u && !/^(h|l|high|low|normal|ref|bio|to|up|less|more|max|min)$/i.test(u[1]) ? u[1] : '';
  if (!unit && r1) { const au = after.slice(r1.index + r1[0].length).match(/^\s*(?:\))?\s*([A-Za-zµ%\/][A-Za-z0-9µ%\/^.*-]{0,14})/); if (au) unit = au[1]; }
  let status = 'unknown';
  if (value == null) status = 'unreadable';
  else if (lo != null || hi != null) status = lo != null && value < lo ? 'low' : hi != null && value > hi ? 'high' : 'normal';
  const suspect = value != null && hi != null && value > hi * 5 && value / 10 <= hi * 1.5 && (lo == null || value / 10 >= lo * 0.8);
  const name = key ? (nameText.length < 4 ? nameText.toUpperCase() : cap(nameText.trim())) : cap(nameText);
  return { key, name: line.slice(0, nameEnd).trim().replace(/[:\-]+$/, '') || name, value, unit, range, status, suspect, generic, about };
}

/* ------------------------------------------------------------------ advice and follow-up */
const ADVICE = [
  [/(avoid|no|not).*(heavy lifting|strenuous|exertion|hard work|lifting)/i, L('Avoid heavy lifting and hard physical work.', 'भारी सामान उठाने और कड़ी मेहनत से बचें।', 'బరువులు ఎత్తడం, శారీరక శ్రమ మానండి.', 'கனமான பொருட்களைத் தூக்குவதையும் கடின உழைப்பையும் தவிர்க்கவும்.')],
  [/(avoid|no).*(oily|spicy|fried|junk)/i, L('Avoid oily, spicy and fried food.', 'तैलीय, तीखा और तला हुआ खाना न खाएँ।', 'నూనె, కారం, వేయించిన ఆహారం మానండి.', 'எண்ணெய், காரம், பொரித்த உணவைத் தவிர்க்கவும்.')],
  [/(low|less|restrict|reduce)\s*(?:the\s*)?salt|salt\s*restrict/i, L('Eat less salt.', 'नमक कम खाएँ।', 'ఉప్పు తక్కువగా తినండి.', 'உப்பைக் குறைவாகச் சேர்க்கவும்.')],
  [/diabetic diet|(avoid|no|reduce).*(sugar|sweets)|low sugar diet/i, L('Avoid sweets and sugar.', 'मिठाई और चीनी से बचें।', 'స్వీట్లు, చక్కెర మానండి.', 'இனிப்பு, சர்க்கரையைத் தவிர்க்கவும்.')],
  [/(do not|don't|never)\s*(skip|miss|stop).*(medic|tablet|drug)/i, L('Do not skip or stop your medicines without asking your doctor.', 'डॉक्टर से पूछे बिना दवा न छोड़ें और न बंद करें।', 'డాక్టర్‌ను అడగకుండా మందులు మానవద్దు, ఆపవద్దు.', 'மருத்துவரிடம் கேட்காமல் மருந்தைத் தவறவிடவோ நிறுத்தவோ வேண்டாம்.')],
  [/(complete|finish).*(course|antibiotic|medic)/i, L('Finish the full course of medicines.', 'दवा का पूरा कोर्स खत्म करें।', 'మందుల కోర్సు పూర్తిగా వాడండి.', 'மருந்தின் முழு காலமும் எடுத்துக் கொள்ளுங்கள்.')],
  [/(keep|wound|dressing).*(clean|dry)|dressing/i, L('Keep the wound clean and dry.', 'घाव को साफ़ और सूखा रखें।', 'గాయాన్ని శుభ్రంగా, పొడిగా ఉంచండి.', 'காயத்தை சுத்தமாகவும் உலர்வாகவும் வையுங்கள்.')],
  [/(urgent|immediately|emergency|come back|report).*(fever|pain|bleed|breath|vomit|swelling|worse)|(fever|pain|bleeding|breathless).*(urgent|immediately|emergency)/i, L('Go to the hospital at once if the warning signs mentioned in your document appear.', 'दस्तावेज़ में बताए गए खतरे के लक्षण दिखें तो तुरंत अस्पताल जाएँ।', 'మీ పత్రంలో చెప్పిన ప్రమాద సూచనలు కనిపిస్తే వెంటనే ఆసుపత్రికి వెళ్లండి.', 'உங்கள் ஆவணத்தில் குறிப்பிட்ட எச்சரிக்கை அறிகுறிகள் தோன்றினால் உடனே மருத்துவமனைக்குச் செல்லுங்கள்.')],
  [/(monitor|check|test).*(sugar|glucose)/i, L('Check your blood sugar as your doctor advised.', 'डॉक्टर की सलाह अनुसार शुगर जाँचें।', 'డాక్టర్ సూచించినట్లు రక్త చక్కెర పరీక్షించుకోండి.', 'மருத்துவர் கூறியபடி இரத்த சர்க்கரையைப் பரிசோதியுங்கள்.')],
  [/(monitor|check|measure).*(bp|blood pressure)/i, L('Check your blood pressure regularly.', 'रक्तचाप नियमित रूप से जाँचें।', 'రక్తపోటును క్రమం తప్పకుండా పరీక్షించుకోండి.', 'இரத்த அழுத்தத்தை தொடர்ந்து பரிசோதியுங்கள்.')],
  [/(smok|alcohol|tobacco)/i, L('Do not smoke or drink alcohol.', 'धूम्रपान और शराब न करें।', 'ధూమపానం, మద్యం మానండి.', 'புகைபிடிக்கவும் மது அருந்தவும் வேண்டாம்.')],
  [/(plenty of|adequate|more|increase|oral)\s*(?:fluids?|water)|drink.*water|hydrat/i, L('Drink plenty of fluids.', 'खूब पानी और तरल पदार्थ पिएँ।', 'ఎక్కువగా నీరు, ద్రవాలు తాగండి.', 'நிறைய தண்ணீரும் திரவங்களும் குடியுங்கள்.')],
  [/(light|soft|bland|semi.?solid)\b[^.]{0,15}\b(diet|food)/i, L('Eat light, soft food.', 'हल्का, नरम खाना खाएँ।', 'తేలికైన, మెత్తని ఆహారం తినండి.', 'இலகுவான, மென்மையான உணவை உண்ணுங்கள்.')],
  [/(walk|exercise|physiotherapy)/i, L('Do light walking or exercise every day, as advised.', 'सलाह अनुसार रोज़ हल्की सैर या कसरत करें।', 'సూచించినట్లు రోజూ తేలికపాటి నడక లేదా వ్యాయామం చేయండి.', 'அறிவுறுத்தியபடி தினமும் லேசான நடை அல்லது உடற்பயிற்சி செய்யுங்கள்.')],
  [/\brest\b/i, L('Take rest.', 'आराम करें।', 'విశ్రాంతి తీసుకోండి.', 'ஓய்வு எடுங்கள்.')],
];
const FU_DAYS = { en: (n, u) => `Visit the doctor again after ${n} ${u}.`, hi: (n, u) => `${n} ${u} बाद डॉक्टर को फिर दिखाएँ।`, te: (n, u) => `${n} ${u} తర్వాత డాక్టర్‌ను మళ్లీ కలవండి.`, ta: (n, u) => `${n} ${u} கழித்து மருத்துவரை மீண்டும் பாருங்கள்.` };
const FU_ON = { en: (d) => `Visit the doctor on ${d}.`, hi: (d) => `${d} को डॉक्टर को दिखाएँ।`, te: (d) => `${d} న డాక్టర్‌ను కలవండి.`, ta: (d) => `${d} அன்று மருத்துவரைப் பாருங்கள்.` };
const UNITS = { day: L('days', 'दिन', 'రోజుల', 'நாட்கள்'), week: L('weeks', 'हफ़्ते', 'వారాల', 'வாரங்கள்'), month: L('months', 'महीने', 'నెలల', 'மாதங்கள்') };
function explainFollowUp(text, lang) {
  const m = text.match(/(\d+)\s*(day|week|month)s?/i);
  if (m) return FU_DAYS[lang](m[1], pick(UNITS[m[2].toLowerCase()], lang));
  const d = text.match(/\b(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})\b/);
  if (d) return FU_ON[lang](d[1]);
  return null;
}

/* ------------------------------------------------------------------ parsing helpers */
function normalize(text) {
  return String(text || '')
    .replace(/\r/g, '').replace(/^[\s|\\_~`.,;:!'"]+/gm, '').replace(/[\u2013\u2014\u2212]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ')
    .replace(/\b([10OolIi])\s*-\s*([10OolIi])\s*-\s*([10OolIi])\b/g, (_, a, b, c) => [a, b, c].map((x) => (/[Oo]/.test(x) ? '0' : /[lIi]/.test(x) ? '1' : x)).join('-'))
    .replace(/(\d)[Oo](?=\s*(?:mg|ml|mcg)\b)/g, '$10');
}
const FORM_RE = /^\s*(?:rx[:.\s]*)?(tab(?:lets?)?|t(?=\.)|cap(?:sules?)?|c(?=\.)|syp|syr(?:up)?|susp(?:ension)?|inj(?:ection)?|oint(?:ment)?|cream|gel|drops?)\b\.?\s*/i;
const NAME_RE = /^([A-Za-z][A-Za-z0-9-]{2,}(?:\s+(?:forte|plus|xr|sr|er|ds|duo|cv|d3|ls|kid|junior))?)/i;
const LIST_MARK = /^\s*(?:\(?\d{1,2}[).:]\s+|[-•*·►>]\s*)/;

function parseFreq(line) {
  const p = line.match(/(^|[^\d.\/])([0-4])\s*-\s*([0-4])\s*-\s*([0-4])(?!\d)/);
  if (p) {
    const slots = [['m', +p[2]], ['a', +p[3]], ['n', +p[4]]].filter(([, q]) => q > 0);
    if (slots.length) return { freq: 'PATTERN', pattern: `${p[2]}-${p[3]}-${p[4]}`, slots: slots.map(([s]) => s), qty: Math.max(...slots.map(([, q]) => q)), times: slots.map(([s]) => SLOT[s].time) };
  }
  const w = [['SOS', /\b(sos|prn|if needed|when needed|when required|as needed|as required)\b/i], ['QID', /\b(qid|q\.?i\.?d|four times)\b/i],
    ['TDS', /\b(tds|tid|t\.d\.s|thrice|three times|3 times)\b/i], ['BD', /\b(bd|bid|b\.d|twice|two times|2 times|morning and (?:night|evening))\b/i],
    ['HS', /\b(hs|h\.s|at bedtime|bedtime|at night|every night|each night|nightly|nocte)\b/i], ['EVE', /\b(every evening|each evening|in the evening|evening dose)\b/i], ['AM', /\b(every morning|each morning|early morning|morning dose|morning only|in the morning)\b/i], ['OD', /\b(od|qd|once|daily|every day|one time|1 time|mane)\b/i]];
  for (const [k, re] of w) if (re.test(line)) return { freq: k, times: FREQ[k].times };
  return null;
}
function parseFood(line) {
  if (/\bAC\b|before (?:food|meals?)|empty stomach/i.test(line)) return 'before';
  if (/\bPC\b|after (?:food|meals?)|post meals?/i.test(line)) return 'after';
  if (/with (?:food|meals?)/i.test(line)) return 'with';
  return null;
}
function parseDays(line) {
  let m = line.match(/\b(\d{1,3})\s*\/\s*7\b(?![\/.\-]\d)/); if (m) return +m[1];
  m = line.match(/(?:^|[^\d.])(\d{1,3})\s*(days?|d|weeks?|wks?|months?)\b/i);
  if (!m) return null;
  const u = m[2].toLowerCase();
  return u.startsWith('d') ? +m[1] : u.startsWith('w') ? +m[1] * 7 : +m[1] * 30;
}
function parseMedicineLine(raw) {
  const line = raw.replace(LIST_MARK, '');
  let form = null, name = null;
  const f = FORM_RE.exec(line);
  if (f) {
    const n = NAME_RE.exec(line.slice(f[0].length));
    if (n && !/^(for|take|the|and|with|after|before)$/i.test(n[1])) {
      const fk = f[1].toLowerCase();
      form = fk.startsWith('tab') || fk === 't' ? 'tablet' : fk.startsWith('cap') || fk === 'c' ? 'capsule' : /^(syp|syr|susp)/.test(fk) ? 'syrup' : fk.startsWith('inj') ? 'injection' : /^(oint|cream|gel)/.test(fk) ? 'ointment' : 'drops';
      name = n[1];
    }
  }
  const freq = parseFreq(line), food = parseFood(line), days = parseDays(line);
  const dose = (line.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|µg|ug|g|ml|iu|units?|sachets?|packets?)\b/i) || [])[0] || '';
  if (!name) {
    for (const [re] of DRUGS) {
      const m = re.exec(line);
      if (m && /\d\s*(mg|mcg|µg|ug|g|ml|iu)\b/i.test(line) && (freq || days) && m.index < 25) { name = m[0]; form = /sachet|packet/i.test(line) ? 'sachet' : /\b(syrup|syp|susp)\b/i.test(line) ? 'syrup' : null; break; }
    }
    if (!name) return { signals: { freq, food, days, dose } };
  }
  if (!dose && !(freq && drugInfo(name))) return { signals: { freq, food, days, dose } }; // a name alone is not enough
  return { med: { name: name.split(/\s+/).map((w, i) => (w.length <= 4 && w.toUpperCase() === w && w.length > 1 ? w : i ? w.toLowerCase() : cap(w))).join(' '), form, dose: dose.replace(/\s+/, ' '), freq: freq?.freq || null, pattern: freq?.pattern || null, slots: freq?.slots || null, qty: freq?.qty || 1, times: freq?.times || [], food, days } };
}

const HEADS = [
  ['diagnosis', /^(?:final |provisional |primary |principal |discharge )?(?:diagnosis|dx|impression)\b/i],
  ['advice', /^(?:advice|instructions?|discharge (?:advice|instructions)|advice on discharge|recommendations?|precautions?|diet|activity|care at home)\b/i],
  ['meds', /^(?:discharge |medicines? on discharge |treatment on discharge )?(?:medications?|medicines?|rx|treatment)\b/i],
  ['followup', /^(?:follow[\s-]?up|review|next (?:visit|review)|revisit)\b/i],
  ['other', /^(?:patient|name|age|sex|gender|uhid|ip no|mrn|date|doa|dod|admission|history|chief complaints?|presenting|hospital course|course in hospital|investigations?|procedure|operation|condition at discharge|examination|vitals|allergies|ward|consultant|doctor)\b/i],
];
function splitSections(lines) {
  const out = { diagnosis: [], advice: [], meds: [], followup: [] };
  let cur = null;
  for (const raw of lines) {
    const line = raw.replace(LIST_MARK, '').trim();
    const m1 = line.slice(0, 50).match(/:|\s[-–]\s/);
    const ci = m1 ? m1.index : -1;
    const hasColon = ci > 0;
    const sepLen = m1 ? m1[0].length : 1;
    const headText = hasColon ? line.slice(0, ci) : line;
    let head = null;
    for (const [k, re] of HEADS) {
      const m = re.exec(headText);
      if (!m) continue;
      if (hasColon) head = [k, line.slice(ci + sepLen).trim()];
      else if (k === 'followup') head = [k, line];
      else if (line.length <= 40 && headText.slice(m[0].length).trim().length <= 12) head = [k, ''];
      if (head) break;
    }
    if (head) { cur = out[head[0]] ? head[0] : null; if (cur && head[1]) out[cur].push(head[1]); continue; }
    if (cur && line) out[cur].push(line);
  }
  return out;
}

const DISCHARGE_KW = /discharge summary|date of discharge|discharged|date of admission|hospital course|final diagnosis|condition at discharge|advice on discharge|\bdoa\b|\bdod\b/gi;
const REPORT_KW = /reference range|bio\.? ref|test name|pathology|laborator|specimen|haematology|hematology|biochemistry|lipid profile|complete blood count|\bcbc\b|blood glucose|sample collected/gi;

/* ------------------------------------------------------------------ main entry: analyze */
export function analyzeDocument(rawText) {
  const text = normalize(rawText);
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const medicines = []; const medLines = new Set();
  let last = null;
  lines.forEach((line, i) => {
    const r = parseMedicineLine(line);
    if (r.med) { medicines.push(r.med); medLines.add(i); last = r.med; return; }
    const s = r.signals;
    const isHeading = HEADS.some(([, re]) => re.test(line.replace(LIST_MARK, '')));
    const continuation = LIST_MARK.test(line) || /^\s*\(?\d-\d-\d\)?\b/.test(line) || /\b(food|meals?|days?|weeks?|bedtime|night|morning|evening)\b/i.test(line);
    if (last && !isHeading && continuation && line.length < 90 && (s.freq || s.food || s.days) && !/\d+(?:\.\d+)?\s*(?:-|to)\s*\d/.test(line.replace(/\d\s*-\s*\d\s*-\s*\d/, ''))) {
      if (!last.freq && s.freq) { last.freq = s.freq.freq; last.pattern = s.freq.pattern || null; last.slots = s.freq.slots || null; last.qty = s.freq.qty || 1; last.times = s.freq.times; }
      if (!last.food && s.food) last.food = s.food;
      if (!last.days && s.days) last.days = s.days;
      if (!last.dose && s.dose) last.dose = s.dose;
      medLines.add(i);
    } else if (!s.freq && !s.food && !s.days) last = null;
  });
  const known = [], generic = [];
  lines.forEach((line, i) => { if (medLines.has(i)) return; const l = parseLabLine(line); if (l) (l.generic ? generic : known).push(l); });
  const reportKw = (text.match(REPORT_KW) || []).length;
  const labs = known.length >= 1 || reportKw ? [...known, ...(reportKw || known.length >= 2 ? generic : [])] : [];
  const sections = splitSections(lines);
  const dischargeKw = (text.match(DISCHARGE_KW) || []).length;
  const sc = { discharge: dischargeKw * 3 + (sections.advice.length ? 1 : 0), report: labs.length * 2 + reportKw * 2, prescription: medicines.length + (/\brx\b|℞|prescription/i.test(text) ? 2 : 0) };
  const docType = Math.max(sc.discharge, sc.report, sc.prescription) === 0 ? 'Unknown' : sc.discharge >= sc.report && sc.discharge >= sc.prescription && dischargeKw ? 'Discharge summary' : sc.report >= sc.prescription ? 'Medical report' : 'Prescription';

  const diagLines = sections.diagnosis;
  const adviceSet = new Set(sections.advice);
  const conditions = findConditions(diagLines.length ? diagLines : lines.filter((l) => !adviceSet.has(l.replace(LIST_MARK, '').trim())));
  const fuLine = sections.followup.join(' ') || (lines.find((l) => /follow[\s-]?up|review (?:after|on)/i.test(l)) || '');
  const adviceLines = sections.advice.flatMap((l) => l.split(/(?<=[.;])\s+/)).map((l) => l.trim()).filter((l) => l.length > 3);
  const details = {};
  const pn = text.match(/(?:patient\s*name|name)\s*[:\-]\s*([A-Za-z][A-Za-z .]{1,40}?)(?=\s{2,}|\s+(?:age|sex|gender|date|\d)|$|\n)/im); if (pn) details.patient = pn[1].trim();
  const ag = text.match(/\bage\s*[:\-\/]?\s*(\d{1,3})/i); if (ag) details.age = ag[1];
  const dt = text.match(/\bdate\b[^\n\d]{0,12}(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})/i) || text.match(/\b(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})\b/); if (dt) details.date = dt[1];
  const dr = text.match(/\b(dr\.?\s*[A-Z][A-Za-z.]+(?:\s+[A-Z][A-Za-z.]+)?)/); if (dr) details.doctor = dr[1].trim();
  return { docType, details, medicines, conditions, labs, diagnosis: diagLines, advice: adviceLines, followUp: fuLine || null, charCount: text.length };
}

/* ------------------------------------------------------------------ main entry: explain in a language */
export function describeMedicine(m, lang) {
  const base = `${m.form ? pick(FORM[m.form], lang) + ' ' : ''}${m.name}${m.dose ? ' ' + m.dose : ''}`;
  const qty = m.qty > 1 ? ' ' + pick(EACH, lang).replace('%n', m.qty) : '';
  let freq;
  if (m.freq === 'PATTERN') freq = m.slots.map((s) => pick(SLOT[s].t, lang)).join(AND[lang]);
  else if (m.freq) freq = pick(FREQ[m.freq].t, lang);
  else freq = pick(NOFREQ, lang);
  const food = m.food ? pick(FOOD[m.food], lang) : '';
  const days = m.days ? DAYS[lang](m.days) : '';
  const oral = !m.form || ['tablet', 'capsule', 'syrup', 'sachet'].includes(m.form);
  return { text: (oral ? TAKE : { [lang]: USE })[lang](base + qty, freq, food, days), purpose: pick(drugInfo(m.name), lang), missingFreq: !m.freq };
}

export function explainDocument(a, lang) {
  const l = ['en', 'hi', 'te', 'ta'].includes(lang) ? lang : 'en';
  const medicines = a.medicines.map((m) => ({ med: m, ...describeMedicine(m, l) }));
  const conditions = a.conditions.map((k) => ({ key: k, text: CONDITIONS[k][l] }));
  const labs = a.labs.map((x) => ({ ...x, about: x.about ? pick(x.about, l) : '', statusLabel: pick(LAB_STATUS[x.status], l), note: x.suspect ? pick(LAB_SUSPECT, l) : x.status === 'low' || x.status === 'high' ? pick(LAB_NOTE, l) : '' }));
  const advice = a.advice.map((original) => { const hs = ADVICE.filter(([re]) => re.test(original)).slice(0, 2); return { original, text: hs.length ? hs.map((h) => pick(h[1], l)).join(' ') : null }; });
  const fu = a.followUp ? { original: a.followUp, text: explainFollowUp(a.followUp, l) } : null;
  const speak = [...conditions.map((c) => c.text), ...medicines.flatMap((m) => [m.text, m.purpose]), ...labs.filter((x) => x.note).map((x) => `${x.name}: ${x.statusLabel}. ${x.note}`),
    ...advice.filter((x) => x.text).map((x) => x.text), fu?.text].filter(Boolean).join(' ');
  return { docType: a.docType, details: a.details, medicines, conditions, labs, diagnosis: a.diagnosis, advice, followUp: fu, speak };
}

/* ------------------------------------------------------------------ backward-compatible helpers (typed text, /api/translate) */
export const SAMPLE_RX = `Dx: Hypertension, Type 2 Diabetes Mellitus
Tab. Amlodipine 5 mg OD after food x 30 days
Tab. Metformin 500 mg BD after food x 30 days
Cap. Amoxicillin 500 mg TDS after food x 5 days
Tab. Paracetamol 650 mg SOS for fever`;
export function parsePrescription(text) { const a = analyzeDocument(text); return { medicines: a.medicines, conditions: a.conditions }; }
export function explain(parsed, lang) {
  const e = explainDocument({ docType: 'Prescription', details: {}, medicines: parsed.medicines, conditions: parsed.conditions, labs: [], diagnosis: [], advice: [], followUp: null }, lang);
  return { sentences: e.medicines.map((m) => ({ medicine: m.med, text: m.text })), conditions: e.conditions };
}

/** Everything the engine says in four languages, for clinical and language review (see /clinical-review). */
export const REVIEW = {
  drugs: DRUGS.map(([re, text]) => ({ pattern: re.source, text })),
  conditions: Object.entries(CONDITIONS).map(([key, text]) => ({ key, text })),
  advice: ADVICE.map(([re, text]) => ({ pattern: re.source, text })),
  labs: LABS.map(([key, , text]) => ({ key, text })),
  labStatus: [...Object.entries(LAB_STATUS).map(([key, text]) => ({ key: 'status: ' + key, text })), { key: 'note: abnormal value', text: LAB_NOTE }, { key: 'note: suspect value', text: LAB_SUSPECT }],
  labels: [...Object.entries(FREQ).map(([key, v]) => ({ key: 'frequency: ' + key, text: v.t })), ...Object.entries(SLOT).map(([key, v]) => ({ key: 'time of day: ' + key, text: v.t })),
    ...Object.entries(FOOD).map(([key, text]) => ({ key: 'food: ' + key, text })), ...Object.entries(FORM).map(([key, text]) => ({ key: 'form: ' + key, text })), { key: 'frequency missing', text: NOFREQ }],
};

export const freqFromText = (text) => parseFreq(String(text || ''));

/**
 * Builds the same analysis object as analyzeDocument() from a structured reading (from a vision AI).
 * Every medicine and lab test carries verified=true only if its name appears in the transcript,
 * so names the AI invented from nothing are flagged for the user to check.
 */
export function analysisFromStructured(obj, transcript = '') {
  const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const arr = (v) => (Array.isArray(v) ? v : []);
  const words = normalize(transcript).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const grounded = (name) => {
    const toks = name.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
    return toks.length > 0 && toks.every((tok) => words.includes(tok) || (tok.length >= 5 && words.some((w) => lev(w, tok) <= 1)));
  };
  const FORMS = { tablet: 'tablet', capsule: 'capsule', syrup: 'syrup', injection: 'injection', ointment: 'ointment', drops: 'drops', sachet: 'sachet' };
  const FOODS = { before: 'before', after: 'after', with: 'with' };
  const medicines = arr(obj?.medicines).slice(0, 25).map((m) => {
    const name = str(m?.name, 60).replace(/\s+/g, ' '); if (!name) return null;
    const f = parseFreq(str(m.frequency, 40));
    const days = Number.isInteger(m.days) && m.days > 0 && m.days < 400 ? m.days : null;
    return { name, form: FORMS[m.form] || null, dose: str(m.dose, 20), freq: f?.freq || null, pattern: f?.pattern || null, slots: f?.slots || null,
      qty: f?.qty || 1, times: f?.times || [], food: FOODS[m.food] || null, days, verified: grounded(name) };
  }).filter(Boolean);
  const labs = arr(obj?.labs).slice(0, 40).map((x) => {
    const name = str(x?.name, 80); if (!name) return null;
    const entry = LABS.find(([, re]) => re.test(name));
    const n = parseFloat(String(x.value ?? '').replace(/,/g, ''));
    const v = Number.isFinite(n) ? n : null;
    const rng = str(x.referenceRange, 40);
    const r1 = rng.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/); const r2 = rng.match(/^\s*(?:<|upto|up to|less than)\s*=?\s*(\d+(?:\.\d+)?)/i); const r3 = rng.match(/^\s*(?:>|more than)\s*=?\s*(\d+(?:\.\d+)?)/i);
    let lo = null, hi = null;
    if (r1) { lo = +r1[1]; hi = +r1[2]; } else if (r2) hi = +r2[1]; else if (r3) lo = +r3[1];
    const status = v == null ? 'unreadable' : lo != null && v < lo ? 'low' : hi != null && v > hi ? 'high' : lo != null || hi != null ? 'normal' : 'unknown';
    return { key: entry ? entry[0] : null, name, value: v, unit: str(x.unit, 15), range: rng, status, suspect: false, generic: !entry, about: entry ? entry[2] : null, verified: grounded(name) };
  }).filter(Boolean);
  const dx = arr(obj?.diagnosis).map((d) => str(d, 120)).filter(Boolean);
  const p = obj?.patient || {};
  const details = {};
  if (str(p.name, 60)) details.patient = str(p.name, 60);
  if (str(p.age, 4)) details.age = str(p.age, 4);
  if (str(p.date, 20)) details.date = str(p.date, 20);
  if (str(p.doctor, 60)) details.doctor = str(p.doctor, 60);
  const followUp = Number.isInteger(obj?.followUpDays) && obj.followUpDays > 0 ? `Review after ${obj.followUpDays} days.` : null;
  return {
    docType: ['Prescription', 'Discharge summary', 'Medical report'].includes(obj?.docType) ? obj.docType : 'Unknown',
    details, medicines, conditions: findConditions(dx), labs, diagnosis: dx,
    advice: arr(obj?.advice).map((a) => str(a, 240)).filter((a) => a.length > 3).slice(0, 15),
    followUp, charCount: String(transcript || '').length,
  };
}
