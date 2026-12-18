// Tepki: sözün duygusu (gülme, sevgi, üzüntü, şaşkınlık…) hayvanın bedenine yansır. Yalnız sahibin GERÇEK sözünden
// okunur (sahte hareket yok); hiçbir şey kazandırmaz, yalnız görünür. Kaynaklar: emoji, sohbet ifadelerinin adları
// (Twitch «LUL», 7TV/BTTV «KEKW» yazı olarak gelse de), YouTube kısa adları («:face-purple-crying:»), Türkçe ve İngilizce
// sözcükler, «sjsjsj» gibi klavye kahkahası.

import { sade } from "./metin";

export type Tepki = "gul" | "kalp" | "uzgun" | "vay" | "ates" | "alkis" | "muzik" | "selam" | "uyku" | "kizgin";

const EMOJI: Record<string, Tepki> = {};
const ekle = (t: Tepki, liste: string) => {
  for (const e of Array.from(liste)) EMOJI[e] = t;
};
ekle("gul", "😂🤣😆😹😁😄😅");
ekle("kalp", "❤♥💕💖💗💓💞💘💝😍🥰😘🫶💜💙💚💛🧡🤍🖤🩷");
ekle("uzgun", "😢😭🥲😞😔☹🙁💔🥺");
ekle("vay", "😮😱🤯😲😳🙀😯");
ekle("ates", "🔥💯");
ekle("alkis", "👏🙌🏆🎉🥳");
ekle("muzik", "🎵🎶🎧💃🕺🎸🎤");
ekle("selam", "👋🖐");
ekle("uyku", "😴🥱💤");
ekle("kizgin", "😡🤬😠💢😤");

/** sade() sonrası tam sözcükler. */
const SOZCUK: Record<string, Tepki> = {};
const sozcuk = (t: Tepki, liste: string) => {
  for (const s of liste.split(" ")) SOZCUK[s] = t;
};
sozcuk("gul", "lul lulw kekw kekl omegalul icant lmao lmfao lol rofl xd xdd xddd pepelaugh kahkaha jaja jajaja laughing");
sozcuk("kalp", "kalp kalpler seviyorum seviyoruz love ily askim heart hearts peepolove");
sozcuk("uzgun", "sadge sad biblethump pepehands feelsbadman cry crying uzgun uzuldum agliyorum yazik frowning");
sozcuk("vay", "pog pogu poggers pogchamp poggies wow woah omg oha vay wutface monkas inanilmaz");
sozcuk("ates", "fire efsane lit alev");
sozcuk("alkis", "gg ggwp ggs clap clapping bravo helal tebrikler tebrik alkis");
sozcuk("muzik", "catjam ratjam vibe vibing jam dance dancing muzik sarki pepejam jamming");
sozcuk("selam", "selam selamlar merhaba merhabalar sa slm sea selamun hi hello hey heyguys hola hg hosgeldin hosgeldiniz gunaydin waving");
sozcuk("uyku", "residentsleeper uykum uyku sleepy sleep yatiyorum sleeping");
sozcuk("kizgin", "swiftrage madge rage angry kizgin sinirlendim");

/** sade() sonrası metnin içinde aranan söz öbekleri. */
const OBEK: [string, Tepki][] = [
  ["iyi aksamlar", "selam"],
  ["hos geldin", "selam"],
  ["iyi geceler", "uyku"],
];

/** Twitch ifade adlarının sonu (önü küçük harfli kanal öneki: «peepoLove», «xqcL»). Büyük-küçük harf duyarlı. */
const SONEK: [RegExp, Tepki][] = [
  [/(?:LUL|LOL|Lol|Laugh|LAUGH|Haha|KEKW|Kek|Lmao|Giggle)$/, "gul"],
  [/(?:Love|Heart|Hearts|Luv|Hug|Kiss|Blush)$/, "kalp"],
  [/(?:Sad|Cry|Cries|Crying|Tears|Sadge)$/, "uzgun"],
  [/(?:Pog|POG|Wow|WOW|Shock|Shook|OMG|Omg|Gasp|Hype|HYPE)$/, "vay"],
  [/(?:Fire|Lit|Flame)$/, "ates"],
  [/(?:Clap|GG|Gg|Win)$/, "alkis"],
  [/(?:Jam|JAM|Dance|Vibe|Music|Sing)$/, "muzik"],
  [/(?:Wave|Hi|Hey|Hello|Bye)$/, "selam"],
  [/(?:Sleep|Sleepy|Zzz|Tired|Yawn)$/, "uyku"],
  [/(?:Rage|RAGE|Mad|Angry|Madge)$/, "kizgin"],
];
const IFADE_BICIMI = /^[a-z][a-z0-9]{1,15}[A-Z][A-Za-z0-9]*$/;

/**
 * Klavye kahkahası: «hahaha», «sjsjsj», «ajsjsjs», «skdjfks», «xdd». Klavye çifti en az iki kez geçmeli: sessizsiz
 * kısaltmalar («tşkler», «kdşm») kahkaha sayılmasın.
 */
function kahkahaMi(s: string): boolean {
  if (/^a?(?:ha){2,}h?$|^a?(?:he){2,}h?$|^(?:hi){3,}$|^x+d+$/.test(s)) return true;
  if (s.length < 5) return false;
  const sesli = (s.match(/[aeiou]/g) ?? []).length;
  return sesli / s.length <= 0.2 && (s.match(/sj|js|jd|dj|sk|ks|kd|dk|jk|kj|sd|ds/g) ?? []).length >= 2;
}

/** Sözün duygusu: en çok geçen; eşitse ilk görülen. Yoksa null. */
export function tepkiBul(metin: string): Tepki | null {
  const sira: Tepki[] = [];
  const sadeMetin = sade(metin);
  for (const [o, t] of OBEK) if (sadeMetin.includes(o)) sira.push(t);
  for (const ham of metin.split(/\s+/u)) {
    if (!ham) continue;
    if (ham.includes("<3")) sira.push("kalp");
    if (/^[:;]'?-?\(+$/.test(ham)) sira.push("uzgun");
    for (const h of Array.from(ham)) {
      const t = EMOJI[h];
      if (t) sira.push(t);
    }
    const harf = ham.replace(/[^\p{L}\p{N}]/gu, "");
    if (IFADE_BICIMI.test(harf)) {
      const s = SONEK.find(([d]) => d.test(harf));
      if (s) sira.push(s[1]);
      else if (/^[a-z0-9]{2,}L$/.test(harf)) sira.push("kalp");
    }
    for (const s of sade(ham).split(/[^a-z0-9]+/)) {
      if (!s) continue;
      const t = SOZCUK[s] ?? (/^z{3,}$/.test(s) ? "uyku" : /^va+y+$|^o+h+a+$|^wo+w+$/.test(s) ? "vay" : kahkahaMi(s) ? "gul" : undefined);
      if (t) sira.push(t);
    }
  }
  if (!sira.length) return null;
  const sayi = new Map<Tepki, number>();
  for (const t of sira) sayi.set(t, (sayi.get(t) ?? 0) + 1);
  let en: Tepki = sira[0];
  for (const t of sira) if ((sayi.get(t) ?? 0) > (sayi.get(en) ?? 0)) en = t;
  return en;
}

/** «gg» geçiyor mu (alkışta «GG!» yazısı). */
export const ggMi = (metin: string) => /(?:^|[^\p{L}\p{N}])gg(?:wp|s)?(?:$|[^\p{L}\p{N}])/iu.test(metin);
