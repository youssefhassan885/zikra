import { ikb } from './tg.js';
export const CONTACT_PHOTO = 'https://adhkar-bot-rose.vercel.app/dev.jpg';
export const CONTACT_RE = /(مين\s*(صاحب|اللي\s*(عمل|صنع|طور|برمج)|عمل|صنع|طور|برمج|المطور|مطور)|صاحب\s*(ال)?بوت|مطور\s*(ال)?بوت|المطور|عن\s*يوسف|يوسف\s*حسن|تواصل|اتواصل|who\s*(made|built|created|owns|is\s*the\s*(dev|owner|creator))|developer|owner\s*of|contact)/i;
export const CONTACT_LINKS = { tg: 'https://t.me/Jozef_hassan', ch: 'https://t.me/cs16163', yt: 'https://www.youtube.com/@youssef_hassan196' };
export function contactView(lang) {
  const ar = lang === 'ar';
  const txt = ar
    ? '📞 <b>تواصل مع المطوّر</b>\n\n👤 <b>المهندس يوسف حسن</b>\n🎓 طالب حاسبات وذكاء اصطناعي في جامعة الأزهر، وصانع محتوى برمجة\n\n✉️ تيليجرام: @Jozef_hassan\n📢 قناتي على تيليجرام: https://t.me/cs16163\n▶️ يوتيوب: https://www.youtube.com/@youssef_hassan196\n\n﴿وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ﴾\n\nبوت الأذكار صدقة جارية، ادعيلنا بظهر الغيب 🤍'
    : '📞 <b>Contact the developer</b>\n\n👤 <b>Eng. Youssef Hassan</b>\n🎓 Computer & AI student at Al-Azhar University, programming content creator\n\n✉️ Telegram: @Jozef_hassan\n📢 Telegram channel: https://t.me/cs16163\n▶️ YouTube: https://www.youtube.com/@youssef_hassan196\n\n﴿وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ﴾\n\nThis bot is a sadaqah jariyah, please remember us in your duas 🤍';
  return [txt, ikb([
    [[ar ? '✉️ تيليجرام' : '✉️ Telegram', null, CONTACT_LINKS.tg], [ar ? '📢 القناة' : '📢 Channel', null, CONTACT_LINKS.ch]],
    [[ar ? '▶️ يوتيوب' : '▶️ YouTube', null, CONTACT_LINKS.yt]],
    [[ar ? '🏠' : '🏠', 'home']],
  ])];
}
