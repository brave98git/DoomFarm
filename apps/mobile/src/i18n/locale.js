import {extraPhrases} from "./languages";
export const langNames = ["English", "हिन्दी", "मराठी"];
const phrases = {
  Dashboard: ["डैशबोर्ड", "डॅशबोर्ड"],
  Farmers: ["किसान", "शेतकरी"],
  "Farm & crops": ["खेत और फसल", "शेत आणि पिके"],
  Equipment: ["उपकरण", "उपकरणे"],
  "Rental marketplace": ["किराया बाज़ार", "भाडे बाजार"],
  Bookings: ["बुकिंग", "बुकिंग"],
  "Government schemes": ["सरकारी योजनाएँ", "शासकीय योजना"],
  Reports: ["रिपोर्ट", "अहवाल"],
  Notifications: ["सूचनाएँ", "सूचना"],
  Profile: ["प्रोफ़ाइल", "प्रोफाइल"],
  "Admin panel": ["प्रशासन", "प्रशासन"],
  "Help & support": ["सहायता", "मदत"],
  "Farm overview": ["खेती का अवलोकन", "शेतीचा आढावा"],
  Workspace: ["कार्यक्षेत्र", "कार्यक्षेत्र"],
  Management: ["प्रबंधन", "व्यवस्थापन"],
  Insights: ["विश्लेषण", "विश्लेषण"],
  "Sample data": ["नमूना डेटा", "नमुना माहिती"],
  Overview: ["अवलोकन", "आढावा"],
  "Quick actions": ["त्वरित कार्य", "जलद कृती"],
  "Add farmer": ["किसान जोड़ें", "शेतकरी जोडा"],
  "Add equipment": ["उपकरण जोड़ें", "उपकरण जोडा"],
  "New booking": ["नई बुकिंग", "नवीन बुकिंग"],
  "Explore schemes": ["योजनाएँ देखें", "योजना पहा"],
  "Financial overview": ["वित्तीय अवलोकन", "आर्थिक आढावा"],
  "Recent bookings": ["हाल की बुकिंग", "अलीकडील बुकिंग"],
  "Total farmers": ["कुल किसान", "एकूण शेतकरी"],
  "Total equipment": ["कुल उपकरण", "एकूण उपकरणे"],
  "Active bookings": ["सक्रिय बुकिंग", "सक्रिय बुकिंग"],
  "Total revenue": ["कुल आय", "एकूण उत्पन्न"],
  Income: ["आय", "उत्पन्न"],
  Expense: ["खर्च", "खर्च"],
  Expenses: ["खर्च", "खर्च"],
  Save: ["सहेजें", "जतन करा"],
  Cancel: ["रद्द करें", "रद्द करा"],
  Edit: ["बदलें", "संपादित करा"],
  Search: ["खोजें", "शोधा"],
  "View all": ["सभी देखें", "सर्व पहा"],
  Transactions: ["लेनदेन", "व्यवहार"],
  Applications: ["आवेदन", "अर्ज"],
  Language: ["भाषा", "भाषा"],
  "Sign in": ["लॉग इन", "लॉग इन"],
  "Sign out": ["लॉग आउट", "लॉग आउट"],
  Available: ["उपलब्ध", "उपलब्ध"],
  Requested: ["अनुरोधित", "विनंती"],
  Approved: ["स्वीकृत", "मंजूर"],
  Active: ["सक्रिय", "सक्रिय"],
  Completed: ["पूर्ण", "पूर्ण"],
  Cancelled: ["रद्द", "रद्द"],
  Overdue: ["अतिदेय", "थकीत"],
  Administrator: ["प्रशासक", "प्रशासक"],
  Farmer: ["किसान", "शेतकरी"],
  "Equipment owner": ["उपकरण मालिक", "उपकरण मालक"],
  "Rental operator": ["किराया संचालक", "भाडे संचालक"],
  "Full name": ["पूरा नाम", "पूर्ण नाव"],
  "Phone number": ["फ़ोन नंबर", "फोन क्रमांक"],
  Village: ["गाँव", "गाव"],
  District: ["ज़िला", "जिल्हा"],
  Address: ["पता", "पत्ता"],
  State: ["राज्य", "राज्य"],
  Crop: ["फसल", "पीक"],
  Season: ["मौसम", "हंगाम"],
  Date: ["दिनांक", "दिनांक"],
  "Record payment": ["भुगतान दर्ज करें", "देयक नोंदवा"],
  "Create record": ["रिकॉर्ड बनाएँ", "नोंद तयार करा"],
  "View reports": ["रिपोर्ट देखें", "अहवाल पहा"],
  "Farm dashboard": ["कृषि डैशबोर्ड", "शेती डॅशबोर्ड"],
  "Welcome back, Rajesh": ["स्वागत है, राजेश", "स्वागत आहे, राजेश"],
  "6 months": ["6 महीने", "६ महिने"],
  "3 months": ["3 महीने", "३ महिने"],
  "This month": ["इस महीने", "या महिन्यात"],
  "All time": ["सभी समय", "सर्व काळ"],
  "Farmer records": ["किसान रिकॉर्ड", "शेतकरी नोंदी"],
  "Equipment inventory": ["उपकरण भंडार", "उपकरण सूची"],
  "Register a farmer": ["किसान दर्ज करें", "शेतकरी नोंदणी"],
  "Update your inventory": ["उपकरण दर्ज करें", "उपकरणे नोंदवा"],
  "Schedule a rental": ["किराया बुक करें", "भाडे नोंदवा"],
  "Find farmer benefits": ["लाभ देखें", "लाभ पहा"],
  "Your farm at a glance": ["आपके खेत की एक झलक", "तुमच्या शेतीचा आढावा"],
  "Farm workspace": ["कृषि कार्यक्षेत्र", "शेती कार्यक्षेत्र"],
};
export function translate(s, lang) {
  if (!lang || typeof s !== "string") return s;
  const direct = (phrases[s] || extraPhrases[s])?.[lang - 1];
  if (direct) return direct;
  if (s.startsWith("Welcome back, "))
    return (lang === 1 ? "स्वागत है, " : "स्वागत आहे, ") + s.slice(14);
  if (s.startsWith("Search ")) {
    const page = {
      farmers: "Farmers",
      equipment: "Equipment",
      "rental marketplace": "Rental marketplace",
      "government schemes": "Government schemes",
      "farm & crops": "Farm & crops",
      bookings: "Bookings",
      transactions: "Transactions",
    }[s.slice(7)];
    return (
      translate(page || s.slice(7), lang) + " " + translate("Search", lang)
    );
  }
  if (/^\d+ available to rent$/.test(s))
    return s.split(" ")[0] + " " + translate("Available rentals", lang);
  if (/^\d+ records$/.test(s))
    return s.split(" ")[0] + (lang === 1 ? " रिकॉर्ड" : " नोंदी");
  return s;
}
