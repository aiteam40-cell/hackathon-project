import type { Category } from "./types";
import type { Lang } from "./i18n";

/** Localised text: English is required; other languages fall back to English. */
type L = Partial<Record<Lang, string>> & { en: string };
type LL = Partial<Record<Lang, string[]>> & { en: string[] };
export const pick = <T,>(v: Partial<Record<Lang, T>> & { en: T }, lang: Lang): T => v[lang] ?? v.en;

/** National helplines in India (all free). 112 is the single emergency number that routes to police, fire and ambulance. */
export const HELPLINES: { n: string; label: L; note?: L; tone: "crit" | "brand" | "warn" | "ok" }[] = [
  { n: "112", tone: "crit", label: { en: "All emergencies", hi: "सभी आपात स्थितियां" }, note: { en: "Police, fire and ambulance in one number", hi: "पुलिस, फायर और एम्बुलेंस एक नंबर पर" } },
  { n: "108", tone: "crit", label: { en: "Ambulance", hi: "एम्बुलेंस" } },
  { n: "100", tone: "brand", label: { en: "Police", hi: "पुलिस" } },
  { n: "101", tone: "warn", label: { en: "Fire", hi: "फायर ब्रिगेड" } },
  { n: "1091", tone: "brand", label: { en: "Women helpline", hi: "महिला हेल्पलाइन" } },
  { n: "1098", tone: "ok", label: { en: "Childline", hi: "चाइल्डलाइन" }, note: { en: "Children in danger or lost", hi: "खतरे में या खोए हुए बच्चे" } },
  { n: "1077", tone: "warn", label: { en: "Disaster control room", hi: "आपदा नियंत्रण कक्ष" }, note: { en: "District flood, storm and disaster help", hi: "ज़िला बाढ़, तूफ़ान और आपदा सहायता" } },
  { n: "102", tone: "ok", label: { en: "Ambulance for mother & child", hi: "माँ और बच्चे के लिए एम्बुलेंस" }, note: { en: "Available in many states", hi: "कई राज्यों में उपलब्ध" } },
  { n: "14416", tone: "ok", label: { en: "Mental health (Tele-MANAS)", hi: "मानसिक स्वास्थ्य (टेली-मानस)" } },
  { n: "14567", tone: "ok", label: { en: "Elder helpline", hi: "बुज़ुर्ग हेल्पलाइन" } },
  { n: "1930", tone: "brand", label: { en: "Cyber crime / fraud", hi: "साइबर अपराध / धोखाधड़ी" } },
];

export interface Guide { slug: string; category: Category; icon: string; color: string; call: string[]; title: L; when: L; steps: LL; dont: LL }

/** Short, conservative first steps. General guidance only — emergency services' instructions always take priority. */
export const GUIDES: Guide[] = [
  {
    slug: "cpr", category: "medical", icon: "HeartPulse", color: "#FF6B81", call: ["108", "112"],
    title: { en: "Someone collapsed or isn't breathing", hi: "कोई गिर गया है या सांस नहीं ले रहा" },
    when: { en: "Unresponsive person, cardiac arrest", hi: "बेहोश व्यक्ति, दिल का दौरा" },
    steps: {
      en: ["Make sure the area is safe. Tap their shoulders and shout to see if they respond.", "Call 108 or 112 — or ask someone nearby to — and put the phone on speaker.", "If they are not breathing normally, start CPR: push hard and fast in the centre of the chest, about 5 cm deep, 100–120 times a minute.", "Let the chest rise fully after each push. Keep going until help arrives or they start breathing.", "If a defibrillator (AED) is available, switch it on and follow its spoken instructions."],
      hi: ["जगह सुरक्षित है, यह देखें। कंधे थपथपाकर ज़ोर से पुकारें कि वे जवाब देते हैं या नहीं।", "108 या 112 पर कॉल करें — या पास के किसी व्यक्ति से करवाएं — और फ़ोन स्पीकर पर रखें।", "अगर वे सामान्य रूप से सांस नहीं ले रहे, तो CPR शुरू करें: छाती के बीच में ज़ोर से और तेज़ी से दबाएं, लगभग 5 सेमी गहरा, एक मिनट में 100–120 बार।", "हर दबाव के बाद छाती को पूरा ऊपर आने दें। मदद आने तक या सांस लौटने तक जारी रखें।", "अगर डिफ़िब्रिलेटर (AED) उपलब्ध है, तो उसे चालू करें और उसकी आवाज़ वाले निर्देश मानें।"],
    },
    dont: { en: ["Don't give food or water.", "Don't leave them alone."], hi: ["खाना या पानी न दें।", "उन्हें अकेला न छोड़ें।"] },
  },
  {
    slug: "accident", category: "accident", icon: "CarFront", color: "#fbbf24", call: ["108", "112"],
    title: { en: "Road accident", hi: "सड़क दुर्घटना" },
    when: { en: "Crash, someone hit by a vehicle", hi: "टक्कर, वाहन से टकराना" },
    steps: {
      en: ["Keep yourself safe: stop well away, switch on hazard lights and watch the traffic.", "Call 108 or 112 and say exactly where you are — road name or a landmark.", "Don't move injured people unless there is fire or another immediate danger. Neck and spine injuries are common.", "Press firmly on heavy bleeding with a clean cloth.", "Keep the person warm, talk to them calmly, and keep onlookers back."],
      hi: ["खुद को सुरक्षित रखें: दूर रुकें, हैज़र्ड लाइट चालू करें और ट्रैफ़िक पर नज़र रखें।", "108 या 112 पर कॉल करें और ठीक-ठीक जगह बताएं — सड़क का नाम या कोई पहचान।", "आग या किसी तुरंत ख़तरे के बिना घायलों को न हिलाएं। गर्दन और रीढ़ की चोट आम है।", "ज़्यादा खून बहने पर साफ़ कपड़े से ज़ोर से दबाएं।", "व्यक्ति को गर्म रखें, शांति से बात करें, और भीड़ को दूर रखें।"],
    },
    dont: { en: ["Don't remove a rider's helmet.", "Don't give them anything to eat or drink."], hi: ["सवार का हेलमेट न उतारें।", "खाने-पीने को कुछ न दें।"] },
  },
  {
    slug: "fire", category: "fire", icon: "Flame", color: "#FF8A3D", call: ["101", "112"],
    title: { en: "Fire", hi: "आग" },
    when: { en: "Fire or heavy smoke in a building", hi: "इमारत में आग या घना धुआं" },
    steps: {
      en: ["Alert everyone and get out. Don't stop for belongings.", "Stay low under smoke and cover your nose and mouth with a cloth.", "Feel doors with the back of your hand before opening. If hot, use another way out.", "Use the stairs, never the lift.", "Once outside, call 101 or 112 and stay out. Tell firefighters if anyone is still inside.", "If your clothes catch fire: stop, drop to the ground and roll."],
      hi: ["सबको सचेत करें और बाहर निकलें। सामान के लिए न रुकें।", "धुएं के नीचे झुककर चलें और नाक-मुंह कपड़े से ढकें।", "दरवाज़ा खोलने से पहले हाथ के पिछले हिस्से से छूकर देखें। गर्म हो तो दूसरा रास्ता लें।", "सीढ़ियों का इस्तेमाल करें, लिफ़्ट का कभी नहीं।", "बाहर पहुंचकर 101 या 112 पर कॉल करें और बाहर ही रहें। अंदर कोई फंसा हो तो दमकल को बताएं।", "कपड़ों में आग लगे तो: रुकें, ज़मीन पर लेटें और लुढ़कें।"],
    },
    dont: { en: ["Don't go back inside.", "Don't throw water on electrical or oil fires."], hi: ["वापस अंदर न जाएं।", "बिजली या तेल की आग पर पानी न डालें।"] },
  },
  {
    slug: "flood", category: "flood", icon: "Waves", color: "#38bdf8", call: ["112", "1077"],
    title: { en: "Flooding", hi: "बाढ़" },
    when: { en: "Rising water, waterlogging", hi: "बढ़ता पानी, जलभराव" },
    steps: {
      en: ["Move to higher ground or an upper floor now.", "If it is safe, switch off electricity and gas at the main.", "Don't walk or drive through moving water — even knee-deep water can sweep you off your feet.", "Stay away from electric poles and fallen wires.", "Keep your phone charged and drink only boiled or bottled water."],
      hi: ["अभी ऊंची जगह या ऊपरी मंज़िल पर जाएं।", "सुरक्षित हो तो मेन स्विच से बिजली और गैस बंद करें।", "बहते पानी में न चलें, न गाड़ी चलाएं — घुटने तक का पानी भी आपको बहा सकता है।", "बिजली के खंभों और गिरे तारों से दूर रहें।", "फ़ोन चार्ज रखें और सिर्फ़ उबला या बोतल वाला पानी पिएं।"],
    },
    dont: { en: ["Don't touch electrical equipment while wet.", "Don't let children play in flood water."], hi: ["गीले हाथों से बिजली के उपकरण न छुएं।", "बच्चों को बाढ़ के पानी में न खेलने दें।"] },
  },
  {
    slug: "earthquake", category: "disaster", icon: "Mountain", color: "#A78BFA", call: ["112", "1077"],
    title: { en: "Earthquake or building collapse", hi: "भूकंप या इमारत गिरना" },
    when: { en: "Shaking, cracks, collapse", hi: "कंपन, दरारें, ढहना" },
    steps: {
      en: ["Drop, cover and hold on: get under a sturdy table and hold it.", "Stay away from windows, glass and tall furniture.", "If you are outside, move to open ground away from buildings, trees and wires.", "When the shaking stops, leave carefully and expect aftershocks.", "If you smell gas, don't use flames or switches — get out and report it."],
      hi: ["झुकें, ढकें और पकड़ें: किसी मज़बूत मेज़ के नीचे जाकर उसे पकड़ लें।", "खिड़कियों, कांच और ऊंचे फ़र्नीचर से दूर रहें।", "बाहर हों तो इमारतों, पेड़ों और तारों से दूर खुली जगह पर जाएं।", "कंपन रुकने पर सावधानी से निकलें और बाद के झटकों के लिए तैयार रहें।", "गैस की गंध आए तो आग या स्विच का इस्तेमाल न करें — बाहर निकलकर सूचना दें।"],
    },
    dont: { en: ["Don't run outside while it is shaking.", "Don't use lifts."], hi: ["कंपन के दौरान बाहर न भागें।", "लिफ़्ट का इस्तेमाल न करें।"] },
  },
  {
    slug: "missing", category: "missing", icon: "UserSearch", color: "#2DD4BF", call: ["112", "1098"],
    title: { en: "Missing person or lost child", hi: "लापता व्यक्ति या खोया बच्चा" },
    when: { en: "Someone can't be found", hi: "कोई मिल नहीं रहा" },
    steps: {
      en: ["Search the immediate area and tell nearby staff, shops and security.", "Note their age, height, what they were wearing, and find a recent photo.", "Call 112 right away — you don't need to wait 24 hours.", "For a child, also call Childline on 1098.", "Stay at the last place they were seen, or leave someone there."],
      hi: ["आसपास तुरंत खोजें और पास के कर्मचारियों, दुकानों और सुरक्षा को बताएं।", "उम्र, कद, पहने हुए कपड़े नोट करें और हाल की फ़ोटो ढूंढें।", "तुरंत 112 पर कॉल करें — 24 घंटे इंतज़ार की ज़रूरत नहीं।", "बच्चे के लिए चाइल्डलाइन 1098 पर भी कॉल करें।", "जहां आख़िरी बार देखा गया वहीं रहें, या किसी को वहां छोड़ें।"],
    },
    dont: { en: ["Don't post their home address publicly."], hi: ["उनका घर का पता सार्वजनिक रूप से पोस्ट न करें।"] },
  },
  {
    slug: "safety", category: "crime", icon: "ShieldAlert", color: "#E879F9", call: ["112", "1091"],
    title: { en: "You feel unsafe", hi: "आप असुरक्षित महसूस कर रहे हैं" },
    when: { en: "Threat, harassment, crime in progress", hi: "धमकी, उत्पीड़न, हो रहा अपराध" },
    steps: {
      en: ["Get to a safe, well-lit public place if you can.", "Call 112. Women can also call 1091.", "If you can't talk safely, use Sentinel's silent SOS to send your location without speaking.", "Don't confront anyone — your safety comes first.", "Only when safe, note details such as a vehicle number or what people looked like."],
      hi: ["हो सके तो किसी सुरक्षित, रोशनी वाली सार्वजनिक जगह पर जाएं।", "112 पर कॉल करें। महिलाएं 1091 पर भी कॉल कर सकती हैं।", "अगर सुरक्षित रूप से बात नहीं कर सकते, तो Sentinel के साइलेंट SOS से बिना बोले अपनी लोकेशन भेजें।", "किसी से न उलझें — आपकी सुरक्षा सबसे पहले है।", "सुरक्षित होने पर ही गाड़ी का नंबर या लोगों का हुलिया नोट करें।"],
    },
    dont: { en: ["Don't share your live location publicly on social media."], hi: ["अपनी लाइव लोकेशन सोशल मीडिया पर सार्वजनिक न करें।"] },
  },
];

export const guideFor = (c?: string) => GUIDES.find((g) => g.category === c);
