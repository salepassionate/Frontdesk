// "Start from a template" on the campaign form: warm, non-pushy messages in both
// languages. {name} is replaced with the buyer's first name when it is sent.

export type CampaignTemplate = { id: string; label: string; name: string; text_en: string; text_am: string };

export const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
  {
    id: 'new_arrival', label: 'New arrival', name: 'New arrival',
    text_en: "Hi {name}! 🌸 Something new just arrived at our shop, and I thought of you. Would you like to know what it smells like? Reply here and I'll help you choose.",
    text_am: 'ሰላም {name}! 🌸 አዲስ ሽቶ ሱቃችን ገብቷል፤ እርስዎን አስታወስኩ። ምን ዓይነት መዓዛ እንዳለው ልንገርዎት? እዚህ ይመልሱልኝ፣ ለመምረጥ እረዳዎታለሁ።',
  },
  {
    id: 'back_in_stock', label: 'Back in stock', name: 'Back in stock',
    text_en: "Good news, {name}! A favourite is back in stock. If you've been waiting for it, I can set one aside for you. Reply here and I'll help you choose.",
    text_am: 'መልካም ዜና {name}! ተወዳጁ ሽቶ እንደገና ገብቷል። ሲጠብቁት ከነበረ አንድ ላስቀምጥልዎ እችላለሁ። እዚህ ይመልሱልኝ፣ ለመምረጥ እረዳዎታለሁ።',
  },
  {
    id: 'enkutatash', label: 'Ethiopian New Year', name: 'Enkutatash greetings',
    text_en: "Happy Ethiopian New Year, {name}! 🌼 Melkam Addis Amet! May the new year bring you joy and good health. If you're looking for a gift for someone special, or for yourself, reply here and I'll help you choose.",
    text_am: 'እንኳን ለአዲሱ ዓመት በሰላም አደረሰዎ {name}! 🌼 መልካም አዲስ ዓመት! አዲሱ ዓመት የደስታና የጤና ይሁንልዎ። ለሚወዱት ሰው ወይም ለራስዎ ስጦታ ቢፈልጉ፣ እዚህ ይመልሱልኝ፣ ለመምረጥ እረዳዎታለሁ።',
  },
  {
    id: 'meskel', label: 'Meskel', name: 'Meskel greetings',
    text_en: "Happy Meskel, {name}! 🔥 Wishing you and your family a bright and blessed holiday. If you'd like a fresh scent for the celebrations, reply here and I'll help you choose.",
    text_am: 'እንኳን ለመስቀል በዓል በሰላም አደረሰዎ {name}! 🔥 ለእርስዎና ለቤተሰብዎ የብርሃንና የበረከት በዓል ይሁን። ለበዓሉ አዲስ መዓዛ ቢፈልጉ፣ እዚህ ይመልሱልኝ፣ ለመምረጥ እረዳዎታለሁ።',
  },
  {
    id: 'genna', label: 'Genna (Christmas)', name: 'Genna greetings',
    text_en: "Merry Christmas, {name}! 🎄 Melkam Genna! Wishing you a warm holiday with the people you love. Looking for a gift that's easy to love? Reply here and I'll help you choose.",
    text_am: 'እንኳን ለገና በዓል በሰላም አደረሰዎ {name}! 🎄 መልካም ገና! ከሚወዷቸው ጋር ሞቅ ያለ በዓል ይሁንልዎ። ለስጦታ የሚሆን ሽቶ ቢፈልጉ፣ እዚህ ይመልሱልኝ፣ ለመምረጥ እረዳዎታለሁ።',
  },
  {
    id: 'timket', label: 'Timket', name: 'Timket greetings',
    text_en: "Happy Timket, {name}! 💧 Wishing you a joyful and blessed holiday. If you'd like something special to wear for the celebrations, reply here and I'll help you choose.",
    text_am: 'እንኳን ለጥምቀት በዓል በሰላም አደረሰዎ {name}! 💧 የደስታና የበረከት በዓል ይሁንልዎ። ለበዓሉ የሚሆን ልዩ መዓዛ ቢፈልጉ፣ እዚህ ይመልሱልኝ፣ ለመምረጥ እረዳዎታለሁ።',
  },
  {
    id: 'valentines', label: "Valentine's Day", name: "Valentine's Day",
    text_en: "Hi {name}! 💝 Valentine's Day is coming. A perfume is a gift they'll remember every time they wear it. Tell me a little about them: reply here and I'll help you choose.",
    text_am: 'ሰላም {name}! 💝 የፍቅረኞች ቀን እየደረሰ ነው። ሽቶ በለበሱት ቁጥር የሚያስታውሱት ስጦታ ነው። ስለሚወዱት ሰው ትንሽ ይንገሩኝ፤ እዚህ ይመልሱልኝ፣ ለመምረጥ እረዳዎታለሁ።',
  },
  {
    id: 'fasika', label: 'Fasika (Easter)', name: 'Fasika greetings',
    text_en: "Happy Easter, {name}! 🌷 Melkam Fasika! Wishing you and your family a joyful holiday. If you're shopping for the holiday or a gift, reply here and I'll help you choose.",
    text_am: 'እንኳን ለብርሃነ ትንሣኤው በሰላም አደረሰዎ {name}! 🌷 መልካም ፋሲካ! ለእርስዎና ለቤተሰብዎ የደስታ በዓል ይሁን። ለበዓሉ ወይም ለስጦታ ሽቶ ቢፈልጉ፣ እዚህ ይመልሱልኝ፣ ለመምረጥ እረዳዎታለሁ።',
  },
  {
    id: 'eid', label: 'Eid', name: 'Eid greetings',
    text_en: "Eid Mubarak, {name}! 🌙 Wishing you and your loved ones peace and joy. If you'd like a beautiful scent for the celebration or as a gift, reply here and I'll help you choose.",
    text_am: 'ኢድ ሙባረክ {name}! 🌙 እንኳን ለበዓሉ በሰላም አደረሰዎ። ለእርስዎና ለሚወዷቸው ሰላምና ደስታ ይሁን። ለበዓሉ ወይም ለስጦታ የሚሆን ውብ መዓዛ ቢፈልጉ፣ እዚህ ይመልሱልኝ፣ ለመምረጥ እረዳዎታለሁ።',
  },
];
