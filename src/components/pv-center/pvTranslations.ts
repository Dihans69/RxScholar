import type { PVLanguage } from '../../types/pharmacovigilanceCenter';

export interface PatientFormStrings {
  heading: string;
  subtitle: string;
  patientInfo: string;
  codedIdLabel: string;
  codedIdHint: string;
  ageLabel: string;
  sexLabel: string;
  medicineLabel: string;
  medicinePlaceholder: string;
  doseLabel: string;
  reactionLabel: string;
  reactionPlaceholder: string;
  onsetLabel: string;
  stoppedMedicine: string;
  outcomeLabel: string;
  severityLabel: string;
  seriousnessLabel: string;
  storyLabel: string;
  storyPlaceholder: string;
  consentLabel: string;
  privacyLabel: string;
  saveDraft: string;
  preview: string;
  submit: string;
  emergencyHeading: string;
  unsubmittedNotice: string;
  addMedicine: string;
  addReaction: string;
  languageLabel: string;
}

export const PATIENT_FORM_TRANSLATIONS: Record<PVLanguage, PatientFormStrings> = {
  en: {
    heading: 'Report a Suspected Medicine Side Effect',
    subtitle: 'Simple, confidential form for patients, consumers, and caregivers. No medical jargon required.',
    patientInfo: '1. About the Person Who Took the Medicine',
    codedIdLabel: 'Pseudonymous Initials / Code (avoid full name)',
    codedIdHint: 'Example: P-01 or R.K.',
    ageLabel: 'Age (years)',
    sexLabel: 'Sex',
    medicineLabel: 'Suspected Medicine Name',
    medicinePlaceholder: 'e.g., Amoxicillin, Paracetamol, or brand name',
    doseLabel: 'Strength / Dose taken',
    reactionLabel: 'What side effect or reaction happened?',
    reactionPlaceholder: 'e.g., skin rash, dizziness, stomach upset',
    onsetLabel: 'When did it start?',
    stoppedMedicine: 'Did the symptoms improve after stopping?',
    outcomeLabel: 'Current condition',
    severityLabel: 'How uncomfortable was it? (Clinical severity)',
    seriousnessLabel: 'Did any serious event happen? (Select all that apply)',
    storyLabel: 'Tell us briefly what happened (optional)',
    storyPlaceholder: 'Describe when you took the medicine, other medicines taken, and any doctor advice received.',
    consentLabel: 'I confirm this report is made in good faith for RxScholar documentation and understand it is not automatically sent to PvPI or a regulator.',
    privacyLabel: 'I have read the privacy notice and avoided unnecessary full patient names or national ID numbers.',
    saveDraft: 'Save Draft',
    preview: 'Preview Report',
    submit: 'Save Report in RxScholar',
    emergencyHeading: 'Emergency Warning',
    unsubmittedNotice: 'Your report has been saved in RxScholar. It has not yet been submitted to PvPI or another regulatory authority.',
    addMedicine: '+ Add Another Medicine',
    addReaction: '+ Add Another Side Effect',
    languageLabel: 'Language',
  },
  hi: {
    heading: 'संदिग्ध दवा के दुष्प्रभाव की रिपोर्ट करें',
    subtitle: 'मरीजों, उपभोक्ताओं और देखभाल करने वालों के लिए सरल और गोपनीय फ़ॉर्म।',
    patientInfo: '1. दवा लेने वाले व्यक्ति की जानकारी',
    codedIdLabel: 'सांकेतिक नाम / कोड (पूरा नाम न लिखें)',
    codedIdHint: 'उदाहरण: P-01 या R.K.',
    ageLabel: 'आयु (वर्ष)',
    sexLabel: 'लिंग',
    medicineLabel: 'संदिग्ध दवा का नाम',
    medicinePlaceholder: 'जैसे: पैरासिटामोल, एमोक्सिसिलिन',
    doseLabel: 'दवा की मात्रा / डोज़',
    reactionLabel: 'कौन सा दुष्प्रभाव या प्रतिक्रिया हुई?',
    reactionPlaceholder: 'जैसे: त्वचा पर चकत्ते, चक्कर आना, पेट दर्द',
    onsetLabel: 'यह कब शुरू हुआ?',
    stoppedMedicine: 'क्या दवा बंद करने के बाद लक्षण बेहतर हुए?',
    outcomeLabel: 'वर्तमान स्थिति',
    severityLabel: 'तकलीफ कितनी गंभीर थी? (नैदानिक तीव्रता)',
    seriousnessLabel: 'क्या कोई गंभीर स्थिति हुई? (लागू विकल्प चुनें)',
    storyLabel: 'संक्षेप में बताएं क्या हुआ (वैकल्पिक)',
    storyPlaceholder: 'दवा कब ली, अन्य कौन सी दवाएँ ले रहे थे, और डॉक्टर से क्या सलाह मिली।',
    consentLabel: 'मैं पुष्टि करता/करती हूँ कि यह रिपोर्ट सद्भावना में RxScholar में दर्ज की जा रही है और यह स्वतः PvPI या नियामक एजेंसी को नहीं भेजी जाती।',
    privacyLabel: 'मैंने गोपनीयता सूचना पढ़ ली है और अनावश्यक पूरा नाम या पहचान संख्या नहीं दी है।',
    saveDraft: 'ड्राफ्ट सहेजें',
    preview: 'रिपोर्ट पूर्वावलोकन',
    submit: 'RxScholar में रिपोर्ट सहेजें',
    emergencyHeading: 'आपातकालीन चेतावनी (भारत: 112 / 108)',
    unsubmittedNotice: 'आपकी रिपोर्ट RxScholar में सहेजी गई है। इसे अभी PvPI या किसी अन्य नियामक प्राधिकरण को सबमिट नहीं किया गया है।',
    addMedicine: '+ एक और दवा जोड़ें',
    addReaction: '+ एक और दुष्प्रभाव जोड़ें',
    languageLabel: 'भाषा',
  },
  bn: {
    heading: 'সন্দেহভাজন ওষুধের পার্শ্বপ্রতিক্রিয়া রিপোর্ট করুন',
    subtitle: 'রোগী, সাধারণ মানুষ ও যত্নকারীদের জন্য সহজ ও গোপনীয় ফর্ম।',
    patientInfo: '১. যিনি ওষুধ খেয়েছেন তাঁর তথ্য',
    codedIdLabel: 'সংক্ষিপ্ত কোড / আদ্যক্ষর (পূর্ণ নাম এড়িয়ে চলুন)',
    codedIdHint: 'উদাহরণ: P-01 বা R.K.',
    ageLabel: 'বয়স (বছর)',
    sexLabel: 'লিঙ্গ',
    medicineLabel: 'সন্দেহভাজন ওষুধের নাম',
    medicinePlaceholder: 'যেমন: প্যারাসিটামল, অ্যামোক্সিসিলিন',
    doseLabel: 'ওষুধের মাত্রা / ডোজ',
    reactionLabel: 'কী ধরনের পার্শ্বপ্রতিক্রিয়া হয়েছে?',
    reactionPlaceholder: 'যেমন: ত্বকে র‍্যাশ, মাথা ঘোরা, পেটের সমস্যা',
    onsetLabel: 'কবে শুরু হয়েছিল?',
    stoppedMedicine: 'ওষুধ বন্ধ করার পর কি উপসর্গ কমেছে?',
    outcomeLabel: 'বর্তমান অবস্থা',
    severityLabel: 'অস্বস্তি কতটা বেশি ছিল? (তীব্রতা)',
    seriousnessLabel: 'কোনো গুরুতর ঘটনা ঘটেছে কি? (প্রযোজ্য সবগুলো বেছে নিন)',
    storyLabel: 'সংক্ষেপে কী ঘটেছে লিখুন (ঐচ্ছিক)',
    storyPlaceholder: 'কখন ওষুধ নিয়েছিলেন, অন্য কোনো ওষুধ চলছিল কি না এবং ডাক্তারের পরামর্শ।',
    consentLabel: 'আমি নিশ্চিত করছি যে এই রিপোর্টটি সদিচ্ছায় RxScholar-এ সংরক্ষিত হচ্ছে এবং এটি স্বয়ংক্রিয়ভাবে PvPI বা কোনো নিয়ন্ত্রক সংস্থায় পাঠানো হয় না।',
    privacyLabel: 'আমি গোপনীয়তা বিজ্ঞপ্তি পড়েছি এবং অপ্রয়োজনীয় পূর্ণ নাম বা জাতীয় পরিচয়পত্র নম্বর দিইনি।',
    saveDraft: 'খসড়া সংরক্ষণ করুন',
    preview: 'রিপোর্ট প্রিভিউ',
    submit: 'RxScholar-এ রিপোর্ট সংরক্ষণ করুন',
    emergencyHeading: 'জরুরি সতর্কবার্তা (ভারত: 112 / 108)',
    unsubmittedNotice: 'আপনার রিপোর্ট RxScholar-এ সংরক্ষিত হয়েছে। এটি এখনও PvPI বা অন্য কোনো নিয়ন্ত্রক সংস্থায় জমা দেওয়া হয়নি।',
    addMedicine: '+ আরেকটি ওষুধ যোগ করুন',
    addReaction: '+ আরেকটি পার্শ্বপ্রতিক্রিয়া যোগ করুন',
    languageLabel: 'ভাষা',
  },
};

export const LANGUAGE_LABELS: Record<PVLanguage, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  bn: 'বাংলা (Bengali)',
};
