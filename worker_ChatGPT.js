const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const AI_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";
const FALLBACK_MODEL = "@cf/zai-org/glm-4.7-flash";
const VISION_MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";
const LLAMA_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const EVENT_SOURCES = [
  "https://kingshot.wiki/events/",
  "https://kingshotwiki.com/events/",
  "https://ks-toolkit.com/data/events/",
  "https://kingshotmastery.com/events",
  "https://kingshot.net/events",
  "https://kingshotwin.com/events/",
  "https://www.kingshotcommand.com/events",
];

const EVENT_ARABIC_NAMES = {
  "blizzard-brawl":"معركة العاصفة الثلجية",
  "kingdom-of-power-duel-of-the-elites":"مبارزة النخبة",
  "governor-duel":"مبارزة الحكام",
  "swordland-summit-league":"دوري قمة أرض السيوف",
  "finders-fortune":"حظ الباحث",
  "fantasy-theater":"مسرح الخيال",
  "brew-workshop":"ورشة التخمير",
  "kvk":"مملكة القوة",
  "alliance-championship":"بطولة التحالف",
  "swordland-showdown":"مواجهة أرض السيوف",
  "viking-vengeance":"انتقام الفايكنج",
  "tri-alliance-clash":"صدام التحالفات الثلاثة",
  "alliance-brawl":"مواجهة التحالف",
  "sanctuary-battle":"معركة الملاذ",
  "flamedragon-tyrant":"طاغية التنين الناري",
  "outpost-battle":"معركة المخفر",
  "all-out":"حدث القتال الشامل",
  "bear-hunt":"صيد الدب",
  "eternitys-reach":"مدى الأبدية",
  "mystic-trial":"الاختبار الغامض",
  "mystic-divination":"العرافة الغامضة",
  "kingdom-transfer":"انتقال المملكة",
  "merchant-empire":"إمبراطورية التجار",
  "cesares-fury":"غضب سيزار",
  "forsaken-temple":"المعبد المهجور",
  "fishing-tournament":"بطولة الصيد",
  "treasure-raiders":"غزاة الكنوز",
  "buccaneer-bounty":"مكافأة القراصنة",
  "champagne-fair":"معرض الشمبانيا",
  "strongest-governor":"أقوى حاكم",
  "golden-glaives":"السيوف الذهبية",
  "windward-voyage":"رحلة الرياح",
  "voyage-of-light":"رحلة النور",
  "call-of-the-sovereign":"نداء الحاكم",
  "beast-whisperer":"مروّض الوحوش",
  "defeat-nearby-beasts":"هزيمة الوحوش القريبة",
  "champions-way":"طريق الأبطال",
  "grow-your-heroes":"تطوير أبطالك",
  "hero-roulette":"عجلة الأبطال",
  "officer-project":"مشروع الضابط",
  "football-fiesta":"مهرجان كرة القدم",
  "armament-competition":"منافسة التسليح",
  "hall-of-heroes":"قاعة الأبطال",
  "stand-of-arms":"ميدان السلاح",
  "steel-edge":"حد الفولاذ"
};

const EVENT_NAME_ALIASES = {
  "governor-duel": [
    "مبارزة الحاكم",
    "مبارزة الحكام",
    "مبارزة الحكّام",
  ],
  "defeat-nearby-beasts": [
    "هزيمة الوحوش القريبة",
    "هزيمة الوحوش",
    "الوحوش القريبة",
    "قتل الوحوش القريبة",
    "صيد الوحوش القريبة",
  ],
};

const SOURCE_TIMEOUT_MS = 12000;
const AI_TIMEOUT_MS = 30000;
const MAX_SOURCE_TEXT = 48000;
const MAX_AI_INPUT = 26000;
const MAX_AI_TOKENS = 4000;
const ANALYSIS_ENGINE_VERSION = "source-grounded-points-v18.31-alliance-brawl-cpu-stage-diagnostics";
const MAX_VISION_IMAGES_PER_EVENT = 3;
const MAX_VISION_IMAGE_BYTES = 4 * 1024 * 1024;
const VISION_IMAGE_TIMEOUT_MS = 10000;
const VISION_AI_TIMEOUT_MS = 22000;
const MAX_EVENT_ANALYSIS_TOKENS = 4000;
const MAX_ANALYSIS_CHUNK_CHARS = 16000;

const INFO_ARRAY_KEYS = [
  "tasks",
  "pointRules",
  "rewards",
  "staminaInformation",
  "tips",
  "strategies",
];

const LEGACY_ARRAY_KEYS = [
  "tasks",
  "pointRules",
  "milestones",
  "milestoneRewards",
  "rankingRewards",
  "staminaInformation",
  "tips",
  "conflicts",
  "missingInformation",
  "generalNotes",
];

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=UTF-8",
    },
  });
}

function normalizeEventName(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/ـ/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[\s\u200f\u200e]+/g, " ")
    .trim()
    .toLowerCase();
}

function findKnownArabicAlias(value) {
  const normalized = normalizeEventName(value);

  for (const slug of new Set([
    ...Object.keys(EVENT_ARABIC_NAMES),
    ...Object.keys(EVENT_NAME_ALIASES),
  ])) {
    const aliases = [
      EVENT_ARABIC_NAMES[slug] || "",
      ...(EVENT_NAME_ALIASES[slug] || []),
    ].filter(Boolean);
    for (const alias of aliases) {
      if (normalizeEventName(alias) === normalized) {
        return { slug, alias };
      }
    }
  }

  return null;
}

function getArabicEventName(slug) {
  const key = canonicalizeEventSlug(slug);
  return EVENT_ARABIC_NAMES[key] ||
    EVENT_NAME_ALIASES[key]?.[0] ||
    nameFromSlug(key);
}

function decodeHtmlEntities(value) {
  const namedEntities = {
    "&amp;": "&",
    "&nbsp;": " ",
    "&quot;": '"',
    "&apos;": "'",
    "&#39;": "'",
    "&lt;": "<",
    "&gt;": ">",
    "&#038;": "&",
    "&rsquo;": "’",
    "&lsquo;": "‘",
    "&rdquo;": "”",
    "&ldquo;": "“",
    "&ndash;": "–",
    "&mdash;": "—",
  };

  return String(value || "")
    .replace(/&#(\d+);/g, (match, number) => {
      try {
        return String.fromCodePoint(Number(number));
      } catch {
        return match;
      }
    })
    .replace(/&#x([0-9a-f]+);/gi, (match, number) => {
      try {
        return String.fromCodePoint(parseInt(number, 16));
      } catch {
        return match;
      }
    })
    .replace(/&[a-zA-Z0-9#]+;/g, entity =>
      namedEntities[entity] || entity
    );
}

function nameFromSlug(slug) {
  return decodeHtmlEntities(
    String(slug || "")
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  ).replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

const EVENT_SLUG_ALIASES = {
  "kingdom-of-power": "kvk",
  "kingdom-of-power-event": "kvk",
  "kingdom-of-power-guide": "kvk",
  "kingdom-of-power-kvk": "kvk",
  "kingdom-vs-kingdom": "kvk",
  "bear-trap": "bear-hunt",
  "bear-trap-event": "bear-hunt",
  "bear-hunt-event": "bear-hunt",
  "all-out-kill-event": "all-out",
  "champions-way-event": "champions-way",
  "kingdom-transfer-event": "kingdom-transfer",
  "strongest-governor-event": "strongest-governor",
};

function canonicalizeEventSlug(value) {
  const slug = String(value || "").trim().toLowerCase();
  return EVENT_SLUG_ALIASES[slug] || slug;
}


const HELP_CENTER_EVENT_SECTIONS=new Set(["viking-vengeance","alliance-championship","castle-battle","cesares-fury","buccaneer-bounty","call-of-the-sovereign","mystic-divination","champagne-fair","fishing-tournament","alliance-brawl","merchant-empire","kingdom-of-power","kingdom-feast-2025","tri-alliance-clash","halloween-party-2025","thanksgiving-events-2025","mystic-trial","flamedragon-tyrant","treasure-raiders","swordland-summit-league","oasis-island","blizzard-brawl","fantasy-theater","kingdom-of-power-duel-of-the-elites","alchemy-junction","brew-workshop","finders-fortune"]);
const MOBALYST_EVENT_GUIDES={"viking-vengeance":["Viking Vengeance","viking-vengeance"],"alliance-championship":["Alliance Championship","alliance-championship"],"events-guide":["Tri-Alliance Clash","tri-alliance-clash"],"swordland-summit-league":["Swordland Summit League","swordland-summit-league"],"swordland-showdown":["Swordland Showdown","swordland-showdown"],"kvk":["Kingdom of Power (KvK)","kvk"],"strongest-governor":["Strongest Governor","strongest-governor"],"castle-battle":["Castle Battle","castle-battle"],"mystic-trial":["Mystic Trial","mystic-trial"],"blizzard-brawl":["Blizzard Brawl","blizzard-brawl"],"bear-hunt":["Bear Hunt","bear-hunt"]};
const KINGSHOT_GUIDE_EVENT_PAGES={"brew-workshop-kingshot":["Brew Workshop","brew-workshop"],"kingshot-fantasy-theater-event-guide":["Fantasy Theater","fantasy-theater"],"kingshot-blizzard-brawl-guide":["Blizzard Brawl","blizzard-brawl"],"kingshot-swordland-summit-league":["Swordland Summit League","swordland-summit-league"],"kingshot-windward-voyage-guide":["Windward Voyage","windward-voyage"],"kingshot-easter-event-guide":["Easter Event","easter-event"],"kingshot-flamedragon-tyrant-guide":["Flamedragon Tyrant","flamedragon-tyrant"],"kingshot-bear-event-guide-2026":["Bear Hunt","bear-hunt"],"kingdom-of-romance-kingshot-guide":["Kingdom of Romance","kingdom-of-romance"],"kingshot-forsaken-temple-guide":["Forsaken Temple","forsaken-temple"],"kingshot-mystic-divination-event-guide":["Mystic Divination","mystic-divination"],"mystic-trial-event":["Mystic Trial","mystic-trial"],"kingshot-mystical-trial":["Mystic Trial","mystic-trial"],"kingshot-swordland-showdown":["Swordland Showdown","swordland-showdown"],"kingshot-castle-battle":["Castle Battle","castle-battle"],"tri-alliance-clash-kingshot":["Tri-Alliance Clash","tri-alliance-clash"],"kingshot-kvk-event":["Kingdom of Power (KvK)","kvk"],"kingshot-champagne-fair-event":["Champagne Fair","champagne-fair"],"kingshort-bear-hunt-rally-host-heroes":["Bear Hunt","bear-hunt"],"bear-trap-kingshot":["Bear Hunt","bear-hunt"],"kingshot-alliance-brawl":["Alliance Brawl","alliance-brawl"],"kingshot_champion_way_guide":["Champion's Way","champions-way"],"kingshot-fishing-event-guide":["Fishing Tournament","fishing-tournament"],"fishing-event-kingshot":["Fishing Tournament","fishing-tournament"],"kingshot-strongest-governor":["Strongest Governor","strongest-governor"],"kingshot_viking_vengeance_guide":["Viking Vengeance","viking-vengeance"]};
const ALMANACH_EVENT_SLUGS={"bear-hunt":"bear-hunt","mystic-trial":"mystic-trial","viking-vengeance":"viking-vengeance","swordland-showdown":"swordland-showdown","eternitys-reach":"eternitys-reach","tri-alliance-clash":"tri-alliance-clash","alliance-championship":"alliance-championship","kingdom-of-power-guide":"kvk"};
function extractHelpCenterEventSections(html,source){
 const out=[],seen=new Set(),re=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(String(html||"")))!==null){const a=(m[1]||"").match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);if(!a)continue;
  try{const u=new URL(a[1]||a[2]||a[3],source);if(!/centurygames\.helpshift\.com$/i.test(u.hostname))continue;
   const p=u.pathname.match(/\/section\/\d+-([^/]+)\/?$/i);if(!p)continue;const slug=p[1].toLowerCase();
   if(!HELP_CENTER_EVENT_SECTIONS.has(slug)||seen.has(slug))continue;seen.add(slug);u.search="";u.hash="";
   out.push({name:htmlToText(m[2])||nameFromSlug(slug),slug,url:u.href,source,sourcePages:[{sourceName:"Century Games Help Center",sourceUrl:u.href}]});
  }catch{}}
 return out;
}
function extractMobalystEventCatalog(html,source){
 const out=[],seen=new Set(),re=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(String(html||"")))!==null){const a=(m[1]||"").match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);if(!a)continue;
  try{const u=new URL(a[1]||a[2]||a[3],source);if(u.hostname!=="mobalyst.com")continue;
   const p=u.pathname.match(/^\/kingshot\/guides\/([^/]+)\/?$/i);if(!p)continue;const guide=MOBALYST_EVENT_GUIDES[p[1].toLowerCase()];if(!guide)continue;
   u.search="";u.hash="";const url=u.href;
   const targets=p[1].toLowerCase()==="events-guide"?[["tri-alliance-clash","Tri-Alliance Clash"],["eternitys-reach","Eternity's Reach"],["governor-duel","Governor Duel"]]:[[guide[1],guide[0]]];
   for(const [slug,name] of targets){const key=slug+"|"+url;if(seen.has(key))continue;seen.add(key);out.push({name,slug,url,source,sourcePages:[{sourceName:"Mobalyst",sourceUrl:url}]});}
  }catch{}}
 return out;
}
function extractKingshotGuideCatalog(html,source){
 const out=[],seen=new Set(),re=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(String(html||"")))!==null){const a=(m[1]||"").match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);if(!a)continue;
  try{const u=new URL(a[1]||a[2]||a[3],source);if(u.hostname!=="www.kingshotguide.org")continue;
   const p=u.pathname.match(/^\/guide\/([^/]+)\/?$/i);if(!p)continue;const item=KINGSHOT_GUIDE_EVENT_PAGES[p[1]];if(!item)continue;
   u.search="";u.hash="";const key=item[1]+"|"+u.href;if(seen.has(key))continue;seen.add(key);
   out.push({name:item[0],slug:item[1],url:u.href,source,sourcePages:[{sourceName:"Kingshot Guide",sourceUrl:u.href}]});
  }catch{}}
 return out;
}
function extractAlmanachEventCatalog(html,source){
 const out=[],seen=new Set(),re=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(String(html||"")))!==null){const a=(m[1]||"").match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);if(!a)continue;
  try{const u=new URL(a[1]||a[2]||a[3],source);if(u.hostname!=="kingshotalmanach.com")continue;
   const p=u.pathname.match(/^\/events\/([^/]+)\/?$/i)||u.pathname.match(/^\/([^/]+)\/?$/i);if(!p)continue;
   const slug=ALMANACH_EVENT_SLUGS[p[1].toLowerCase()];if(!slug)continue;
   u.search="";u.hash="";const key=slug+"|"+u.href;if(seen.has(key))continue;seen.add(key);
   out.push({name:htmlToText(m[2])||nameFromSlug(slug),slug,url:u.href,source,sourcePages:[{sourceName:"Kingshot Almanach",sourceUrl:u.href}]});
  }catch{}}
 return out;
}

const KINGSHOTPRO_EVENT_NAMES = {
  "blizzard brawl":"Blizzard Brawl",
  "duel of the elites":"Duel of the Elites",
  "governor duel":"Governor Duel",
  "swordland summit league":"Swordland Summit League",
  "finder s fortune":"Finder's Fortune",
  "fantasy theater":"Fantasy Theater",
  "brew workshop":"Brew Workshop",
  "kingdom of power kvk svs":"Kingdom of Power",
  "alliance championship":"Alliance Championship",
  "swordland showdown":"Swordland Showdown",
  "viking vengeance":"Viking Vengeance",
  "tri alliance clash":"Tri-Alliance Clash",
  "alliance brawl":"Alliance Brawl",
  "sanctuary battle":"Sanctuary Battle",
  "flamedragon tyrant":"Flamedragon Tyrant",
  "outpost battle":"Outpost Battle",
  "all out":"All Out",
  "bear trap bear hunt":"Bear Hunt",
  "eternity s reach":"Eternity's Reach",
  "mystic trial":"Mystic Trial",
  "mystic divination":"Mystic Divination",
  "kingdom transfer":"Kingdom Transfer",
  "merchant empire":"Merchant Empire",
  "cesares fury":"Cesares Fury",
  "forsaken temple":"Forsaken Temple",
  "fishing tournament":"Fishing Tournament",
  "treasure raiders":"Treasure Raiders",
  "buccaneer bounty":"Buccaneer Bounty",
  "champagne fair":"Champagne Fair",
  "strongest governor":"Strongest Governor",
  "golden glaives":"Golden Glaives",
  "windward voyage":"Windward Voyage",
  "voyage of light":"Voyage of Light",
  "call of the sovereign":"Call of the Sovereign",
  "beast whisperer":"Beast Whisperer",
  "defeat nearby beasts":"Defeat Nearby Beasts",
  "champion s way":"Champion's Way",
  "grow your heroes":"Grow Your Heroes",
  "hero roulette":"Hero Roulette",
  "officer project":"Officer Project",
  "football fiesta":"Football Fiesta",
  "armament competition":"Armament Competition",
  "hall of heroes":"Hall of Heroes",
  "stand of arms":"Stand of Arms",
  "steel edge":"Steel Edge"
};

const KINGSHOTPRO_EVENT_SLUGS = {
  "blizzard brawl":"blizzard-brawl",
  "duel of the elites":"kingdom-of-power-duel-of-the-elites",
  "governor duel":"governor-duel",
  "swordland summit league":"swordland-summit-league",
  "finder s fortune":"finders-fortune",
  "fantasy theater":"fantasy-theater",
  "brew workshop":"brew-workshop",
  "kingdom of power kvk svs":"kvk",
  "alliance championship":"alliance-championship",
  "swordland showdown":"swordland-showdown",
  "viking vengeance":"viking-vengeance",
  "tri alliance clash":"tri-alliance-clash",
  "alliance brawl":"alliance-brawl",
  "sanctuary battle":"sanctuary-battle",
  "flamedragon tyrant":"flamedragon-tyrant",
  "outpost battle":"outpost-battle",
  "all out":"all-out",
  "bear trap bear hunt":"bear-hunt",
  "eternity s reach":"eternitys-reach",
  "mystic trial":"mystic-trial",
  "mystic divination":"mystic-divination",
  "kingdom transfer":"kingdom-transfer",
  "merchant empire":"merchant-empire",
  "cesares fury":"cesares-fury",
  "forsaken temple":"forsaken-temple",
  "fishing tournament":"fishing-tournament",
  "treasure raiders":"treasure-raiders",
  "buccaneer bounty":"buccaneer-bounty",
  "champagne fair":"champagne-fair",
  "strongest governor":"strongest-governor",
  "golden glaives":"golden-glaives",
  "windward voyage":"windward-voyage",
  "voyage of light":"voyage-of-light",
  "call of the sovereign":"call-of-the-sovereign",
  "beast whisperer":"beast-whisperer",
  "defeat nearby beasts":"defeat-nearby-beasts",
  "champion s way":"champions-way",
  "grow your heroes":"grow-your-heroes",
  "hero roulette":"hero-roulette",
  "officer project":"officer-project",
  "football fiesta":"football-fiesta",
  "armament competition":"armament-competition",
  "hall of heroes":"hall-of-heroes",
  "stand of arms":"stand-of-arms",
  "steel edge":"steel-edge"
};

function extractKingshotProEventCatalog(html,source){
 const out=[],seen=new Set(),sectionRe=/<h([2-4])\b[^>]*>([\s\S]*?)<\/h\1>([\s\S]*?)(?=<h[2-4]\b|$)/gi;
 let match;
 while((match=sectionRe.exec(String(html||"")))!==null){
  const name=htmlToText(match[2]).replace(/^[^\p{L}\p{N}]+/u,"").trim();
  const key=normalizeTextForComparison(name).replace(/[^a-z0-9]+/g," ").trim();
  const slug=KINGSHOTPRO_EVENT_SLUGS[key];
  if(!slug)continue;
  const linkRe=/<a\b([^>]*)>/gi;let link,guideUrl="";
  while((link=linkRe.exec(match[3]))!==null){
   const href=(link[1]||"").match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
   if(!href)continue;
   try{
    const u=new URL(href[1]||href[2]||href[3],source);
    if(u.hostname!=="kingshotpro.com"||u.pathname==="/events-guide.html")continue;
    if(!/guide|\/guides\//i.test(u.pathname))continue;
    u.hash="";u.search="";guideUrl=u.href;break;
   }catch{}
  }
  if(!guideUrl||seen.has(slug+"|"+guideUrl))continue;
  seen.add(slug+"|"+guideUrl);
  out.push({name:KINGSHOTPRO_EVENT_NAMES[key]||nameFromSlug(slug),slug,url:guideUrl,source,sourcePages:[{sourceName:"KingshotPro",sourceUrl:guideUrl}]});
 }
 return out;
}
function extractHelpCenterFaqLinks(html,sectionUrl){
 const out=[],seen=new Set(),re=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(String(html||"")))!==null){const a=(m[1]||"").match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);if(!a)continue;
  try{const u=new URL(a[1]||a[2]||a[3],sectionUrl);if(!/centurygames\.helpshift\.com$/i.test(u.hostname)||!/^\/hc\/en\/140-kingshot\/faq\/\d+-[^/]+\/?$/i.test(u.pathname))continue;
   u.search="";u.hash="";if(!seen.has(u.href)){seen.add(u.href);out.push(u.href);}
  }catch{}}
 return out;
}
function extractPageDate(html){
 const source=String(html||""),patterns=[
 /<meta[^>]+(?:property|name)=["'](?:article:modified_time|og:updated_time|dateModified|date-modified|last-modified)["'][^>]+content=["']([^"']+)["']/i,
 /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:article:modified_time|og:updated_time|dateModified|date-modified|last-modified)["']/i,
 /<meta[^>]+(?:property|name)=["'](?:article:published_time|datePublished|date|publish-date)["'][^>]+content=["']([^"']+)["']/i,
 /<time[^>]+datetime=["']([^"']+)["']/i,
 /(?:last updated|updated on|last checked|published on)[:\s]+([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{4}-\d{2}-\d{2})/i
 ];
 for(const re of patterns){const m=source.match(re);if(m&&m[1])return decodeHtmlEntities(m[1]).trim();}return "";
}

function extractEventLinks(html, source) {
  const events = [];
  const seenUrls = new Set();
  const anchorPattern = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = anchorPattern.exec(String(html || ""))) !== null) {
    const attributes = match[1] || "";
    const innerHtml = match[2] || "";
    const hrefMatch = attributes.match(
      /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
    );

    if (!hrefMatch) continue;

    const href = hrefMatch[1] || hrefMatch[2] || hrefMatch[3];

    try {
      const pageUrl = new URL(href, source);
      const pathMatch = pageUrl.pathname.match(
        /^\/(?:events|data\/events)\/([^/]+)\/?$/i
      );

      if (!pathMatch) continue;

      const slug = pathMatch[1];
      if (!slug || slug.toLowerCase() === "events") continue;

      pageUrl.hash = "";
      pageUrl.search = "";

      const finalUrl = pageUrl.href;
      if (seenUrls.has(finalUrl)) continue;
      seenUrls.add(finalUrl);

      const titleMatch = attributes.match(
        /\b(?:title|aria-label)\s*=\s*(?:"([^"]*)"|'([^']*)')/i
      );

      const attributeTitle = titleMatch
        ? decodeHtmlEntities(titleMatch[1] || titleMatch[2] || "").trim()
        : "";
      const anchorText = htmlToText(innerHtml);
      const isKingshotCommand = /(^|\.)kingshotcommand\.com$/i.test(pageUrl.hostname);
      const commandHeading = innerHtml.match(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i);
      const title = attributeTitle || (
        isKingshotCommand
          ? (commandHeading ? htmlToText(commandHeading[1]) : nameFromSlug(slug))
          : (anchorText || nameFromSlug(slug))
      );

      events.push({
        name: title,
        slug,
        url: finalUrl,
        source,
        sourcePages: [{ sourceName: source, sourceUrl: finalUrl }],
      });
    } catch {
      continue;
    }
  }

  return events;
}

async function withTimeout(promise, timeoutMs, label) {
  let timer;

  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`${label} timed out after ${timeoutMs}ms`)),
          timeoutMs
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWithTimeout(pageUrl, timeoutMs = SOURCE_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(pageUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; KingshotEventStudio/1.0)",
        "Accept": "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });
  } finally {
    clearTimeout(timer);
  }
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const values = Array.from(items || []);
  const results = new Array(values.length);
  let nextIndex = 0;
  const workerCount = Math.min(values.length, Math.max(1, Math.floor(Number(concurrency) || 1)));
  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= values.length) return;
      results[index] = await mapper(values[index], index);
    }
  }));
  return results;
}

async function fetchEventCatalog() {
  const sourceResults=await mapWithConcurrency(EVENT_SOURCES,4,async source=>{
    try{const response=await fetchWithTimeout(source);if(!response.ok)return{source,success:false,status:response.status,events:[]};
      const html=await response.text();return{source,success:true,status:response.status,events:extractEventLinks(html,response.url||source)};
    }catch(error){return{source,success:false,status:0,events:[],error:String(error)};}
  });
  const supplemental=await Promise.all([
    (async()=>{const source="https://centurygames.helpshift.com/hc/en/140-kingshot/?l=en";try{const r=await fetchWithTimeout(source);if(!r.ok)return{source,success:false,status:r.status,events:[]};const html=await r.text();return{source,success:true,status:r.status,events:extractHelpCenterEventSections(html,r.url||source)};}catch(error){return{source,success:false,status:0,events:[],error:String(error)};}})(),
    (async()=>{const source="https://mobalyst.com/kingshot/guides";try{const r=await fetchWithTimeout(source);if(!r.ok)return{source,success:false,status:r.status,events:[]};const html=await r.text();return{source,success:true,status:r.status,events:extractMobalystEventCatalog(html,r.url||source)};}catch(error){return{source,success:false,status:0,events:[],error:String(error)};}})(),
    (async()=>{const source="https://www.kingshotguide.org/guide";try{const r=await fetchWithTimeout(source);if(!r.ok)return{source,success:false,status:r.status,events:[]};const html=await r.text();return{source,success:true,status:r.status,events:extractKingshotGuideCatalog(html,r.url||source)};}catch(error){return{source,success:false,status:0,events:[],error:String(error)};}})(),
    (async()=>{const source="https://kingshotalmanach.com/";try{const r=await fetchWithTimeout(source);if(!r.ok)return{source,success:false,status:r.status,events:[]};const html=await r.text();return{source,success:true,status:r.status,events:extractAlmanachEventCatalog(html,r.url||source)};}catch(error){return{source,success:false,status:0,events:[],error:String(error)};}})(),
    (async()=>{const source="https://kingshotpro.com/events-guide.html";try{const r=await fetchWithTimeout(source);if(!r.ok)return{source,success:false,status:r.status,events:[]};const html=await r.text();return{source,success:true,status:r.status,events:extractKingshotProEventCatalog(html,r.url||source)};}catch(error){return{source,success:false,status:0,events:[],error:String(error)};}})()
  ]);
  sourceResults.push(...supplemental);
  const bySlug = new Map();

  for (const result of sourceResults) {
    for (const event of result.events || []) {
      const key = canonicalizeEventSlug(event.slug);
      if (!key) continue;
      event.slug = key;
      const existing = bySlug.get(key);
      if (!existing) {
        bySlug.set(key, { ...event, sourcePages: [...(event.sourcePages || [])] });
      } else {
        existing.sourcePages = [
          ...(existing.sourcePages || []),
          ...(event.sourcePages || []),
        ];
        if ((!existing.name || existing.name === nameFromSlug(key)) && event.name) {
          existing.name = event.name;
        }
      }
    }
  }

  for (const event of bySlug.values()) {
    const unique = new Map();
    for (const page of event.sourcePages || []) {
      if (page?.sourceUrl) unique.set(page.sourceUrl, page);
    }
    event.sourcePages = Array.from(unique.values());
    event.sources = [...new Set(event.sourcePages.map(page => page.sourceName))];
  }

  return {
    events: Array.from(bySlug.values()),
    sourceResults,
    successfulSources: sourceResults.filter(item => item.success).length,
  };
}

function htmlToText(html) {
  return decodeHtmlEntities(
    String(html || "")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(br|hr)\b[^>]*>/gi, "\n")
      .replace(/<\/(p|div|section|article|h1|h2|h3|h4|li|tr)>/gi, "\n")
      .replace(/<li\b[^>]*>/gi, "\n- ")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}


function extractStructuredContent(html, pageUrl, options = {}) {
  const clean = String(html || "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!-- [\s\S]*? -->/g, " ");
  const sections = [];
  const headings = [];
  if (!options.skipHeadings) {
    const headingPattern = /<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let hm;
    while ((hm = headingPattern.exec(clean)) !== null) {
      const title = htmlToText(hm[2]);
      if (title) headings.push({ level: Number(hm[1][1]), title });
    }
  }

  const tables = [];
  const tablePattern = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let tm;
  while ((tm = tablePattern.exec(clean)) !== null) {
    const rows = [];
    const rowPattern = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let rm;
    while ((rm = rowPattern.exec(tm[1])) !== null) {
      const cells = [];
      const cellPattern = /<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi;
      let cm;
      while ((cm = cellPattern.exec(rm[1])) !== null) {
        const value = htmlToText(cm[2]);
        if (value) cells.push(value);
      }
      if (cells.length) rows.push(cells);
    }
    if (rows.length) tables.push(rows);
  }

  const images = [];
  if (!options.skipImages) {
    const imagePattern = /<img\b([^>]*)>/gi;
    let im;
    while ((im = imagePattern.exec(clean)) !== null) {
      const attrs = im[1] || "";
      const getAttr = name => {
        const m = attrs.match(new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
        return m ? (m[1] || m[2] || m[3] || "") : "";
      };
      const rawSrc = getAttr("src") || getAttr("data-src") || getAttr("data-lazy-src");
      if (!rawSrc) continue;
      try {
        const prefix = clean.slice(0, im.index);
        const headingPatternBeforeImage = /<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi;
        let headingMatch;
        let sectionHeading = "";
        while ((headingMatch = headingPatternBeforeImage.exec(prefix)) !== null) {
          sectionHeading = htmlToText(headingMatch[2]);
        }
        const nearbyContext = htmlToText(prefix.slice(-1800)).slice(-900);
        images.push({
          url: new URL(decodeHtmlEntities(rawSrc), pageUrl).href,
          alt: decodeHtmlEntities(getAttr("alt")),
          title: decodeHtmlEntities(getAttr("title")),
          sectionHeading,
          context: nearbyContext,
        });
      } catch {}
    }
  }

  if (!options.skipSections) {
    const blockPattern = /<(p|li|h[1-6]|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let bm;
    while ((bm = blockPattern.exec(clean)) !== null) {
      const text = htmlToText(bm[2]);
      if (text) sections.push({ type: bm[1].toLowerCase(), text });
    }
  }

  return { headings, tables, images: images.slice(0, 40), sections };
}

function formatStructuredContent(content, fallbackText) {
  if (!content) return String(fallbackText || "");
  const out = [];
  for (const heading of content.headings || []) {
    out.push(`[عنوان مستوى ${heading.level}] ${heading.title}`);
  }
  for (const section of content.sections || []) {
    out.push(`[${section.type}] ${section.text}`);
  }
  for (const [index, table] of (content.tables || []).entries()) {
    out.push(`جدول ${index + 1}:`);
    for (const row of table) out.push(row.join(" | "));
  }
  for (const image of content.images || []) {
    const label = [image.alt, image.title].filter(Boolean).join(" - ") || "صورة من صفحة المصدر";
    out.push(`[${label}] ${image.url}`);
  }
  return out.join("\n") || String(fallbackText || "");
}

function extractPageTitle(html) {
  const match = String(html || "").match(
    /<title[^>]*>([\s\S]*?)<\/title>/i
  );

  return match ? decodeHtmlEntities(match[1]).trim() : "";
}

async function hashTextSha256(value) {
  const bytes = new TextEncoder().encode(String(value || ""));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map(value => value.toString(16).padStart(2, "0"))
    .join("");
}

function buildEventPageUrl(source, slug) {
  const root = new URL(source);
  if (root.hostname === "ks-toolkit.com") {
    return new URL(`/data/events/${encodeURIComponent(slug)}/`, root.origin).href;
  }
  return new URL(`/events/${encodeURIComponent(slug)}/`, root.origin).href;
}

function extractAllianceBrawlTablesFast(html) {
  const input = String(html || "");
  const tables = [];
  const tablePattern = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let tableMatch;
  while ((tableMatch = tablePattern.exec(input)) !== null) {
    const rows = [];
    const rowPattern = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    while ((rowMatch = rowPattern.exec(tableMatch[1])) !== null) {
      const cells = [];
      const cellPattern = /<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/gi;
      let cellMatch;
      while ((cellMatch = cellPattern.exec(rowMatch[1])) !== null) {
        const value = decodeHtmlEntities(cellMatch[1]
          .replace(/<br\s*\/?\s*>/gi, " ")
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .trim());
        if (value) cells.push(value);
      }
      if (cells.length) rows.push(cells);
    }
    if (rows.length) tables.push(rows);
  }
  return { headings: [], tables, images: [], sections: [] };
}

async function fetchEventPage(source, slug, eventSlug = slug) {
  const pageUrl = slug
    ? buildEventPageUrl(source, slug)
    : String(source || "");

  const startedAt = Date.now();

  try {
    const response = await fetchWithTimeout(pageUrl);

    if (!response.ok) {
      return {
        source: pageUrl,
        success: false,
        status: response.status,
        title: "",
        extractedText: "",
        elapsedMs: Date.now() - startedAt,
        error: `HTTP ${response.status}`,
      };
    }

    const html = await response.text();
    const finalUrl = response.url || pageUrl;
    const isAllianceBrawl = eventSlug === "alliance-brawl";
    if (isAllianceBrawl) console.log("[AB_CPU_DIAG] FETCH_HTML_DONE", JSON.stringify({ url: finalUrl, htmlChars: html.length, elapsedMs: Date.now() - startedAt }));
    const isAllianceBrawlToolkit = isAllianceBrawl && new URL(finalUrl).hostname.toLowerCase() === "ks-toolkit.com";

    // Alliance Brawl uses a minimal table-only parser to reduce CPU.
    if (isAllianceBrawl) console.log("[AB_CPU_DIAG] PARSER_START", JSON.stringify({ toolkit: isAllianceBrawlToolkit, htmlChars: html.length }));
    const structuredContent = isAllianceBrawl
      ? (isAllianceBrawlToolkit
          ? extractAllianceBrawlTablesFast(html)
          : { headings: [], tables: [], images: [], sections: [] })
      : extractStructuredContent(html, finalUrl);
    if (isAllianceBrawl) console.log("[AB_CPU_DIAG] PARSER_DONE", JSON.stringify({ tables: structuredContent.tables?.length || 0, rows: (structuredContent.tables || []).reduce((sum, table) => sum + table.length, 0), elapsedMs: Date.now() - startedAt }));
    const fullStructuredText = formatStructuredContent(structuredContent, "");
    if (isAllianceBrawl) console.log("[AB_CPU_DIAG] FORMAT_DONE", JSON.stringify({ structuredTextChars: fullStructuredText.length, elapsedMs: Date.now() - startedAt }));
    const extractedText = isAllianceBrawl ? fullStructuredText : htmlToText(html);
    const contentHash = isAllianceBrawl ? "" : await hashTextSha256(extractedText);
    const parsedUrl = new URL(finalUrl);
    const relatedPages = !isAllianceBrawl && /centurygames\.helpshift\.com$/i.test(parsedUrl.hostname) && /\/section\//i.test(parsedUrl.pathname)
      ? extractHelpCenterFaqLinks(html, finalUrl)
      : [];
    return {
      source: finalUrl,
      relatedPages,
      sourceDate: isAllianceBrawl ? null : extractPageDate(html),
      contentHash,
      success: true,
      status: response.status,
      title: isAllianceBrawl ? "Alliance Brawl daily tasks and rewards" : extractPageTitle(html),
      textLength: extractedText.length,
      structuredTextLength: fullStructuredText.length,
      sourceTextTruncated:
        extractedText.length > MAX_SOURCE_TEXT ||
        fullStructuredText.length > MAX_SOURCE_TEXT,
      extractedText: extractedText.substring(0, MAX_SOURCE_TEXT),
      structuredContent,
      structuredText: fullStructuredText.substring(0, MAX_SOURCE_TEXT),
      elapsedMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      source: pageUrl,
      success: false,
      status: 0,
      title: "",
      extractedText: "",
      elapsedMs: Date.now() - startedAt,
      error: String(error),
    };
  }
}

function extractFinalContent(result) {
  const content = result?.choices?.[0]?.message?.content;

  if (typeof content === "string") return content.trim();
  if (typeof result?.response === "string") return result.response.trim();
  if (typeof result?.result === "string") return result.result.trim();

  if (Array.isArray(content)) {
    return content
      .map(item => typeof item === "string" ? item : item?.text || "")
      .join("")
      .trim();
  }

  return "";
}

function parseAIJson(content) {
  const cleaned = String(content || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace < 0) throw new Error("AI response is not valid JSON");
  const candidate = cleaned.slice(firstBrace, lastBrace >= firstBrace ? lastBrace + 1 : undefined);

  try {
    return JSON.parse(candidate);
  } catch (originalError) {
    // Recover only fully-formed top-level values from a malformed/truncated
    // response. Incomplete array items are discarded, never guessed.
    const source = cleaned.slice(firstBrace);
    const recovered = {};
    let cursor = 1;
    let recoveredCount = 0;
    let partial = false;
    const completedArrayKeys = new Set();

    const skipSpace = index => {
      while (index < source.length && /\s/.test(source[index])) index++;
      return index;
    };
    const readStringEnd = start => {
      if (source[start] !== '"') return -1;
      let escaped = false;
      for (let i = start + 1; i < source.length; i++) {
        const ch = source[i];
        if (escaped) { escaped = false; continue; }
        if (ch === "\\") { escaped = true; continue; }
        if (ch === '"') return i + 1;
      }
      return -1;
    };
    const readValueEnd = start => {
      const first = source[start];
      if (first === '"') return readStringEnd(start);
      if (first === "{" || first === "[") {
        const stack = [first === "{" ? "}" : "]"];
        let inString = false, escaped = false;
        for (let i = start + 1; i < source.length; i++) {
          const ch = source[i];
          if (inString) {
            if (escaped) escaped = false;
            else if (ch === "\\") escaped = true;
            else if (ch === '"') inString = false;
            continue;
          }
          if (ch === '"') { inString = true; continue; }
          if (ch === "{") stack.push("}");
          else if (ch === "[") stack.push("]");
          else if (ch === "}" || ch === "]") {
            if (stack[stack.length - 1] !== ch) return -1;
            stack.pop();
            if (!stack.length) return i + 1;
          }
        }
        return -1;
      }
      let i = start;
      while (i < source.length && source[i] !== "," && source[i] !== "}" && source[i] !== "]") i++;
      return i > start ? i : -1;
    };

    while (cursor < source.length) {
      cursor = skipSpace(cursor);
      if (source[cursor] === "}" || cursor >= source.length) break;
      if (source[cursor] === ",") cursor = skipSpace(cursor + 1);
      const keyEnd = readStringEnd(cursor);
      if (keyEnd < 0) { partial = true; break; }
      let key;
      try { key = JSON.parse(source.slice(cursor, keyEnd)); }
      catch { partial = true; break; }
      cursor = skipSpace(keyEnd);
      if (source[cursor] !== ":") { partial = true; break; }
      cursor = skipSpace(cursor + 1);
      const valueStart = cursor;

      if (source[cursor] === "[") {
        const items = [];
        cursor++;
        let arrayFinished = false;
        while (cursor < source.length) {
          cursor = skipSpace(cursor);
          if (source[cursor] === "]") { cursor++; arrayFinished = true; break; }
          if (source[cursor] === ",") cursor = skipSpace(cursor + 1);
          const itemEnd = readValueEnd(cursor);
          if (itemEnd < 0) { partial = true; break; }
          try {
            items.push(JSON.parse(source.slice(cursor, itemEnd)));
            cursor = itemEnd;
          } catch {
            partial = true;
            break;
          }
        }
        recovered[key] = items;
        recoveredCount++;
        if (arrayFinished) completedArrayKeys.add(key);
        if (!arrayFinished) { partial = true; break; }
      } else {
        const valueEnd = readValueEnd(valueStart);
        if (valueEnd < 0) { partial = true; break; }
        try {
          recovered[key] = JSON.parse(source.slice(valueStart, valueEnd));
          recoveredCount++;
          cursor = valueEnd;
        } catch {
          partial = true;
          break;
        }
      }

      cursor = skipSpace(cursor);
      if (source[cursor] === ",") continue;
      if (source[cursor] === "}") break;
      if (cursor >= source.length) { partial = true; break; }
      // Permit a missing comma between complete top-level properties.
      if (source[cursor] === '"') { partial = true; continue; }
      partial = true;
      break;
    }

    if (!recoveredCount) throw new Error(`Invalid AI JSON: ${String(originalError)}`);
    const requiredRecoveryKeys=["eventName","description","duration","tasks","pointRules","milestones","milestoneRewards","rankingRewards","staminaInformation","tips","strategies","rewards","conflicts","generalNotes"];
    const requiredRecoveryArrays=requiredRecoveryKeys.filter(key=>!["eventName","description","duration"].includes(key));
    const allRequiredValuesRecovered=requiredRecoveryKeys.every(key=>Object.prototype.hasOwnProperty.call(recovered,key));
    const allRequiredArraysClosed=requiredRecoveryArrays.every(key=>completedArrayKeys.has(key)&&Array.isArray(recovered[key]));
    const requiredScalarsValid=typeof recovered.eventName==="string"&&(typeof recovered.description==="string"||recovered.description===null)&&(typeof recovered.duration==="string"||recovered.duration===null);
    if(allRequiredValuesRecovered&&allRequiredArraysClosed&&requiredScalarsValid){recovered.__jsonEnvelopeRecovered=true;return recovered;}
    for (const key of ["tasks","pointRules","milestones","milestoneRewards","rankingRewards","staminaInformation","tips","strategies","rewards","conflicts","generalNotes"]) {
      if (!Array.isArray(recovered[key])) recovered[key] = [];
    }
    if (typeof recovered.eventName !== "string") recovered.eventName = "";
    if (typeof recovered.description !== "string") recovered.description = "";
    if (typeof recovered.duration !== "string") recovered.duration = "";
    recovered.__partialJsonRecovered = true;
    recovered.__partialJsonError = String(originalError);
    return recovered;
  }
}

async function runAI(env, messages, maxTokens, timeoutMs = AI_TIMEOUT_MS) {
  if (!env.AI) throw new Error("AI binding not found");

  return await withTimeout(
    env.AI.run(AI_MODEL, {
      messages,
      max_tokens: maxTokens,
      temperature: 0.1,
    }),
    timeoutMs,
    "Llama 3.1 8B"
  );
}

const EVENT_ANALYSIS_JSON_SCHEMA = {
  "type": "object",
  "properties": {
    "eventName": {
      "type": "string"
    },
    "description": {
      "type": "string"
    },
    "duration": {
      "type": "string"
    },
    "tasks": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    },
    "pointRules": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    },
    "milestones": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    },
    "milestoneRewards": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    },
    "rankingRewards": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    },
    "staminaInformation": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    },
    "tips": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    },
    "strategies": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    },
    "rewards": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    },
    "conflicts": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    },
    "generalNotes": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "detail": {
            "type": "string"
          },
          "evidence": {
            "type": "string"
          },
          "source": {
            "type": "string"
          }
        },
        "required": [
          "detail",
          "evidence",
          "source"
        ]
      }
    }
  },
  "required": [
    "eventName",
    "description",
    "duration",
    "tasks",
    "pointRules",
    "milestones",
    "milestoneRewards",
    "rankingRewards",
    "staminaInformation",
    "tips",
    "strategies",
    "rewards",
    "conflicts",
    "generalNotes"
  ]
}

const ALLIANCE_BRAWL_COMPACT_JSON_SCHEMA = (() => {
  const schema = JSON.parse(JSON.stringify(EVENT_ANALYSIS_JSON_SCHEMA));
  const properties = schema.properties || {};
  for (const key of ["tasks","pointRules","milestones","milestoneRewards","rewards"]) {
    if (properties[key]) properties[key].maxItems = 0;
  }
  for (const key of ["tips","strategies","staminaInformation"]) {
    if (properties[key]) properties[key].maxItems = 2;
  }
  if (properties.rankingRewards) properties.rankingRewards.maxItems = 2;
  if (properties.conflicts) properties.conflicts.maxItems = 1;
  if (properties.generalNotes) properties.generalNotes.maxItems = 5;
  for (const key of ["tasks","pointRules","milestones","milestoneRewards","rankingRewards","staminaInformation","tips","strategies","rewards","conflicts","generalNotes"]) {
    const item = properties[key]?.items;
    if (item?.properties?.detail) item.properties.detail.maxLength = 180;
    if (item?.properties?.evidence) item.properties.evidence.maxLength = 260;
  }
  if (properties.description) properties.description.maxLength = 220;
  if (properties.duration) properties.duration.maxLength = 60;
  return schema;
})();

async function runAIWithModel(
  env,
  model,
  messages,
  maxTokens,
  options = {}
) {
  if (!env.AI) throw new Error("AI binding not found");

  const requestOptions = {
    messages,
    max_tokens: maxTokens,
  };

  if (options.jsonSchema) {
    requestOptions.response_format = {
      type: "json_schema",
      json_schema: options.jsonSchema,
    };
  } else if (options.jsonMode === true) {
    requestOptions.response_format = {
      type: "json_object",
    };
  }

  if (typeof options.temperature === "number") {
    requestOptions.temperature = options.temperature;
  }

  return await withTimeout(
    env.AI.run(model, requestOptions),
    options.timeoutMs || AI_TIMEOUT_MS,
    model.includes("llama") ? "Llama" : "Workers AI"
  );
}

function normalizeTextForComparison(value) {
  return normalizeEventName(value)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function deduplicateInfoItems(items) {
  if (!Array.isArray(items)) return [];

  const bySignature = new Map();

  for (const item of items) {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item) ||
      typeof item.detail !== "string" ||
      !item.detail.trim()
    ) {
      continue;
    }

    const detail = item.detail.trim();
    const evidence = String(item.evidence || "").trim();
    const detailKey = normalizeTextForComparison(detail);
    const evidenceKey = normalizeTextForComparison(evidence);
    const key = `${detailKey}|${evidenceKey}`;
    if (!detailKey) continue;

    const source = String(item.source || "").trim();
    const extraSources = Array.isArray(item.supportingSources)
      ? item.supportingSources
      : [];
    const sources = [...new Set([source, ...extraSources].filter(Boolean))];

    const dayMetadata = {
      ...(item.dayNumber !== undefined && item.dayNumber !== null &&
          Number.isInteger(Number(item.dayNumber))
        ? { dayNumber: Number(item.dayNumber) }
        : {}),
      ...(typeof item.dayName === "string" && item.dayName.trim()
        ? { dayName: item.dayName.trim() }
        : {}),
      ...(typeof item.dayId === "string" && item.dayId.trim()
        ? { dayId: item.dayId.trim() }
        : {}),
    };

    if (!bySignature.has(key)) {
      bySignature.set(key, {
        detail,
        evidence,
        source: source || sources[0] || "",
        ...dayMetadata,
        ...(sources.length > 1 ? { supportingSources: sources } : {}),
      });
    } else {
      const existing = bySignature.get(key);
      const mergedSources = [...new Set([
        existing.source,
        ...(existing.supportingSources || []),
        ...sources,
      ].filter(Boolean))];
      if (mergedSources.length > 1) {
        existing.supportingSources = mergedSources;
      }
      // Preserve day metadata when deduplicating source-grounded daily tasks.
      if (existing.dayNumber === undefined && dayMetadata.dayNumber !== undefined) {
        existing.dayNumber = dayMetadata.dayNumber;
      }
      if (!existing.dayName && dayMetadata.dayName) {
        existing.dayName = dayMetadata.dayName;
      }
      if (!existing.dayId && dayMetadata.dayId) {
        existing.dayId = dayMetadata.dayId;
      }
    }
  }

  return Array.from(bySignature.values());
}

function translateKnownTerms(value) {
  let result = String(value || "");

  const replacements = [
    [/\bset\s+amount\b/gi, "كمية محددة"],
    [/\bspeedup\s+items?\b/gi, "عناصر التسريع"],
    [/\bescort(?:ing)?\s+(?:the\s+)?caravans?\b/gi, "مرافقة القوافل"],
    [/\braid(?:ing)?\s+(?:the\s+)?caravans?\b/gi, "الإغارة على القوافل"],
    [/\btroop\s+training\b/gi, "تدريب القوات"],
    [/\bbuilding\s+upgrades?\b/gi, "ترقية المباني"],
    [/\bhero\s*\/\s*gear\s+improvements?\b/gi, "تحسين الأبطال والمعدات"],
    [/\bspending\s+gems\b/gi, "إنفاق الجواهر"],
    [/\bgathering\s+(?:resources|intels?)\b/gi, "جمع الموارد والمعلومات"],
    [/Mythic Conquest Skill Book/gi, "كتاب مهارة الفتح الأسطوري"],
    [/Mythic Expedition Skill Manual/gi, "دليل مهارة الاستكشاف الأسطوري"],
    [/Epic Recruitment Key(?:\(s\)|s)?/gi, "مفتاح التجنيد الملحمي"],
    [/Hero XP/gi, "خبرة الأبطال"],
    [/Construction Speedup/gi, "تسريع البناء"],
    [/Research Speedup/gi, "تسريع البحث"],
    [/1m of Research\s*\/\s*Construction\s*\/\s*Training speedup/gi, "دقيقة واحدة من تسريع البحث والبناء والتدريب"],
    [/Research\s*\/\s*Construction\s*\/\s*Training speedup/gi, "تسريع البحث والبناء والتدريب"],
    [/Tempered Truegold used to upgrade a building/gi, "الذهب الحقيقي المُعالَج المستخدم لترقية مبنى"],
    [/Truegold dust used to research Tech/gi, "غبار الذهب الحقيقي المستخدم لأبحاث التقنية"],
    [/Truegold used to upgrade a building/gi, "الذهب الحقيقي المستخدم لترقية مبنى"],
    [/Training Speedup/gi, "تسريع التدريب"],
    [/Research\s*\/\s*Construction\s*\/\s*Training speedup/gi, "تسريع البحث والبناء والتدريب"],
    [/Governor Gear score(?:\s*\(see table\))?/gi, "نقطة من نقاط تقييم معدات الحاكم"],
    [/Rare Hero Shard/gi, "شظية بطل نادر"],
    [/Epic Hero Shard/gi, "شظية بطل ملحمي"],
    [/Mythic Hero Shard/gi, "شظية بطل أسطوري"],
    [/Tempered Truegold/gi, "ذهب حقيقي مُعالَج"],
    [/Truegold dust/gi, "غبار الذهب الحقيقي"],
    [/Truegold/gi, "الذهب الحقيقي"],
    [/Forgehammer/gi, "مطرقة الحدادة"],
    [/Widget/gi, "ويدجت"],
    [/Mithril/gi, "الميثريل"],
    [/Research\s*\/\s*Construction\s*\/\s*Training/gi, "البحث والبناء والتدريب"],
    [/\bResearch\b/gi, "البحث"],
    [/\bConstruction\b/gi, "البناء"],
    [/\bTraining\b/gi, "التدريب"],
    [/\bused to upgrade a building\b/gi, "المستخدم لترقية مبنى"],
    [/\bused to research Tech\b/gi, "المستخدم لأبحاث التقنية"],
    [/\bBread\b/gi, "الخبز"],
    [/\bWood\b/gi, "الخشب"],
    [/\bStone\b/gi, "الحجر"],
    [/\bIron\b/gi, "الحديد"],
  ];

  for (const [pattern, replacement] of replacements) {
    result = result.replace(pattern, replacement);
  }

  return result
    .replace(/\s+,/g, ",")
    .replace(/،\s*،/g, "،")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function normalizeTaskDetail(item) {
  const evidence = String(item.evidence || "");
  const combined = `${evidence} ${item.detail || ""}`;

  if (/Defeat\s+1\s+Beasts?\s*[–-]\s*1\s+Point(s)?/i.test(combined)) {
    return "هزيمة وحش واحد — نقطة واحدة";
  }

  if (
    /Call\s+rally\s+and\s+hunt\s+down\s+1\s+Terror(?:\(s\)|s)?\s*[–-]\s*3\s+Point/i.test(combined)
  ) {
    return "استدعاء حشد وهزيمة وحش رعب واحد — 3 نقاط";
  }

  if (
    /Any\s+beast\s*\(Levels?\s*1\s*[–-]\s*30\)\s*will\s*only\s*count\s*as\s*1\s*Point/i.test(combined)
  ) {
    return "كل وحش من المستوى 1 إلى 30 يُحتسب نقطة واحدة";
  }

  if (
    /any\s+Terror\s*\(Level\s*1\s*[–-]\s*8\)\s*will\s*count\s*as\s*3\s+Point/i.test(combined)
  ) {
    return "كل وحش رعب من المستوى 1 إلى 8 يُحتسب 3 نقاط";
  }

  return translateKnownTerms(item.detail);
}

function extractExplicitPointValue(text) {
  const value = String(text || "");

  if (!value.trim()) return null;

  if (
    /\bmilestone\b|\branking\b|\brank reward\b|\btarget points?\b|\btarget point\(s\)/i.test(value)
  ) {
    return null;
  }

  const winPointWords = value.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+win\s+points?\b/i);
  if (winPointWords) {
    const wordValues = {
      one: 1, two: 2, three: 3, four: 4, five: 5,
      six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    };
    return wordValues[winPointWords[1].toLowerCase()] ?? null;
  }

  const patterns = [
    /(\d[\d,]*)\s*(?:point\(s\)|points?|pts?)(?![a-z])/i,
    /(?:points?|point\(s\)|pts?)\s*[:=]?\s*(\d[\d,]*)/i,
    /(\d[\d,]*)\s*(?:نقطة|نقاط)/,
    /(?:نقطة|نقاط)\s*[:=]?\s*(\d[\d,]*)/,
  ];

  for (const pattern of patterns) {
    const match = value.match(pattern);

    if (match) {
      const number = Number(String(match[1]).replace(/,/g, ""));
      if (Number.isFinite(number)) return number;
    }
  }

  return null;
}


const ALLIANCE_BRAWL_DAYS=[
{day:1,name:"صعود المدينة",pattern:/Rise of the City/i},
{day:2,name:"تطوير الأبطال",pattern:/Hero Development/i},
{day:3,name:"تدريب الحيوانات الأليفة",pattern:/Pet Training/i},
{day:4,name:"تعزيز المعدات",pattern:/Gear Enhancement/i},
{day:5,name:"تاجر التجارة",pattern:/Trade Baron/i},
{day:6,name:"المنافسة الشاملة",pattern:/Full[- ]Scale Competition/i}];
function parseAllianceBrawlRewardItems(rawRewards){
const parts=String(rawRewards||"").trim().split(/\s*;\s*/).filter(Boolean);
const translations=[
[/^100 Enhancement XP Part$/i,"قطعة خبرة تعزيز 100"],
[/^Bread \(Secured\)$/i,"خبز مؤمّن"],[/^Wood \(Secured\)$/i,"خشب مؤمّن"],
[/^Stone \(Secured\)$/i,"حجر مؤمّن"],[/^Iron \(Secured\)$/i,"حديد مؤمّن"],
[/^Lucky Hero Gear Chest$/i,"صندوق معدات بطل محظوظ"],[/^Caravan Voucher$/i,"قسيمة قافلة"],
[/^Construction Speedup$/i,"تسريع البناء"],[/^Research Speedup$/i,"تسريع البحث"],
[/^Training Speedup$/i,"تسريع التدريب"],[/^General Speedup$/i,"تسريع عام"],
[/^Gems?$/i,"جواهر"],[/^Truegold$/i,"ذهب حقيقي"],[/^Elite Spices$/i,"توابل النخبة"],
[/^Master's Manuscript$/i,"مخطوطة السيد"],[/^General Master Emblem$/i,"شارة السيد العامة"],
[/^Mythic General Hero Shard$/i,"شظية بطل عام أسطوري"],[/^Charm Design$/i,"تصميم تعويذة"],
[/^Charm Guide$/i,"دليل تعويذة"],[/^Artisan's Vision$/i,"رؤية الحرفي"],[/^Forgehammer$/i,"مطرقة حدادة"]];
const out=[];
for(const part of parts){
const qm=part.match(/^([\d,]+)\s*[×xX]\s*(.+)$/),dm=part.match(/^([\d,]+)\s+(.+)$/);
let count=1,name=part;
if(qm){count=Number(qm[1].replace(/,/g,""));name=qm[2].trim();}
else if(dm&&/^Gems?$/i.test(dm[2].trim())){count=Number(dm[1].replace(/,/g,""));name=dm[2].trim();}
if(!Number.isFinite(count)||count<=0)continue;
const timed=name.match(/^([\d,.]+)m\s+(.+?)\s+Speedup$/i);
const amount=name.match(/^([\d,.]+[kKmM])\s+(.+)$/);
let translated;
if(timed){const m=translations.find(([p])=>p.test(timed[2]+" Speedup"));translated=`${Number(timed[1].replace(/,/g,""))} دقائق من ${m?m[1]:translateRewardName(timed[2]+" Speedup")}`;}
else if(amount){const n=normalizeRewardAmount(amount[1]),m=translations.find(([p])=>p.test(amount[2]));translated=`${n} ${m?m[1]:translateRewardName(amount[2])}`;}
else{const m=translations.find(([p])=>p.test(name));translated=m?m[1]:translateRewardName(name);}
if(!translated||/[A-Za-z]/.test(translated))continue;
out.push({count,amount:"",raw:part,rawName:name,translatedName:translated,formatted:`${count.toLocaleString("en-US")} × ${translated}`});
}
return out;
}
function extractAllianceBrawlMilestones(sourceParts){
const found=new Map();
for(const part of sourceParts||[]){
const source=String(part.source||"");if(!source.includes("ks-toolkit.com"))continue;
const tables=Array.isArray(part.structuredContent?.tables)?part.structuredContent.tables:[];
const rewardTables=tables.filter(table=>{
if(!Array.isArray(table)||!Array.isArray(table[0])||table[0].length<2)return false;
return /^points?$/i.test(String(table[0][0]).trim())&&/^rewards?$/i.test(String(table[0][1]).trim());
});
if(rewardTables.length>=6){
for(let dayIndex=0;dayIndex<6;dayIndex++){
const day=ALLIANCE_BRAWL_DAYS[dayIndex],table=rewardTables[dayIndex];
for(const row of table.slice(1)){
if(!Array.isArray(row)||row.length<2)continue;
const points=Number(String(row[0]||"").replace(/,/g,"").trim());
const rewardText=String(row[1]||"").trim();
const targets=day.day>=5?[100,37500,75000,125000,187500]:[100,25000,50000,87500,125000];
if(!targets.includes(points)||!/[×xX]/.test(rewardText))continue;
const evidence=String(row[0]).trim()+" | "+rewardText;
const key=day.day+":"+points;
if(!found.has(key))found.set(key,{number:targets.indexOf(points)+1,points,type:String(day.day),dayNumber:day.day,dayName:day.name,evidence,source});
}
}
continue;
}
const lines=String(part.structuredText||part.text||"").split(/\r?\n/);
let active=false,day=null;
for(const raw of lines){
const line=String(raw||"").trim();if(!line)continue;
if(/Daily point targets/i.test(line)){active=true;day=null;continue;}
if(active&&/^(?:Schedule|Related data|Strategy guides|References|At a glance)\b/i.test(line)){active=false;day=null;continue;}
if(!active)continue;
const d=ALLIANCE_BRAWL_DAYS.find(x=>x.pattern.test(line));if(d){day=d;continue;}
if(!day)continue;
const m=line.match(/^([\d,]+)\s*\|\s*(.+)$/);if(!m||!/[×xX]/.test(m[2]))continue;
const points=Number(m[1].replace(/,/g,"")),targets=day.day>=5?[100,37500,75000,125000,187500]:[100,25000,50000,87500,125000];
if(!targets.includes(points))continue;
const key=day.day+":"+points;
if(!found.has(key))found.set(key,{number:targets.indexOf(points)+1,points,type:String(day.day),dayName:day.name,evidence:line,source});
}
}
return [...found.values()].sort((a,b)=>Number(a.type)-Number(b.type)||a.number-b.number);
}
function extractAllianceBrawlRankingRewards(sourceParts){
  const out=[];
  const seen=new Set();
  const patterns=[
    {re:/Top contributing players from both alliances receive bonus rewards, with higher rewards going to players in the victorious alliance\.?/i,detail:"يحصل أفضل اللاعبين مساهمةً من كلا التحالفين على مكافآت إضافية، وتكون مكافآت لاعبي التحالف المنتصر أعلى."},
    {re:/Additionally, all players will receive base rewards \(vary with winning\/losing\)\.?/i,detail:"يحصل جميع اللاعبين على مكافآت أساسية تختلف بحسب الفوز أو الخسارة."},
    {re:/Performance rewards based on alliance ranking and Star Rating\s*[—–-]\s*winning improves the final rewards possible\.?/i,detail:"تُحدد مكافآت الأداء وفق ترتيب التحالف وتقييم النجوم، ويزيد الفوز المكافآت النهائية الممكنة."},
    {re:/Alliance rewards based on daily performance[^.!?]{0,220}?winning alliance earns greater prizes\.?/i,detail:"تُمنح مكافآت التحالف وفق أدائه اليومي، ويحصل التحالف الفائز على جوائز أكبر."}
  ];
  for(const part of sourceParts||[]){
    const raw=[part.structuredText,part.text].filter(Boolean).join("\n");
    if(!raw)continue;
    for(const item of patterns){
      const match=raw.match(item.re);
      if(!match)continue;
      const evidence=match[0].replace(/\s+/g," ").trim().slice(0,260);
      const key=normalizeTextForComparison(evidence);
      if(!key||seen.has(key))continue;
      seen.add(key);
      out.push({detail:item.detail,evidence,source:part.source});
    }
  }
  return deduplicateInfoItems(out);
}
function cleanAllianceBrawlRankingRewards(data) {
  const moved = [];
  const retained = [];
  const byeCondition = /only bye rewards available for alliances? (?:that )?(?:triggered|receive|got) bye/i;
  const victoryCondition = /(?:alliance.{0,100}(?:at least|has|with)\s*\d+.{0,45}horns?.{0,100}win|win(?:s)? if.{0,100}\d+.{0,30}horns?|\d+ or more horns?|\d+ or more stars?.{0,100}(?:victory|claim(?:ed)? victory|win)|(?:victory|claim(?:ed)? victory|win).{0,100}\d+ or more stars?)/i;
  const eligibilityCondition = /remain in the alliance.{0,120}(?:participat|eligible)|(?:participat|eligible).{0,120}remain in the alliance|only\s+governors?.{0,180}(?:in the alliance|alliance).{0,140}(?:matchmaking|leaderboard|ranked)|governors?.{0,100}in the alliance at (?:the )?(?:start|moment).{0,140}(?:matchmaking|event).{0,140}(?:earn points|ranked|leaderboard)|(?:join|joined) later.{0,100}(?:not count|not be ranked|not eligible|cannot|can't)|late joins?.{0,100}(?:not count|not be ranked|not eligible)/i;
  for (const item of Array.isArray(data.rankingRewards) ? data.rankingRewards : []) {
    const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
    if (byeCondition.test(evidence)) {
      moved.push({ detail: "التحالفات التي تحصل على إعفاء من المواجهة (Bye) تتاح لها مكافآت الإعفاء فقط.", evidence, source: item.source });
    } else if (victoryCondition.test(evidence) || eligibilityCondition.test(evidence)) {
      const isEligibility = eligibilityCondition.test(evidence);
      const horns = evidence.match(/(\d+)\s+or more horns?|at least\s+(\d+)\s+of the\s+(\d+)\s+available horns?/i);
      const stars = evidence.match(/(\d+)\s+or more stars?/i);
      let detail;
      if (isEligibility) {
        detail = /leaderboard|ranked/i.test(evidence)
          ? "يقتصر الظهور في لوحة الترتيب على الحكام الموجودين في التحالف عند بدء مرحلة المطابقة."
          : /participat|eligible/i.test(evidence)
            ? "يشترط أن يكون الحاكم عضواً في التحالف قبل بدء المطابقة حتى يكون مؤهلاً للمشاركة."
            : "تُحتسب نقاط الحكام الموجودين في التحالف عند بدء المطابقة، ولا تُحتسب نقاط المنضمين بعد بدايتها.";
      } else if (horns) {
        const required = horns[1] || horns[2];
        detail = horns[3] ? `يفوز التحالف عند جمع ${required} أبواق على الأقل من أصل ${horns[3]}.` : `يفوز التحالف عند جمع ${required} أبواق أو أكثر.`;
      } else if (stars) {
        detail = `يرتبط شرط الفوز بالحصول على ${stars[1]} نجوم أو أكثر.`;
      } else {
        detail = "يُحدد الفوز وفق شرط عدد الأبواق أو النجوم الوارد في المصدر.";
      }
      moved.push({ detail, evidence, source: item.source });
    } else retained.push(item);
  }
  data.rankingRewards = deduplicateInfoItems(retained);
  data.generalNotes = deduplicateInfoItems([...(Array.isArray(data.generalNotes) ? data.generalNotes : []), ...moved]);
  return moved.length;
}

/* استخراج المراحل من نص المصدر */
function extractExpectedMilestones(sourceParts) {
  const ab=extractAllianceBrawlMilestones(sourceParts);if(ab.length)return ab;
  const expected = new Map();

  for (const part of sourceParts || []) {
    const text = String(part.text || "");
    const pattern = /Milestone\s*#?\s*(\d+)[\s\S]{0,120}?Target\s*Point(?:\(s\))?\s*:\s*([\d,]+)([\s\S]*?)(?=Milestone\s*#?\s*\d+|$)/gi;
    let match;

    while ((match = pattern.exec(text)) !== null) {
      const number = Number(match[1]);
      const points = Number(String(match[2]).replace(/,/g, ""));
      if (!Number.isFinite(number) || !Number.isFinite(points)) continue;

      const prefix = text.slice(0, match.index);
      const typePattern = /Armament\s*Type\s*([12])/gi;
      let typeMatch;
      let armamentType = "";
      while ((typeMatch = typePattern.exec(prefix)) !== null) armamentType = typeMatch[1];

      const tail = cleanMilestoneRewardTail(String(match[3] || ""))
        .split("\n")
        .slice(0, 4)
        .join(" ")
        .trim();
      const typePrefix = armamentType ? `Armament Type ${armamentType} — ` : "";
      const evidence = (`${typePrefix}Milestone #${number} Target Point(s): ${points} ${tail}`)
        .replace(/\s+/g, " ")
        .trim();
      const key = `${armamentType || "default"}:${number}`;

      if (!expected.has(key)) {
        expected.set(key, {
          number,
          points,
          type: armamentType || null,
          evidence,
          source: part.source,
        });
      }
    }
  }

  return Array.from(expected.values()).sort((a, b) => {
    if (a.type !== b.type) return String(a.type || "").localeCompare(String(b.type || ""));
    return a.number - b.number;
  });
}

function extractMilestoneNumber(item){
const text=`${item?.detail||""} ${item?.evidence||""}`;
const m=text.match(/(?:المرحلة|Milestone)\s*#?\s*(\d+)/i);return m?Number(m[1]):null;
}
function extractMilestoneType(item){
const text=`${item?.detail||""} ${item?.evidence||""}`;
const arm=text.match(/(?:Armament\s*Type\s*|نوع\s*التسليح\s*)([12])/i);if(arm)return arm[1];
const day=text.match(/(?:Day\s*|اليوم\s*)([1-6])/i);return day?day[1]:null;
}

function normalizeRewardAmount(raw) {
  const value = String(raw || "").trim();
  const match = value.match(/^([\d,.]+)\s*([kKmM]?)$/);

  if (!match) return null;

  const number = Number(match[1].replace(/,/g, ""));
  const unit = match[2].toLowerCase();

  if (!Number.isFinite(number)) return null;

  if (unit === "k") {
    return (number * 1000).toLocaleString("en-US");
  }

  if (unit === "m") {
    return `${number} دقائق`;
  }

  return number.toLocaleString("en-US");
}

function translateRewardName(rawName) {
  const name = String(rawName || "").trim();

  if (/^Bread$/i.test(name)) return "خبز";
  if (/^Wood$/i.test(name)) return "خشب";
  if (/^Stone$/i.test(name)) return "حجر";
  if (/^Iron$/i.test(name)) return "حديد";
  if (/^Hero XP$/i.test(name)) return "خبرة الأبطال";

  if (/^Construction Speedup$/i.test(name)) return "تسريع البناء";
  if (/^Research Speedup$/i.test(name)) return "تسريع البحث";
  if (/^Training Speedup$/i.test(name)) return "تسريع التدريب";

  if (/^Epic Recruitment Key(?:\(s\)|s)?$/i.test(name)) {
    return "مفتاح تجنيد ملحمي";
  }

  if (/^Mythic Conquest Skill Book$/i.test(name)) {
    return "كتاب مهارة الفتح الأسطوري";
  }

  if (/^Mythic Expedition Skill Manual$/i.test(name)) {
    return "دليل مهارة الاستكشاف الأسطوري";
  }

  return translateKnownTerms(name);
}

/*
 * يوقف قراءة مكافآت المرحلة عند بداية قسم جديد.
 * هذا يمنع ابتلاع Ranking Rewards أو Tips & Guides
 * داخل اسم آخر مكافأة.
 */
function cleanMilestoneRewardTail(value) {
  return String(value || "")
    .split(
      /\b(?:Armament\s+Type\s*[12]|Ranking\s+Rewards?|Leaderboard\s+Rewards?|Tips\s*&\s*Guides|Sources|Event\s+Rules|Event\s+Overview|How\s+to\s+Play|Conclusion|Strategy|Strategies|Hunting\s+Terrors?)\b/i
    )[0]
    .replace(/[\s.]+$/g, "")
    .trim();
}

/* استخراج المكافآت مع العدد والوحدة والاسم */
function extractRewardsFromMilestoneEvidence(evidence) {
  const text = String(evidence || "");
  const tableRewardMatch=text.match(/^\s*[\d,]+\s*\|\s*(.+)$/m);
  if(tableRewardMatch)return parseAllianceBrawlRewardItems(tableRewardMatch[1]);
  const targetMatch = text.match(
    /Target\s*Point(?:\(s\))?\s*:\s*[\d,]+\s*[–—-]\s*(.*)$/i
  );

  if (!targetMatch) return [];

  const rewardText = cleanMilestoneRewardTail(targetMatch[1]);
  if (!rewardText) return [];

  const tokenPattern =
    /x\s*([\d,]+)\s+([\s\S]+?)(?=,\s*x\s*[\d,]+\s+|$)/gi;

  const rewards = [];
  let match;

  while ((match = tokenPattern.exec(rewardText)) !== null) {
    const count = Number(String(match[1]).replace(/,/g, ""));
    let rawItem = String(match[2] || "").trim();

    rawItem = rawItem
      .replace(/^[–—-]\s*/, "")
      .replace(/\s+/g, " ")
      .trim();

    if (!Number.isFinite(count) || !rawItem) continue;

    const leadingAmountMatch = rawItem.match(
      /^([\d,.]+\s*[kKmM])\s+(.+)$/i
    );
    const trailingAmountMatch = rawItem.match(
      /^(.+?)\s+([\d,.]+\s*[kKmM])$/i
    );
    const trailingResourceAmountMatch = rawItem.match(
      /^(Bread|Wood|Stone|Iron|خبز|الخبز|خشب|الخشب|حجر|الحجر|حديد|الحديد)\s+([\d,]+)$/i
    );

    let amount = "";
    let rawName = rawItem;

    if (leadingAmountMatch) {
      amount = normalizeRewardAmount(leadingAmountMatch[1]);
      rawName = leadingAmountMatch[2].trim();
    } else if (trailingAmountMatch) {
      amount = normalizeRewardAmount(trailingAmountMatch[2]);
      rawName = trailingAmountMatch[1].trim();
    } else if (trailingResourceAmountMatch) {
      amount = normalizeRewardAmount(trailingResourceAmountMatch[2]);
      rawName = trailingResourceAmountMatch[1].trim();
    }

    rawName = rawName
      .replace(/^الخبز$/i, "Bread")
      .replace(/^الخشب$/i, "Wood")
      .replace(/^الحجر$/i, "Stone")
      .replace(/^الحديد$/i, "Iron");

    rawName = rawName
      .replace(/\s+(?:Ranking|Leaderboard)\s*$/i, "")
      .trim();

    const translatedName = translateRewardName(rawName);

    if (!translatedName || translatedName === rawName && /[A-Za-z]/.test(rawName)) {
      continue;
    }

    let formatted = `${count.toLocaleString("en-US")} × `;

    if (amount) {
      if (/^تسريع /.test(translatedName) && /Speedup/i.test(rawName)) {
        formatted += `${amount} من ${translatedName}`;
      } else {
        formatted += `${amount} ${translatedName}`;
      }
    } else {
      formatted += translatedName;
    }

    rewards.push({
      count,
      amount,
      raw: rawItem,
      rawName,
      translatedName,
      formatted,
    });
  }

  return rewards;
}

function buildMilestoneDetail(milestone){
const label=Number.isInteger(milestone.dayNumber)
?` (اليوم ${milestone.dayNumber} — ${milestone.dayName||""})`
:milestone.type?` (نوع التسليح ${milestone.type})`:"";
return `المرحلة ${milestone.number}${label}: الهدف ${milestone.points.toLocaleString("en-US")} نقطة`;
}

function buildMilestoneRewardDetail(milestone) {
  const rewards = extractRewardsFromMilestoneEvidence(milestone.evidence);
  const typeLabel = Number.isInteger(milestone.dayNumber)
    ? ` (اليوم ${milestone.dayNumber} — ${milestone.dayName || ""})`
    : milestone.type ? ` (نوع التسليح ${milestone.type})` : "";
  if (!rewards.length) {
    return `المرحلة ${milestone.number}${typeLabel}: تعذر استخراج تفاصيل المكافآت من دليل المصدر`;
  }
  return `المرحلة ${milestone.number}${typeLabel}: ${rewards.map(item => item.formatted).join("، ")}`;
}

/* إعادة بناء المراحل والمكافآت من المصدر بدلاً من نص النموذج */
function rebuildMilestonesFromSources(data, sourceParts) {
  const expected = extractExpectedMilestones(sourceParts);

  if (!expected.length) {
    const discardedModelMilestones = Array.isArray(data.milestones)
      ? data.milestones.length
      : 0;
    const discardedModelMilestoneRewards = Array.isArray(data.milestoneRewards)
      ? data.milestoneRewards.length
      : 0;
    // لا نعتمد مراحل النموذج دون بنية عتبة موثقة في المصدر.
    data.milestones = [];
    data.milestoneRewards = [];
    return {
      expectedCount: null,
      recoveredCount: 0,
      rewardCount: 0,
      discardedModelMilestones,
      discardedModelMilestoneRewards,
    };
  }

  const oldMilestones = Array.isArray(data.milestones)
    ? data.milestones
    : [];

  const milestones = [];
  const milestoneRewards = [];

  let recoveredCount = 0;
  let rewardCount = 0;

  for (const milestone of expected) {
    const old = oldMilestones.find(
      item => extractMilestoneNumber(item) === milestone.number &&
        extractMilestoneType(item) === milestone.type
    );

    if (!old) recoveredCount++;

    milestones.push({
      detail: buildMilestoneDetail(milestone),
      evidence: milestone.evidence,
      source: milestone.source,
    });

    const rewards = extractRewardsFromMilestoneEvidence(
      milestone.evidence
    );

    if (rewards.length) {
      milestoneRewards.push({
        detail: buildMilestoneRewardDetail(milestone),
        evidence: milestone.evidence,
        source: milestone.source,
      });

      rewardCount += rewards.length;
    } else {
      milestoneRewards.push({
        detail: `المرحلة ${milestone.number}: تعذر التحقق من المكافآت`,
        evidence: milestone.evidence,
        source: milestone.source,
      });
    }
  }

  data.milestones = milestones;
  data.milestoneRewards = milestoneRewards;

  return {
    expectedCount: expected.length,
    recoveredCount,
    rewardCount,
  };
}

/*
 * فصل المهام من الأدلة عندما يضع المصدر مهمتين
 * في سطر واحد أو يدمجهما النموذج في عنصر واحد.
 */
function extractBeastHuntTipsFromSources(sourceParts) {
  const tips = [];
  const pattern = /Hunting Terrors,\s*costing\s*25 stamina,\s*will be cheaper compared to hunting 3 beasts,\s*costing 30 stamina,\s*while giving the same amount of points\.?/i;
  for (const part of sourceParts || []) {
    const text = String(part.text || "");
    const match = text.match(pattern);
    if (!match) continue;
    tips.push({
      detail: "اصطياد وحوش الرعب بتكلفة 25 طاقة أوفر من اصطياد 3 وحوش عادية بتكلفة 30 طاقة، مع الحصول على العدد نفسه من النقاط.",
      evidence: match[0].trim(),
      source: part.source,
    });
  }
  return deduplicateInfoItems(tips);
}

function cleanBeastHuntSections(data) {
  const stats = {
    misclassifiedRankingItemsMoved: 0,
    duplicateTipsRemoved: 0,
    genericTipsRemoved: 0,
  };
  const rankingBefore = Array.isArray(data.rankingRewards) ? data.rankingRewards : [];
  const movedTips = [];
  const staminaAdvicePattern = /Hunting Terrors,\s*costing\s*25 stamina,\s*will be cheaper compared to hunting 3 beasts,\s*costing 30 stamina,\s*while giving the same amount of points\.?/i;
  data.rankingRewards = rankingBefore.filter(item => {
    const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
    const isStaminaAdvice = staminaAdvicePattern.test(evidence) ||
      (/Hunting Terrors/i.test(evidence) &&
       /25 stamina/i.test(evidence) &&
       /3 beasts/i.test(evidence) &&
       /30 stamina/i.test(evidence) &&
       /same amount of points/i.test(evidence));
    if (!isStaminaAdvice) return true;
    movedTips.push({
      detail: "اصطياد وحوش الرعب بتكلفة 25 طاقة أوفر من اصطياد 3 وحوش عادية بتكلفة 30 طاقة، مع الحصول على العدد نفسه من النقاط.",
      evidence,
      source: item.source,
    });
    stats.misclassifiedRankingItemsMoved++;
    return false;
  });

  const taskAndRuleEvidence = new Set(
    [...(Array.isArray(data.tasks) ? data.tasks : []),
     ...(Array.isArray(data.pointRules) ? data.pointRules : [])]
      .map(item => normalizeTextForComparison(item?.evidence || ""))
      .filter(Boolean)
  );
  const tipsBefore = (Array.isArray(data.tips) ? data.tips : []).filter(item => {
    if (/^Tips from Saul$/i.test(String(item?.evidence || "").trim())) {
      stats.genericTipsRemoved++;
      return false;
    }
    return true;
  });
  const uniqueTips = [];
  const seenTipEvidence = new Set();
  for (const item of [...tipsBefore, ...movedTips]) {
    const evidenceKey = normalizeTextForComparison(item?.evidence || "");
    if (evidenceKey && taskAndRuleEvidence.has(evidenceKey)) {
      stats.duplicateTipsRemoved++;
      continue;
    }
    const key = evidenceKey || normalizeTextForComparison(item?.detail || "");
    if (key && seenTipEvidence.has(key)) {
      stats.duplicateTipsRemoved++;
      continue;
    }
    if (key) seenTipEvidence.add(key);
    uniqueTips.push(item);
  }
  data.tips = uniqueTips;
  return stats;
}

function extractAllianceBrawlTasks(sourceParts) {
  const tasks = [];
  const seen = new Set();
  const part = (sourceParts || []).find(item => String(item.source || "").includes("ks-toolkit.com/data/events/alliance-brawl"));
  if (!part) return tasks;
  const tables = Array.isArray(part.structuredContent?.tables) ? part.structuredContent.tables : [];
  const taskTables = tables.filter(table =>
    Array.isArray(table) && Array.isArray(table[0]) &&
    /^action$/i.test(String(table[0][0] || "").trim()) &&
    /^points$/i.test(String(table[0][1] || "").trim())
  );
  if (taskTables.length < 6) return tasks;
  for (let dayIndex = 0; dayIndex < 6; dayIndex++) {
    const day = ALLIANCE_BRAWL_DAYS[dayIndex], table = taskTables[dayIndex];
    if (!day || !Array.isArray(table)) continue;
    for (const row of table.slice(1)) {
      if (!Array.isArray(row) || row.length < 2) continue;
      const action = String(row[0] || "").trim();
      const rawPoints = String(row[1] || "").trim();
      const points = Number(rawPoints.replace(/,/g, ""));
      const kingdomDay = String(row[2] || "").trim();
      if (!action || !Number.isFinite(points) || points < 0) continue;
      const evidence = row.slice(0, 3).map(value => String(value || "").trim()).filter(Boolean).join(" | ");
      const key = day.day + "|" + normalizeTextForComparison(evidence);
      if (seen.has(key)) continue;
      seen.add(key);
      let detail = `اليوم ${day.day} — ${day.name}: ${translatePointAction(action)} — ${formatArabicPointCount(points)}`;
      if (kingdomDay && !/^all$/i.test(kingdomDay)) detail += ` (متاح ابتداءً من يوم المملكة ${kingdomDay})`;
      tasks.push({ detail, evidence, source: part.source, dayNumber: day.day, dayName: day.name });
    }
  }
  return tasks;
}

function extractTasksFromSourceText(sourceParts) {
  const allianceBrawlTasks = extractAllianceBrawlTasks(sourceParts);
  if (allianceBrawlTasks.length) return allianceBrawlTasks;
  const tasks = [];
  const seen = new Set();

  const patterns = [
    /Defeat\s+\d+\s+Beasts?\s*[–—-]\s*\d+\s+Point(?:\(s\)|s)?/gi,
    /Call\s+rally\s+and\s+hunt\s+down\s+\d+\s+Terrors?(?:\(s\)|s)?\s*[–—-]\s*\d+\s+Point(?:\(s\)|s)?/gi,
  ];

  for (const part of sourceParts || []) {
    const text = String(part.text || "");

    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      let match;

      while ((match = pattern.exec(text)) !== null) {
        const evidence = match[0].trim();
        const key = normalizeTextForComparison(evidence);

        if (seen.has(key)) {
          const existing = tasks.find(item =>
            normalizeTextForComparison(item.evidence) === key
          );
          if (existing) {
            existing.supportingSources = [...new Set([
              existing.source,
              ...(existing.supportingSources || []),
              part.source,
            ].filter(Boolean))];
          }
          continue;
        }
        seen.add(key);

        let detail = translateKnownTerms(evidence);

        if (/^Defeat\s+1\s+Beasts?/i.test(evidence)) {
          detail = "هزيمة وحش واحد — نقطة واحدة";
        } else if (/^Call\s+rally/i.test(evidence)) {
          detail = "استدعاء حشد وهزيمة وحش رعب واحد — 3 نقاط";
        }

        tasks.push({
          detail,
          evidence,
          source: part.source,
        });
      }
    }
  }

  return tasks;
}

/*
 * استخراج قواعد النقاط الرقمية العامة من نص المصدر.
 * لا يعتمد على اسم فعالية بعينها؛ كل قاعدة تحتاج عبارة رقمية
 * صريحة في المصدر وتحتفظ باقتباسها ورابطها كما هما.
 */
function formatArabicPointCount(value) {
  const number = Number(value);
  if (number === 1) return "نقطة واحدة";
  if (number === 2) return "نقطتان";
  if (number >= 3 && number <= 10) return `${number} نقاط`;
  return `${number.toLocaleString("en-US")} نقطة`;
}

function translatePointAction(action) {
  const value = String(action || "").trim();
  const replacements = [
    [/^Escort 1 (?:truck|caravan) of any grade$/i, "رافق شاحنة واحدة من أي رتبة"],
    [/^Raid 1 (?:truck|caravan) of any grade$/i, "أغِر على شاحنة واحدة من أي رتبة"],
    [/^Use 1 Tempered Truegold$/i, "استخدم وحدة ذهب حقيقي مُعالج واحدة"],
    [/^Use 1 Truegold Dust for tech research$/i, "استخدم وحدة غبار الذهب الحقيقي واحدة لأبحاث التقنية"],
    [/^Use 1m of speedups for construction \(not Gem speedups\)$/i, "استخدم دقيقة واحدة من تسريعات البناء، باستثناء التسريع بالجواهر"],
    [/^Use 1m of speedups for research \(not Gem speedups\)$/i, "استخدم دقيقة واحدة من تسريعات البحث، باستثناء التسريع بالجواهر"],
    [/^Use 1m of speedups for troop training or promotion \(not Gem speedups\)$/i, "استخدم دقيقة واحدة من تسريعات تدريب القوات أو ترقيتها، باستثناء التسريع بالجواهر"],
    [/^Use 1m of speedups to learn Master skills$/i, "استخدم دقيقة واحدة من التسريعات لتعلم مهارات السيد"],
    [/^Use any 1 Master Emblem \(excluding General Emblems\)$/i, "استخدم شارة سيد واحدة، باستثناء الشارات العامة"],
    [/^Use 1 Master's Manuscript$/i, "استخدم مخطوطة سيد واحدة"],
    [/^Obtain 1 Top-up Point$/i, "احصل على نقطة شحن واحدة"],
    [/^Raise Governor Charm max score by 1$/i, "ارفع الحد الأقصى لتقييم تعويذة الحاكم بمقدار 1"],
    [/^Raise Governor Gear max score by 1$/i, "ارفع تقييم معدات الحاكم بمقدار 1"],
    [/^Raise max Governor Gear Infusion points by 1$/i, "ارفع الحد الأقصى لنقاط إشباع معدات الحاكم بمقدار 1"],
    [/^Raise pet advancement score by 1$/i, "ارفع نقاط تقدم الحيوان الأليف بمقدار 1"],
    [/^Use 1 minute of Speedups for Construction$/i, "استخدم دقيقة واحدة من تسريع البناء"],
    [/^Use 1 minute of Speedups for Research$/i, "استخدم دقيقة واحدة من تسريع البحث"],
    [/^Use 1 minute of Speedups for Training(?: \(Training, Promotion\))?$/i, "استخدم دقيقة واحدة من تسريع التدريب"],
    [/^Use 1 minute of Speedups \(Construction, Research, Training\)$/i, "استخدم دقيقة واحدة من تسريع البناء والبحث والتدريب"],
    [/^Use 1 Truegold to upgrade a building$/i, "استخدم وحدة ذهب حقيقي واحدة لترقية مبنى"],
    [/^Gather ([\d,]+) Bread in the Wilderness$/i, (_, n) => "اجمع " + n + " من الخبز في البرية"],
    [/^Gather ([\d,]+) Wood in the Wilderness$/i, (_, n) => "اجمع " + n + " من الخشب في البرية"],
    [/^Gather ([\d,]+) Stone in the Wilderness$/i, (_, n) => "اجمع " + n + " من الحجر في البرية"],
    [/^Gather ([\d,]+) Iron in the Wilderness$/i, (_, n) => "اجمع " + n + " من الحديد في البرية"],
    [/^Use 1 Gem$/i, "استخدم جوهرة واحدة"],
    [/^Every 1 Top-up Point obtained$/i, "كل نقطة شحن يتم الحصول عليها"],
    [/^Use 1 (Rare|Epic|Mythic) Hero Shard to ascend Heroes$/i, (_, rarity) => "استخدم شظية بطل " + (rarity === "Rare" ? "نادر" : rarity === "Epic" ? "ملحمي" : "أسطوري") + " واحدة لرفع رتبة الأبطال"],
    [/^Finish 1 Intel Mission$/i, "أكمل مهمة استخبارات واحدة"],
    [/^Raise Governor Gear Charm max score by 1$/i, "ارفع الحد الأقصى لتقييم تعويذة معدات الحاكم بمقدار 1"],
    [/^Pet advancement score increases by 1$/i, "زيادة نقاط تقدم الحيوان الأليف بمقدار 1"],
    [/^Use 1 (Advanced|Common) Taming Mark to refine pets$/i, (_, kind) => "استخدم علامة ترويض " + (kind === "Advanced" ? "متقدمة" : "عادية") + " واحدة لتحسين الحيوانات الأليفة"],
    [/^Train 1 Lv\. ([\d]+) Troop$/i, (_, level) => "درّب جندياً واحداً من المستوى " + level],
    [/^Use 1 Hero Gear Forgehammer$/i, "استخدم مطرقة حدادة واحدة لمعدات الأبطال"],
    [/^Use 1 Widget of any Hero Exclusive Gear$/i, "استخدم ويدجت واحداً لأي معدة حصرية لبطل"],
    [/^Use 1 Mithril$/i, "استخدم وحدة ميثريل واحدة"],
    [/^Escort 1 truck of any grade$/i, "رافق شاحنة واحدة من أي رتبة"],
    [/^Raid 1 truck of any grade$/i, "أغِر على شاحنة واحدة من أي رتبة"],
    [/^Raise Governor Gear max score by 1$/i, "ارفع تقييم معدات الحاكم بمقدار 1"],
    [/^Defeat 1 Lv\. ([\d]+)-([\d]+) Beast$/i, (_, low, high) => "اهزم وحشاً واحداً من المستوى " + low + " إلى " + high],
    [/^Call rally and hunt down 1 Terror$/i, "استدعِ حشداً واهزم وحش رعب واحداً"],
  ];
  for (const entry of replacements) {
    if (entry[0].test(value)) return value.replace(entry[0], entry[1]);
  }
  return translateKnownTerms(value);
}

function extractPointRulesFromSourceText(sourceParts) {
  const rules = [];
  const seen = new Set();
  const perPattern = /(?:^|[\s•])[-–—]?\s*(\d[\d,]*)\s+points?\s+(?:per|for)\s+([\s\S]*?)(?=\s+[-–—]?\s*\d[\d,]*\s+points?\s+(?:per|for)\b|\s+AFTER\s+(?:WAR\s+ACADEMY|TG\d+)\b|\s+\[PRO\s+TIP\b|[\n;]|$)/gi;
  const actionPattern = /\b((?:Use|Gather|Every|Finish|Raise|Train|Escort|Raid|Defeat|Call\s+rally|Pet\s+advancement)\b[^:\n]{2,220}):\s*(\d[\d,]*)\s+points?\b/gi;

  function addRule(part, evidence, action, points) {
    const numericPoints = Number(String(points).replace(/,/g, ""));
    const cleanEvidence = String(evidence || "").trim().replace(/^[•\s–—-]+/, "");
    const cleanAction = String(action || "").trim().replace(/[.]+$/, "");
    if (!Number.isFinite(numericPoints) || !cleanAction || cleanEvidence.length > 280) return;
    const key = normalizeSourceReference(part.source) + "|" + normalizeTextForComparison(cleanEvidence);
    if (seen.has(key)) return;
    seen.add(key);
    rules.push({
      detail: translatePointAction(cleanAction) + " — " + formatArabicPointCount(numericPoints),
      evidence: cleanEvidence,
      source: part.source,
    });
  }

  for (const part of sourceParts || []) {
    const text = String(part.text || "");
    actionPattern.lastIndex = 0;
    let match;
    while ((match = actionPattern.exec(text)) !== null) {
      addRule(part, match[0], match[1], match[2]);
    }

    perPattern.lastIndex = 0;
    while ((match = perPattern.exec(text)) !== null) {
      const points = Number(String(match[1]).replace(/,/g, ""));
      const subject = String(match[2] || "").replace(/\s+/g, " ").trim().replace(/[.]+$/, "");
      if (!Number.isFinite(points) || !subject || subject.length > 220) continue;
      // "set amount" is incomplete and cannot be displayed as a scoring rule.
      if (/^(?:a\s+)?set\s+amount$/i.test(subject)) continue;
      const raw = match[0].trim().replace(/^[-–—]\s*/, "");
      const isOneMinuteSpeedup = /^1m\s+of\s+Research\s*\/\s*Construction\s*\/\s*Training\s+speedup$/i.test(subject);
      const translatedSubject = isOneMinuteSpeedup
        ? "دقيقة واحدة من تسريع البحث والبناء والتدريب"
        : translateKnownTerms(subject).replace(/\s*\(see table\)/gi, "").replace(/^1\s+(?=[^m])/i, "").replace(/\s+/g, " ").trim();
      const detail = isOneMinuteSpeedup
        ? "كل " + translatedSubject + " تمنح " + formatArabicPointCount(points)
        : "قيمة كل " + translatedSubject + " هي " + formatArabicPointCount(points);
      addRule(part, raw, subject, points);
      const existing = rules.find(item => item.source === part.source && item.evidence === raw);
      if (existing) existing.detail = detail;
    }
  }
  return deduplicateInfoItems(rules);
}

function removeAggregatePointRules(data) {
  const removed = [];
  const arrays = ["pointRules", "eventGeneral.pointRules"];
  for (const path of arrays) {
    const target = path === "pointRules" ? data : data.eventGeneral;
    if (!target || !Array.isArray(target.pointRules)) continue;
    const before = target.pointRules.length;
    target.pointRules = target.pointRules.filter(item => {
      const detail = String(item?.detail || "").trim();
      const evidence = String(item?.evidence || "");
      const clauses = evidence.match(/\b\d[\d,]*\s+points?\s+(?:per|for)\b/gi) || [];
      const genericLabel = /^(?:missions?|tasks?|point rules?)\b/i.test(detail);
      return !genericLabel && clauses.length <= 1;
    });
    if (target.pointRules.length !== before) {
      removed.push(`${path}:aggregate_or_generic`);
    }
  }
  return removed;
}


/* إصلاح العناوين العامة عندما يكون الدليل نفسه معلومة فعلية قابلة للتلخيص. */
function repairGenericGeneralNotes(data) {
  const repaired = [];
  const genericLabels = /^(?:general information|event information|general notes|overview|معلومات عامة|معلومات الفعالية|نظرة عامة)$/i;
  const containers = [data, data.eventGeneral].filter(Boolean);

  for (const container of containers) {
    if (!Array.isArray(container.generalNotes)) continue;
    container.generalNotes = container.generalNotes.map(item => {
      if (!genericLabels.test(String(item?.detail || "").trim())) return item;
      const evidence = String(item?.evidence || "");
      if (/Armament Competition is a repeated event/i.test(evidence) &&
          /every 2 weeks/i.test(evidence)) {
        repaired.push("generalNotes:armament_competition_overview");
        return {
          ...item,
          detail: "فعالية متكررة تبدأ عند وصول المملكة إلى عصر الذهب الحقيقي، وتتكرر كل أسبوعين، وقد تتزامن مع فعاليات التحالف الأخرى، مما يتيح الاستفادة من المهام والمواد المشتركة.",
        };
      }
      return item;
    });
  }
  return [...new Set(repaired)];
}

/* إزالة العناصر التي اجتازت مطابقة النص حرفياً لكنها ليست معلومة تخص الفعالية. */
function removeLowSignalEventItems(data, slug) {
  const removed = [];
  const containers = [
    { name: "analysis", value: data },
    { name: "eventGeneral", value: data.eventGeneral },
  ].filter(item => item.value && typeof item.value === "object");

  const pageChromeEvidence = [
    /Built for fast .* planning\.?/i,
    /^Play the Game\.?$/i,
    /^Our Socials\.?$/i,
    /^Visit our (?:website|page|socials)\.?$/i,
  ];

  for (const container of containers) {
    for (const key of ["tips", "strategies"]) {
      if (!Array.isArray(container.value[key])) continue;
      const before = container.value[key].length;
      container.value[key] = container.value[key].filter(item => {
        const evidence = String(item?.evidence || "").trim();
        const detail = String(item?.detail || "").trim();
        const isChrome = pageChromeEvidence.some(pattern => pattern.test(evidence));
        const isBareLabel = /^(?:النصيحة|نصيحة|استراتيجية|نصائح|استراتيجيات)$/i.test(detail);
        return !isChrome && !isBareLabel;
      });
      if (container.value[key].length !== before) {
        removed.push(`${container.name}.${key}:page_chrome_or_label`);
      }
    }

    for (const key of ["rewards", "rankingRewards", "milestoneRewards"]) {
      if (!Array.isArray(container.value[key])) continue;
      const before = container.value[key].length;
      container.value[key] = container.value[key].filter(item => {
        const evidence = String(item?.evidence || "").trim();
        const detail = String(item?.detail || "").trim();
        const looksLikeMixedPageText =
          evidence.length > 420 ||
          /All Missions from Day|Tips\s*&\s*Guides|Sources\s*:/i.test(evidence);
        const genericRewardLabel = /^(?:المكافأة النهائية|المكافآت|مكافآت الفعالية|يُمنح المكافآت بناءً على ترتيب التحالفات)[.!؟]?$/i.test(detail);
        return !looksLikeMixedPageText && !genericRewardLabel;
      });
      if (container.value[key].length !== before) {
        removed.push(`${container.name}.${key}:mixed_or_generic_reward`);
      }
    }

    if (Array.isArray(container.value.generalNotes)) {
      const before = container.value.generalNotes.length;
      container.value.generalNotes = container.value.generalNotes.filter(item => {
        const detail = String(item?.detail || "").trim();
        return !(slug === "alliance-brawl" && /^(?:المدة|مدة الفعالية)$/i.test(detail));
      });
      if (container.value.generalNotes.length !== before) {
        removed.push(`${container.name}.generalNotes:duration_duplicate`);
      }
    }
  }

  return [...new Set(removed)];
}

function removeGenericPlaceholderItems(data) {
  const placeholders = new Set([
    "missions", "mission", "tasks", "task", "milestones", "milestone",
    "milestone rewards", "ranking rewards", "rewards", "tips", "strategies",
    "point rules", "general notes", "general information", "event information", "overview", "معلومات عامة", "نظرة عامة", "stamina information",
  ]);
  const removed = [];
  for (const key of [...new Set([...LEGACY_ARRAY_KEYS, ...INFO_ARRAY_KEYS])]) {
    if (!Array.isArray(data[key])) continue;
    const before = data[key].length;
    data[key] = data[key].filter(item =>
      !placeholders.has(String(item?.detail || "").trim().toLowerCase())
    );
    if (data[key].length !== before) removed.push(`${key}:generic_placeholder`);
  }
  if (data.eventGeneral && typeof data.eventGeneral === "object") {
    for (const key of INFO_ARRAY_KEYS) {
      if (!Array.isArray(data.eventGeneral[key])) continue;
      const before = data.eventGeneral[key].length;
      data.eventGeneral[key] = data.eventGeneral[key].filter(item =>
        !placeholders.has(String(item?.detail || "").trim().toLowerCase())
      );
      if (data.eventGeneral[key].length !== before) removed.push(`eventGeneral.${key}:generic_placeholder`);
    }
  }
  return removed;
}

function ensureTaskPointRules(data) {
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const rules = [];

  for (const task of tasks) {
    const points = extractExplicitPointValue(
      `${task.detail || ""} ${task.evidence || ""}`
    );

    if (points === null) continue;

    rules.push({
      detail: `${task.detail} (قاعدة احتساب النقاط)`,
      evidence: task.evidence,
      source: task.source,
    });
  }

  const existing = Array.isArray(data.pointRules)
    ? data.pointRules
    : [];

  const independentRules = existing.filter(rule => {
    const evidence = String(rule.evidence || "");
    const mentions = (
      evidence.match(/\b\d+\s+Point(?:\(s\)|s)?\b/gi) || []
    ).length;

    return mentions <= 1 && !rules.some(item =>
      normalizeTextForComparison(item.evidence) ===
      normalizeTextForComparison(rule.evidence)
    );
  });

  data.pointRules = deduplicateInfoItems([
    ...rules,
    ...independentRules,
  ]);
}

function normalizeStaminaStrategy(data) {
  const groups = [
    data.staminaInformation,
    data.tips,
    data.eventGeneral?.staminaInformation,
    data.eventGeneral?.tips,
    data.eventGeneral?.strategies,
  ];

  const allItems = groups.flatMap(group =>
    Array.isArray(group) ? group : []
  );

  const strategy = allItems.find(item =>
    /Hunting Terrors[\s\S]*25 stamina[\s\S]*3 beasts[\s\S]*30 stamina/i.test(
      String(item.evidence || "")
    )
  );

  if (!strategy) return;

  const normalized = {
    detail: "صيد وحش رعب واحد يستهلك 25 طاقة، بينما هزيمة ثلاثة وحوش عادية تستهلك 30 طاقة، مع الحصول على العدد نفسه من النقاط.",
    evidence: strategy.evidence,
    source: strategy.source,
  };

  const isEnergyComparison = item =>
    /Hunting Terrors[\s\S]*25 stamina[\s\S]*3 beasts[\s\S]*30 stamina/i.test(
      String(item.evidence || "")
    );

  data.staminaInformation = (data.staminaInformation || []).filter(
    item => !isEnergyComparison(item)
  );

  data.tips = (data.tips || []).filter(
    item => !isEnergyComparison(item)
  );

  data.eventGeneral.staminaInformation =
    (data.eventGeneral.staminaInformation || []).filter(
      item => !isEnergyComparison(item)
    );

  data.eventGeneral.tips =
    (data.eventGeneral.tips || []).filter(
      item => !isEnergyComparison(item)
    );

  data.eventGeneral.strategies =
    (data.eventGeneral.strategies || []).filter(
      item => !isEnergyComparison(item)
    );

  data.eventGeneral.strategies.push(normalized);
}

function normalizeArabicDuration(value) {
  if (value === null || value === undefined) return value;

  const input = String(value).trim();
  if (!input) return null;

  const normalized = input.replace(/[٠-٩]/g, digit =>
    String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))
  );

  return normalized.replace(
    /(\d+)\s*(?:days?|أيام|ايام|يوم|يوماً|يومان|يومين)/gi,
    (match, rawNumber) => {
      const days = Number(rawNumber);
      if (!Number.isFinite(days)) return match;
      if (days === 0) return "0 يوم";
      if (days === 1) return "يوم واحد";
      if (days === 2) return "يومان";
      if (days >= 3 && days <= 10) return `${days} أيام`;
      return `${days} يومًا`;
    }
  );
}

function extractDurationFromSources(sourceParts) {
  // Explicit total duration takes precedence over signup plus battle calendar days.
  const explicit = [
    /(?:event\s+)?duration\s*[:：-]?\s*(\d+(?:\.\d+)?\s*(?:days?|hours?|أيام|ايام|يوم|ساعات|ساعة))/i,
    /(\d+(?:\.\d+)?\s*days?\s+total)/i,
    /(?:is\s+)?(?:a\s+)?(\d+(?:\.\d+)?-day)\s+event/i,
  ];
  for (const part of sourceParts || []) {
    const text = [part.text || "", part.structuredText || ""].join("\n");
    for (const pattern of explicit) {
      const match = text.match(pattern);
      if (match?.[1]) return match[1].replace(/-day$/i, " days").replace(/\s+total$/i, "").trim();
    }
  }
  for (const part of sourceParts || []) {
    const text = [part.text || "", part.structuredText || ""].join("\n");
    if (/one\s+(?:reported\s+)?signup\s+day/i.test(text) && /six\s+battle\s+days/i.test(text)) {
      return "7 أيام (يوم تسجيل واحد و6 أيام قتال)";
    }
  }
  const fallback = [
    /(?:event\s+)?duration\s*[:：-]?\s*(\d+(?:\.\d+)?\s*(?:days?|hours?|weeks?|أيام|ايام|يوم|ساعات|ساعة|أسبوع|أسابيع))/i,
    /(?:lasts?|runs?\s+for)\s+(\d+(?:\.\d+)?\s*(?:days?|hours?|weeks?|أيام|ايام|يوم|ساعات|ساعة|أسبوع|أسابيع))/i,
  ];
  for (const part of sourceParts || []) {
    const text = [part.text || "", part.structuredText || ""].join("\n");
    for (const pattern of fallback) {
      const match = text.match(pattern);
      if (match?.[1]) return match[1].trim();
    }
  }
  return null;
}

function cleanAllianceBrawlGeneralNotes(data) {
  if (!Array.isArray(data.generalNotes)) return 0;
  const before = data.generalNotes.length;
  const notes = data.generalNotes.filter(item => {
    const evidence = String(item?.evidence || "").trim();
    return !/If your alliance with\\s+\\d+ or more stars claimed victory;?.{0,100}All Missions from Day/i.test(evidence);
  });

  // افصل شرط أفضل 20 تحالفاً عن شرط أهلية العضو حتى لا يضيع عند دمج ملاحظات المطابقة.
  const topAllianceNotes = notes
    .filter(item => /Your alliance needs to be ranked among the top alliances by power|top\s*20/i.test(String(item?.evidence || "")))
    .map(item => ({
      ...item,
      detail: "يشترط أن يكون التحالف ضمن أفضل 20 تحالفاً في المملكة من حيث القوة للمشاركة في الفعالية.",
    }));
  const isMatchmakingEligibility = item => {
    const evidence = String(item?.evidence || "").replace(/\\s+/g, " ").trim();
    const detail = String(item?.detail || "");
    return /You must be a member of an alliance before matchmaking|Only governors? who remain in the alliance.{0,180}matchmaking phase begins/i.test(evidence) ||
      /Governors in the alliance at the start of the event matchmaking can earn points/i.test(evidence) ||
      /Only governors? in the alliance at the moment the matchmaking phase starts/i.test(evidence) ||
      /يشترط للمشاركة واحتساب النقاط والظهور في الترتيب/.test(detail) ||
      /يجب على الحكام البقاء في التحالف الذي يرغبون في المشاركة فيه/.test(detail) ||
      /لا يمكن للمعنيين الذين يلتحقون بعد ذلك المشاركة في مواجهة التحالف/.test(detail);
  };
  const eligibility = notes.filter(isMatchmakingEligibility);
  const result = notes.filter(item => !isMatchmakingEligibility(item));
  if (topAllianceNotes.length) {
    // احتفظ بالاقتباس الأصلي من المصدر؛ لا تستبدله بصياغة قد لا تطابق النص المستخرج حرفياً.
    result.push({
      ...topAllianceNotes[0],
      detail: "يشترط أن يكون التحالف ضمن أفضل 20 تحالفاً في المملكة من حيث القوة للمشاركة في الفعالية.",
      supportingSources: [...new Set(topAllianceNotes.flatMap(item => [item.source, ...(item.supportingSources || [])]).filter(Boolean))],
    });
  }
  if (eligibility.length) {
    const sources = [...new Set(eligibility.flatMap(item =>
      [item.source, ...(item.supportingSources || [])]
    ).filter(Boolean))];
    const best = eligibility.find(item =>
      /Governors in the alliance at the start of the event matchmaking can earn points/i.test(String(item.evidence || ""))
    ) || eligibility[0];
    result.push({
      ...best,
      detail: "يشترط للمشاركة واحتساب النقاط أن يكون الحاكم عضواً في التحالف عند بدء مرحلة المطابقة، الساعة 23:00 بالتوقيت العالمي يوم الأحد. ولا تُحتسب نقاط من ينضم بعد بدء المطابقة.",
      supportingSources: sources,
    });
  }
  data.generalNotes = deduplicateInfoItems(result);
  return before - data.generalNotes.length;
}

function translateAllianceBrawlGeneralNote(item) {
  const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
  if (/To take part in Alliance Brawl|must be a member of an alliance before matchmaking|Late joins will not count/i.test(evidence)) return "يشترط للمشاركة الانضمام إلى التحالف قبل بدء المطابقة، كما يجب أن يكون التحالف ضمن أفضل 20 تحالفاً من حيث القوة في المملكة. المنضمون بعد بدء المطابقة لا تُحتسب نقاطهم للتحالف.";
  if (/Only governors? in the alliance at the moment the matchmaking phase starts/i.test(evidence)) return "يشترط للمشاركة واحتساب النقاط والظهور في الترتيب أن يكون الحاكم عضواً في التحالف عند بدء المطابقة، الساعة 23:00 بالتوقيت العالمي يوم الأحد.";
  if (/Governors in the alliance at the start of the event matchmaking can earn points/i.test(evidence)) return "تُحتسب نقاط الحكام الأعضاء في التحالف عند بدء المطابقة فقط، ولا تُحتسب نقاط من ينضم بعد بدايتها.";
  if (/Participation: Alliances eligible.*compete by completing daily themed tasks/i.test(evidence)) return "تتنافس التحالفات المؤهلة عبر تنفيذ مهام يومية ذات موضوعات مختلفة، وتجمع النقاط لصالح تحالفها بهدف التفوق على التحالف المنافس.";
  if (/Rewards are given on both a daily basis and at the end of the event as a ranking reward/i.test(evidence)) return "تُمنح مكافآت صناديق المراحل عند تحقيق أهداف النقاط، كما تُوزع مكافآت التحالف يومياً، وتُمنح مكافآت الترتيب عند انتهاء الفعالية.";
  if (/Joining a new eligible alliance to continue earning personal points for the event/i.test(evidence)) return "يمكن للحاكم الانضمام إلى تحالف مؤهل لمواصلة كسب النقاط الشخصية، وفق شروط أهلية المشاركة واحتساب النقاط.";
  if (/You earn horns by winning (?:the )?daily showdown|Earn horns by winning daily showdowns/i.test(evidence)) return "يحصل التحالف على بوق عند الفوز بالمواجهة اليومية.";
  if (/Your alliance wins if it has 7 or more horns/i.test(evidence)) return "يفوز التحالف إذا جمع 7 أبواق أو أكثر من إجمالي الأبواق المتاحة خلال الفعالية."
  if (/Only bye rewards available for alliances? (?:that )?(?:triggered|receive|got) bye/i.test(evidence)) return "التحالفات التي تحصل على إعفاء من المواجهة (Bye) تتاح لها مكافآت الإعفاء فقط.";
  if (/event begins right after the Kingdom of Power event/i.test(evidence)) return "تبدأ الفعالية بعد فعالية مملكة القوة في الممالك المؤهلة، وقد تتزامن مع فعالية إمبراطورية التاجر ومشروعات التسليح والضباط.";
  if (/Each day focuses on specific gameplay activities that grant event points/i.test(evidence)) return "يركز كل يوم على أنشطة لعب محددة تمنح نقاط الفعالية، وقد تختلف طبيعة المهام بحسب عمر المملكة وتقدمها.";
  if (/Daily chest personal points will not be cleared when leaving the alliance/i.test(evidence)) return "لا تُفقد النقاط الشخصية التي جُمعت لصندوق المكافآت اليومي عند مغادرة التحالف.";
  if (/Rewards are shown for Town Center 30 in the most advanced kingdoms\. Newer kingdoms can get different amounts\./i.test(evidence)) return "القيم المعروضة للمكافآت تخص الممالك المتقدمة التي وصل فيها مركز المدينة إلى المستوى 30، وقد تختلف الكميات في الممالك الأحدث.";
  if (/Speedup tasks count the speedup items you use\./i.test(evidence)) return "تُحتسب نقاط مهام التسريع وفق عناصر التسريع التي تستخدمها.";
  if (/Six themed days over 6\.5 days, alliance against alliance/i.test(evidence)) return "تستمر الفعالية 6.5 أيام، وتتضمن ستة أيام من المهام الموضوعية بين تحالفين.";
  if (/Your points count for your alliance and unlock daily progress rewards/i.test(evidence)) return "تُضاف نقاطك إلى رصيد تحالفك وتساهم في فتح مكافآت التقدم اليومية.";
  return translateKnownTerms(item?.detail || "");
}

function cleanAllianceBrawlSectionQuality(data) {
  const stats = { rankingRewardsRemoved: 0, generalNotesRemoved: 0, genericNotesRemoved: 0, genericStrategiesRemoved: 0, duplicateNotesRemoved: 0, inaccurateNotesCorrected: 0, tipsTranslated: 0, tipsRemoved: 0, staminaItemsRemoved: 0, englishItemsRemoved: 0 };
  // شرط العضوية عند بدء المطابقة قاعدة أهلية، وليس تعارضاً بين المصادر.
  const membershipConflictPattern = /Only governors? who remain in the alliance at the moment the matchmaking phase begins|Only Governors? in the alliance at the moment the matchmaking phase starts|Governors in the alliance at the start of the event matchmaking can earn points|Members that join afterwards will not be able to participate in the Alliance Brawl/i;
  const conflictsBefore = Array.isArray(data.conflicts) ? data.conflicts : [];
  const membershipRules = conflictsBefore.filter(item =>
    membershipConflictPattern.test(String(item?.evidence || ""))
  );
  data.conflicts = conflictsBefore.filter(item =>
    !membershipConflictPattern.test(String(item?.evidence || ""))
  );
  if (membershipRules.length) {
    data.generalNotes = [
      ...(Array.isArray(data.generalNotes) ? data.generalNotes : []),
      ...membershipRules.map(item => ({
        ...item,
        detail: "يشترط للمشاركة في مواجهة التحالف أن يكون الحاكم عضواً في التحالف عند بدء مرحلة المطابقة."
      }))
    ];
    stats.membershipRulesMovedFromConflicts = membershipRules.length;
  } else {
    stats.membershipRulesMovedFromConflicts = 0;
  }

  const rewardEvidence = /\b(?:rewards?|receive|receives|received|bonus|prizes?|rewarded|gets? rewards?)\b/i;
  const promotionalEvidence = /Join thousands of players|comprehensive guide|complete day-by-day guide|mastered the Alliance Brawl/i;
  const rankingBefore = Array.isArray(data.rankingRewards) ? data.rankingRewards : [];
  const memberRewardEligibility = rankingBefore.filter(item =>
    /Alliance Daily Rewards, Alliance Star Rewards, and Ranking Rewards are only distributed to current members of the alliance at the time of tally/i.test(String(item?.evidence || ""))
  );
  if (memberRewardEligibility.length) {
    data.generalNotes = [
      ...(Array.isArray(data.generalNotes) ? data.generalNotes : []),
      ...memberRewardEligibility.map(item => ({
        ...item,
        detail: "تُصرف المكافآت اليومية ومكافآت نجوم التحالف ومكافآت الترتيب للأعضاء الموجودين في التحالف وقت احتساب النتائج فقط.",
      })),
    ];
  }
  data.rankingRewards = rankingBefore.filter(item => {
    const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
    const detail = String(item?.detail || "");
    const isMemberEligibility = /Alliance Daily Rewards, Alliance Star Rewards, and Ranking Rewards are only distributed to current members of the alliance at the time of tally/i.test(evidence);
    const isRealRewardEvidence = rewardEvidence.test(evidence) && !promotionalEvidence.test(evidence) && !isMemberEligibility;
    const isDeterministicReward = /Top contributing players from both alliances receive bonus rewards|Additionally, all players will receive base rewards|Performance rewards based on alliance ranking and Star Rating|Alliance rewards based on daily performance/i.test(evidence);
    const keep = isRealRewardEvidence || isDeterministicReward;
    if (!keep) stats.rankingRewardsRemoved++;
    return keep && !/المركز الأول:\s*4 قرون/i.test(detail);
  });

  const notesBefore = Array.isArray(data.generalNotes) ? data.generalNotes : [];
  data.generalNotes = notesBefore.filter(item => {
    const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
    const detail = String(item?.detail || "");
    const falseDuration = /Your complete day-by-day guide for the KING SHOT Alliance Brawl event|The Alliance Brawl is a 6-day event/i.test(evidence) ||
      /يستمر الحدث لمدة 7 أيام|تستمر الفعالية 7 أيام/i.test(detail);
    const unsupportedHornReward = /Join thousands of players who have mastered the Alliance Brawl/i.test(evidence) &&
      /قرون|أبواق|مكافآت/i.test(detail);
    const incompleteStarCondition = /If your alliance with 10 or more stars claimed victory/i.test(evidence);
    const irrelevantVideoPromotion = /Watch the full strategy breakdown with timestamps for each stage/i.test(evidence);
    const genericScoringSummary = /Completing tasks like escorting or raiding caravans, troop training, building upgrades, hero\/gear improvements, spending gems, earning top up points or gathering resources\/intels all contribute toward your total points/i.test(evidence);
    const misplacedTip = /It is highly recommended that you save all (?:of )?your Intel Missions for Tuesday and Thursday|This is the day to use any and all resources you have left|This day is a fantastic opportunity to use all the stamina you\x27ve been saving/i.test(evidence);
    const genericRankingPlaceholder =
      /The goal is to earn more ['"]?horns['"]? than the opposing alliance/i.test(evidence) ||
      /The final day is worth the most/i.test(evidence) ||
      /This is a great day to use your construction and research speedups/i.test(evidence) ||
      /This is a very important day in the Alliance Brawl/i.test(evidence);
    if (falseDuration || unsupportedHornReward || incompleteStarCondition || irrelevantVideoPromotion || genericRankingPlaceholder) stats.generalNotesRemoved++;
    if (genericScoringSummary || genericRankingPlaceholder) stats.genericNotesRemoved++;
    if (misplacedTip) stats.duplicateNotesRemoved++;
    return !falseDuration && !unsupportedHornReward && !incompleteStarCondition && !irrelevantVideoPromotion && !genericScoringSummary && !misplacedTip && !genericRankingPlaceholder;
  }).map(item => {
    const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
    let detail = String(item?.detail || "");
    if (/This day is about troop completion\s*,?\s*not just using speedups/i.test(evidence)) {
      detail = "يركّز هذا اليوم على إكمال تدريب القوات، وليس على استخدام عناصر التسريع وحدها.";
      stats.inaccurateNotesCorrected++;
    } else if (/Members that join afterwards will not be able to participate/i.test(evidence)) {
      detail = "لا يستطيع اللاعبون الذين ينضمون إلى التحالف بعد بدء المطابقة المشاركة في الفعالية.";
      stats.inaccurateNotesCorrected++;
    } else if (/You must be a member of an alliance before matchmaking|Your alliance needs to be ranked among the top alliances by power/i.test(evidence)) {
      detail = "يشترط أن يكون التحالف ضمن أفضل 20 تحالفاً في المملكة من حيث القوة للمشاركة في الفعالية.";
    } else if (/Up to 13 Horns/i.test(evidence)) {
      detail = "يتاح توزيع ما يصل إلى 13 بوقاً خلال مواجهات الفعالية.";
    } else if (/Earn horns by winning daily showdowns/i.test(evidence)) {
      detail = "يُمنح التحالف بوقاً عند الفوز بكل مواجهة يومية."; 
    } else if (/Each daily win awards horns, and the alliance with at least 7 of the 13 available horns wins the match/i.test(evidence)) {
      detail = "يُمنح التحالف أبواقاً عند الفوز بالمواجهات اليومية، ويفوز التحالف الذي يجمع 7 أبواق على الأقل من أصل 13.";
    } else if (/Stage I: Rise of the City \(1 Horn\)/i.test(evidence)) {
      detail = "اليوم الأول مخصص لصعود المدينة، ويُمنح التحالف الفائز فيه بوقاً واحداً.";
    } else if (/Stage II: Hero Development \(2 Horns\)/i.test(evidence)) {
      detail = "اليوم الثاني مخصص لتطوير الأبطال، ويُمنح التحالف الفائز فيه بوقين.";
    } else if (/It is highly recommended that you save all (?:of )?your Intel Missions for Tuesday and Thursday/i.test(evidence)) {
      detail = "احتفظ بمهام الاستخبارات لاستخدامها يومي الثلاثاء والخميس.";
    } else if (/The goal is to outscore the opposing alliance across each day and overall/i.test(evidence)) {
      detail = "الهدف هو جمع نقاط أكثر من التحالف المنافس يومياً وفي إجمالي الفعالية، عبر إكمال أكبر عدد ممكن من أهدافها.";
    } else if (/All rewards will be distributed at 12:00 UTC on Sunday/i.test(evidence)) {
      detail = "تُوزّع جميع المكافآت يوم الأحد الساعة 12:00 بالتوقيت العالمي.";
    } else if (/Alliance Daily Rewards, Alliance Star Rewards, and Ranking Rewards are only distributed to current members/i.test(evidence)) {
      detail = "تُمنح المكافآت اليومية ومكافآت نجوم التحالف ومكافآت الترتيب للأعضاء الموجودين في التحالف وقت احتساب النتائج فقط.";
    } else if (/All members will receive (?:this )?reward,? which helps the growth of the alliance/i.test(evidence)) {
      detail = "يحصل جميع أعضاء التحالف على مكافأة تسهم في تطوير التحالف.";
    } else if (/Kingdom day is the age of your kingdom/i.test(evidence)) {
      detail = "يتأثر محتوى الفعالية بعمر المملكة.";
    } else if (/Promoting troops scores the difference between the training points of the two tiers/i.test(evidence)) {
      detail = "عند ترقية الجنود، تُحتسب نقاط الفرق بين نقاط تدريب مستوى الجندي الجديد والمستوى السابق.";
    }
    if (/Returning to the original alliance from the start of matchmaking allows you to continue earning points/i.test(evidence)) {
      detail = "إذا عدت إلى تحالفك الأصلي الذي كنت فيه عند بدء المطابقة، يمكنك مواصلة كسب النقاط لصالحه.";
    } else if (/points earned in other alliances during the event won't count towards your original alliance's points/i.test(evidence)) {
      detail = "النقاط التي تكسبها أثناء وجودك في تحالفات أخرى لا تُضاف إلى رصيد تحالفك الأصلي ولا تدخل في ترتيبه، حتى بعد العودة إليه.";
    }
    if (detail !== String(item?.detail || "")) stats.tipsTranslated++;
    return { ...item, detail: translateKnownTerms(detail) };
  });

  const tipsBefore = Array.isArray(data.tips) ? data.tips : [];
  data.tips = tipsBefore.filter(item => {
    const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
    if (/Only Governors? in the alliance at the moment the matchmaking phase starts|Governors in the alliance at the start of the event matchmaking can earn points|Please remain in the alliance you wish to participate/i.test(evidence)) {
      stats.tipsRemoved++;
      return false;
    }
    return true;
  }).map(item => {
    const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
    let detail = String(item?.detail || "");
    if (/save all (?:of )?your Intel Missions for Tuesday and Thursday/i.test(evidence)) {
      detail = "احتفظ بمهام الاستخبارات لاستخدامها يومي الثلاثاء والخميس.";
      stats.tipsTranslated++;
    } else if (/Speedup tasks count the speedup items you use\. Finishing instantly with Gems does not count/i.test(evidence)) {
      detail = "تُحتسب نقاط التسريع عند استخدام عناصر التسريع نفسها؛ أما الإنهاء الفوري بالجواهر فلا يمنح نقاط هذه المهام.";
      stats.tipsTranslated++;
    }
    if (/[A-Za-z]{3,}/.test(detail) && !/\b(?:UTC|Truegold|Mithril|Widget)\b/.test(detail)) {
      stats.tipsRemoved++;
      return null;
    }
    return { ...item, detail: translateKnownTerms(detail) };
  }).filter(Boolean);

  const strategiesBefore = Array.isArray(data.strategies) ? data.strategies : [];
  data.strategies = strategiesBefore.filter(item => {
    const detail = String(item?.detail || "");
    const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
    if (/This is the day to use any and all resources you have left/i.test(evidence)) {
      stats.genericStrategiesRemoved++;
      return false;
    }
    if (/[A-Za-z]{3,}/.test(detail) && !/\b(?:UTC|Truegold|Mithril|Widget)\b/.test(detail)) {
      stats.englishItemsRemoved++;
      return false;
    }
    return true;
  }).map(item => ({ ...item, detail: translateKnownTerms(item.detail) }));

  const staminaBefore = Array.isArray(data.staminaInformation) ? data.staminaInformation : [];
  data.staminaInformation = staminaBefore.filter(item => {
    const evidence = String(item?.evidence || "");
    const detail = String(item?.detail || "");
    const relevant = /\b(?:stamina|energy|energy points)\b|\b(?:الطاقة|نقاط الطاقة)\b/i.test(evidence + " " + detail);
    if (!relevant) stats.staminaItemsRemoved++;
    return relevant;
  }).map(item => {
    const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
    let detail = String(item?.detail || "");
    if (/This day is a fantastic opportunity to use all the stamina you've been saving/i.test(evidence)) {
      detail = "وفّر طاقتك مسبقاً، واستخدمها في هذا اليوم لإكمال الأنشطة التي تمنح نقاط الفعالية.";
    }
    return { ...item, detail: translateKnownTerms(detail) };
  });

  data.strategies = data.strategies.map(item => {
    const evidence = String(item?.evidence || "").replace(/\s+/g, " ").trim();
    if (/Coordinate with your alliance to run terror rallies, use your remaining hero shards, enhance any gear you can, and burn through your last speedups/i.test(evidence)) {
      return { ...item, detail: "نسّق مع تحالفك لتنظيم حشود صيد وحوش الرعب، واستخدم شظايا الأبطال المتبقية، وطوّر المعدات المتاحة، واستفد من عناصر التسريع قبل انتهاء الفعالية." };
    }
    if (/The biggest points come from using Taming Marks to refine your pets, especially Advanced ones/i.test(evidence)) {
      return { ...item, detail: "استخدم علامات الترويض لتحسين الحيوانات الأليفة، وامنح العلامات المتقدمة أولوية لأنها تمنح نقاطاً أعلى." };
    }
    return { ...item, detail: translateKnownTerms(item.detail) };
  });

  data.rankingRewards = deduplicateInfoItems(data.rankingRewards);
  data.generalNotes = deduplicateInfoItems(data.generalNotes).filter(item => {
    const detail = String(item?.detail || "");
    const hasUntranslatedEnglish = /[A-Za-z]{3,}/.test(detail) &&
      !/\b(?:UTC|Truegold|Mithril|Widget)\b/.test(detail);
    if (hasUntranslatedEnglish) stats.englishItemsRemoved++;
    return !hasUntranslatedEnglish;
  });
  data.tips = deduplicateInfoItems(data.tips);
  data.strategies = deduplicateInfoItems(data.strategies);
  data.staminaInformation = deduplicateInfoItems(data.staminaInformation);
  return stats;
}

function recoverAllianceBrawlGuidance(data, sourceParts) {
  const definitions = [
    { target: "generalNotes", pattern: /You earn horns by winning (?:the )?daily showdown\.?/i, detail: "يحصل التحالف على بوق عند الفوز بالمواجهة اليومية." },
    { target: "generalNotes", pattern: /The goal is to outscore the opposing alliance across each day and overall\.?/i, detail: "الهدف هو جمع نقاط أكثر من التحالف المنافس يومياً وفي إجمالي الفعالية." },
    { target: "tips", pattern: /Speedup tasks count the speedup items you use\. Finishing instantly with Gems does not count\.?/i, detail: "تُحتسب نقاط التسريع عند استخدام عناصر التسريع نفسها؛ أما الإنهاء الفوري بالجواهر فلا يمنح نقاط هذه المهام." },
    { target: "tips", pattern: /It is highly recommended that you save all (?:of )?your Intel Missions for Tuesday and Thursday\.?/i, detail: "احتفظ بمهام الاستخبارات لاستخدامها يومي الثلاثاء والخميس." },
    { target: "staminaInformation", pattern: /This day is a fantastic opportunity to use all the stamina you've been saving\.?/i, detail: "وفّر طاقتك مسبقاً، واستخدمها في هذا اليوم لإكمال الأنشطة التي تمنح نقاط الفعالية." },
    { target: "strategies", pattern: /This is the day to use any and all resources you have left\.?/i, detail: "استفد من اليوم السادس لاستخدام ما تبقى لديك من الموارد في أنشطة الفعالية قبل انتهائها." },
    { target: "strategies", pattern: /Coordinate with your alliance to run terror rallies, use your remaining hero shards, enhance any gear you can, and burn through your last speedups\.?/i, detail: "نسّق مع تحالفك لتنظيم حشود صيد وحوش الرعب، واستخدم شظايا الأبطال المتبقية، وطوّر المعدات المتاحة، واستفد من عناصر التسريع قبل انتهاء الفعالية." },
  ];
  const recovered = [];
  for (const definition of definitions) {
    const found = findExactSourceEvidence(sourceParts, definition.pattern);
    if (!found) continue;
    const current = Array.isArray(data[definition.target]) ? data[definition.target] : [];
    const evidenceKey = normalizeTextForComparison(found.evidence);
    if (current.some(item => normalizeTextForComparison(item?.evidence || "") === evidenceKey)) continue;
    current.push({ detail: definition.detail, evidence: found.evidence, source: found.source });
    data[definition.target] = deduplicateInfoItems(current);
    recovered.push(definition.target);
  }
  return recovered;
}

function sourcePartContainsEvidence(part, evidence) {
  const normalizedEvidence = normalizeTextForComparison(evidence || "");
  if (!normalizedEvidence) return false;
  const sourceText = normalizeTextForComparison([part?.text || "", part?.structuredText || ""].join("\n"));
  return Boolean(sourceText && sourceText.includes(normalizedEvidence));
}

function buildGroundedEventDescription(data, slug, sourceParts) {
  if (slug === "alliance-brawl") {
    const hasVerifiedScoring = (Array.isArray(data.pointRules) ? data.pointRules : [])
      .some(item => String(item.evidence || "").trim() && (sourceParts || []).some(part =>
        sourcePartContainsEvidence(part, item.evidence)
      ));
    const hasVerifiedOutcomeRewards = (Array.isArray(data.rewards) ? data.rewards : [])
      .concat(Array.isArray(data.rankingRewards) ? data.rankingRewards : [])
      .some(item => /alliance ranking|star rating|victorious alliance|winning|Top contributing players from both alliances receive bonus rewards|Additionally, all players will receive base rewards|Alliance rewards based on daily performance/i.test(String(item.evidence || "")));
    if (hasVerifiedScoring) {
      const sixThemedDays = (sourceParts || []).some(part =>
        sourcePartContainsEvidence(part, "Six themed days over 6.5 days, alliance against alliance")
      );
      const rewardContext = hasVerifiedOutcomeRewards
        ? "وتُمنح مكافآت إضافية لأفضل المساهمين، مع مكافآت أعلى للتحالف المنتصر."
        : "وتعتمد نتيجة المواجهة على أداء التحالفين ومجموع النقاط.";
      return sixThemedDays
        ? "مواجهة التحالف منافسة بين تحالفين تمتد 6.5 أيام، وتتضمن ستة أيام من المهام اليومية المتغيرة. يجمع اللاعبون النقاط عبر أنشطة مثل تطوير المباني وتسريع البناء والبحث والتدريب وجمع الموارد وتدريب الحيوانات الأليفة ومواجهة الوحوش، وتُضاف النقاط إلى رصيد التحالف. " + rewardContext
        : "مواجهة التحالف منافسة بين تحالفين، يجمع اللاعبون خلالها النقاط عبر أنشطة متنوعة تشمل التطوير والتسريعات وجمع الموارد وتدريب الجنود ومواجهة الوحوش. " + rewardContext;
    }
  }

  const rawEventName = String(
    data.eventName || getArabicEventName(slug) || ""
  ).trim();
  const eventLabel = /[\u0600-\u06FF]/.test(rawEventName)
    ? `فعالية ${rawEventName}`
    : "هذه الفعالية";

  const tasks = deduplicateInfoItems(
    Array.isArray(data.tasks) ? data.tasks : []
  )
    .filter(item => {
      const evidence = normalizeTextForComparison(item.evidence || "");
      return evidence && (sourceParts || []).some(part =>
        sourcePartContainsEvidence(part, item.evidence)
      );
    })
    .map(item => String(item.detail || "").trim())
    .filter(Boolean);

  if (tasks.length > 0) {
    const shownTasks = tasks.slice(0, 3);
    const remaining = tasks.length - shownTasks.length;
    let description = `${eventLabel} تعتمد على تنفيذ المهام التالية: ${shownTasks.join("؛ ")}`;

    if (remaining === 1) {
      description += "، بالإضافة إلى مهمة أخرى";
    } else if (remaining === 2) {
      description += "، بالإضافة إلى مهمتين أخريين";
    } else if (remaining > 2) {
      description += `، بالإضافة إلى ${remaining} مهام أخرى`;
    }

    if (Array.isArray(data.milestones) && data.milestones.length > 0) {
      description += "، وجمع النقاط لبلوغ عتبات مراحل المكافآت";
    }

    return `${description}.`;
  }

  const generalNotes = deduplicateInfoItems(
    Array.isArray(data.generalNotes) ? data.generalNotes : []
  ).filter(item => {
    const evidence = normalizeTextForComparison(item.evidence || "");
    return evidence && (sourceParts || []).some(part =>
      normalizeTextForComparison(part.text || "").includes(evidence)
    ) && String(item.detail || "").trim();
  });

  const pointRules = deduplicateInfoItems(
    Array.isArray(data.pointRules) ? data.pointRules : []
  )
    .filter(item => {
      const evidence = normalizeTextForComparison(item.evidence || "");
      return evidence && (sourceParts || []).some(part =>
        sourcePartContainsEvidence(part, item.evidence)
      );
    })
    .map(item => String(item.detail || "").trim())
    .filter(Boolean);

  // Prefer an overview grounded in scoring mechanics over a scheduling note.
  if (pointRules.length > 0) {
    return `${eventLabel} تعتمد على كسب النقاط من أنشطة متعددة، منها: ${pointRules.slice(0, 3).join("؛ ")}.`;
  }

  if (generalNotes.length > 0) {
    const informativeNote = generalNotes.find(item =>
      !/(?:يبدأ|تبدأ|بعد انتهاء|في الساعة|يوم الأحد|موعد|توقيت)/.test(String(item.detail || ""))
    );
    if (informativeNote) return `${eventLabel}: ${informativeNote.detail.trim()}`;
  }

  return null;
}

function normalizeEventDescription(value, data, slug, sourceParts) {
  if (typeof value === "string" && value.trim()) {
    const description = translateKnownTerms(value)
      .replace(/\s{2,}/g, " ")
      .trim();

    if (/[\u0600-\u06FF]/.test(description)) {
      return description;
    }
  }

  return buildGroundedEventDescription(data, slug, sourceParts);
}

function findExactSourceEvidence(sourceParts, pattern) {
  for (const part of sourceParts || []) {
    const text = String(part.text || "");
    const match = text.match(pattern);
    if (match && match[0]) {
      return {
        evidence: match[0].trim(),
        source: part.source,
      };
    }
  }
  return null;
}

function applyGovernorDuelSourceFacts(data, sourceParts) {
  const factDefinitions = [
    {
      key: "eventOverview",
      pattern: /Governor Duel is a solo 3v3 event with one reported signup day followed by six battle days\./i,
      detail: "مبارزة الحاكم فعالية فردية بنظام 3 ضد 3، يلي يوم التسجيل فيها ستة أيام للقتال.",
      target: "generalNotes",
    },
    {
      key: "registration",
      pattern: /Community guides describe individual registration, setup of three squads, and six daily battle days\./i,
      detail: "يكون التسجيل فردياً، مع إعداد ثلاثة فرق قبل أيام القتال الستة.",
      target: "generalNotes",
    },
    {
      key: "squadOrder",
      pattern: /Each challenge pairs the three squads in order/i,
      detail: "تُجرى مواجهات الفرق الثلاثة بالترتيب نفسه في كل تحدٍ.",
      target: "generalNotes",
    },
    {
      key: "winPointRule",
      pattern: /each winning squad earns one Win Point and a loss costs no points/i,
      detail: "كل فريق يفوز في المواجهة يحصل على نقطة فوز واحدة، ولا تُخصم نقاط عند الخسارة.",
      target: "pointRules",
    },
    {
      key: "dailyChallengeLimit",
      pattern: /Guides report up to 10 challenges per day and no troop losses\./i,
      detail: "يسمح بخوض ما يصل إلى 10 تحديات في اليوم الواحد.",
      target: "generalNotes",
    },
    {
      key: "noTroopLosses",
      pattern: /Guides report up to 10 challenges per day and no troop losses\./i,
      detail: "لا تُفقد القوات عند خوض تحديات هذه الفعالية.",
      target: "generalNotes",
    },
    {
      key: "historicalSchedule",
      pattern: /The first-round signup and battle window is historical, not a future schedule\./i,
      detail: "تواريخ التسجيل والقتال المذكورة تخص الجولة الأولى السابقة، ولا تمثل موعداً مستقبلياً.",
      target: "generalNotes",
    },
    {
      key: "hotfix",
      pattern: /The 2026-11-16 hotfix fixed a formation issue for some players\./i,
      detail: "أصلح تحديث 16 نوفمبر 2026 مشكلة في تشكيل الفرق لدى بعض اللاعبين.",
      target: "generalNotes",
    },
    {
      key: "activeEventCenter",
      pattern: /Grouping, daily reset, kingdom eligibility, exact challenge hours and reward tiers should be checked in the active event center\./i,
      detail: "تحقق من المجموعات وإعادة التعيين اليومية وأهلية المملكة وساعات التحديات ودرجات المكافآت من مركز الفعالية النشط.",
      target: "tips",
    },
  ];

  const rebuilt = {
    generalNotes: [],
    pointRules: [],
    tips: [],
  };
  const recoveredKeys = [];

  for (const definition of factDefinitions) {
    const found = findExactSourceEvidence(sourceParts, definition.pattern);
    if (!found) continue;

    rebuilt[definition.target].push({
      detail: definition.detail,
      evidence: found.evidence,
      source: found.source,
    });
    recoveredKeys.push(definition.key);
  }

  // لا نضع آليات اللعب والحدود العامة في قائمة المهام.
  // هذه الصفحة لا تعرض مهاماً مستقلة تمنح نقاطاً لكل مهمة.
  data.tasks = [];
  data.pointRules = rebuilt.pointRules;
  data.generalNotes = rebuilt.generalNotes;
  data.tips = rebuilt.tips;
  data.milestones = [];
  data.milestoneRewards = [];
  data.rankingRewards = [];
  data.rewards = [];
  data.staminaInformation = [];
  data.strategies = [];
  data.conflicts = [];
  data.missingInformation = [];

  data._governorDuelFactsRebuilt = recoveredKeys.length > 0;
  data._governorDuelFactsRecovered = recoveredKeys;
  data._governorDuelFactsExpected = factDefinitions.map(item => item.key);
  return recoveredKeys;
}

/* رفض عناصر المهام العامة أو التي تعيد صياغة قواعد النقاط فقط. */
function isGroundedPlayerTask(item) {
  const evidence = String(item?.evidence || "").trim();
  const detail = String(item?.detail || "").trim();
  if (!evidence || !detail) return false;

  // فقرة قواعد النقاط أو وصف توفر المهام ليست مهمة لاعب مستقلة.
  if (/\b\d[\d,]*\s+points?\s+(?:per|for)\b/i.test(evidence)) {
    return false;
  }
  if (/^(?:there are different tasks available|tasks? (?:are|available)|missions? (?:are|available))/i.test(evidence)) {
    return false;
  }

  // لا نقبل إلا دليلاً يصف فعلاً يمكن للاعب تنفيذه.
  const actionPattern = /\b(?:defeat|kill|hunt|call rally|use|spend|consume|upgrade|research|train|construct|gather|collect|complete|participate|win|challenge|dispatch|send)\b/i;
  const arabicActionPattern = /(?:اهزم|هزيمة|اقتل|اصطياد|استدعاء|استخدم|إنفاق|استهلاك|ترقية|ابحث|تدريب|تشييد|اجمع|أكمل|شارك|فز|أرسل)/;
  return actionPattern.test(evidence) || arabicActionPattern.test(detail);
}

function normalizeEventAnalysis(data, sourceParts, slug) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("AI analysis is not a JSON object");
  }

  if (
    !data.eventGeneral ||
    typeof data.eventGeneral !== "object" ||
    Array.isArray(data.eventGeneral)
  ) {
    data.eventGeneral = {};
  }

  if (EVENT_ARABIC_NAMES[slug] || EVENT_NAME_ALIASES[slug]?.length) {
    data.eventName = getArabicEventName(slug);
  }

  for (const key of INFO_ARRAY_KEYS) {
    if (!Array.isArray(data.eventGeneral[key])) {
      data.eventGeneral[key] = [];
    }

    data.eventGeneral[key] = deduplicateInfoItems(
      data.eventGeneral[key]
    );
  }

  for (const key of LEGACY_ARRAY_KEYS) {
    if (!Array.isArray(data[key])) data[key] = [];
    data[key] = deduplicateInfoItems(data[key]);
  }
  if (!Array.isArray(data.rewards)) data.rewards = [];
  if (!Array.isArray(data.strategies)) data.strategies = [];
  data.rewards = deduplicateInfoItems(data.rewards);
  data.strategies = deduplicateInfoItems(data.strategies);

  /*
   * إعادة بناء المهام من المصدر عندما تكون موجودة.
   * هذا يفصل المهمة الأولى والثانية حتى لو دمجهما النموذج.
   */
  const sourceTasks = extractTasksFromSourceText(sourceParts);
  const modelTasks = data.tasks.map(item => ({
    ...item,
    detail: normalizeTaskDetail(item),
  }));

  let acceptedModelTasks = [];
  if (slug === "alliance-brawl") {
    acceptedModelTasks = [];
    data.tasks = sourceTasks;
  } else if (sourceTasks.length > 0) {
    const sourceEvidence = new Set(
      sourceTasks.map(item =>
        normalizeTextForComparison(item.evidence)
      )
    );

    acceptedModelTasks = modelTasks.filter(item => {
      const evidenceKey = normalizeTextForComparison(item.evidence);
      return isGroundedPlayerTask(item) &&
        (!evidenceKey || !sourceEvidence.has(evidenceKey));
    });

    data.tasks = deduplicateInfoItems([
      ...sourceTasks,
      ...acceptedModelTasks,
    ]);
  } else {
    acceptedModelTasks = modelTasks.filter(isGroundedPlayerTask);
    data.tasks = deduplicateInfoItems(acceptedModelTasks);
  }
  // Model copies of source-reconstructed tasks are replacements, not invalid tasks.
  // Count only model items that fail the grounded player-action test as non-task removals.
  const nonTaskModelItemsRemoved = modelTasks.filter(
    item => !isGroundedPlayerTask(item)
  ).length;
  const sourceTaskEvidence = new Set(
    sourceTasks.map(item => normalizeTextForComparison(item.evidence))
  );
  const duplicateModelTasksReplacedBySource = modelTasks.filter(item =>
    isGroundedPlayerTask(item) &&
    sourceTaskEvidence.has(normalizeTextForComparison(item.evidence))
  ).length;

  data.rankingRewards = data.rankingRewards
    .filter(item => !/All members will receive this reward/i.test(String(item.evidence || "")))
    .map(item => ({...item,detail:/Performance rewards based on alliance ranking and Star Rating/i.test(String(item.evidence||""))?"تُحدد مكافآت الأداء وفق ترتيب التحالف وتقييم النجوم، ويؤثر الفوز في مستوى المكافآت النهائية.":translateKnownTerms(item.detail)}));
  if(slug==="alliance-brawl")data.rankingRewards=deduplicateInfoItems([...data.rankingRewards,...extractAllianceBrawlRankingRewards(sourceParts)]);
  const misclassifiedRankingItemsMoved = slug === "alliance-brawl"
    ? cleanAllianceBrawlRankingRewards(data)
    : 0;

  data.staminaInformation = data.staminaInformation
    .filter(item => !(slug === "alliance-brawl" && /Duration:\s*6\.5 days total|Duration:\s*\d+(?:\.\d+)? days total/i.test(String(item.evidence || ""))))
    .map(item => ({
      ...item,
      detail: slug === "alliance-brawl" && /Speedup tasks count the speedup items you use/i.test(String(item.evidence || ""))
        ? "تُحتسب نقاط مهام التسريع وفق عناصر التسريع التي تستخدمها."
        : translateKnownTerms(item.detail),
    }));

  data.tips = data.tips
    .filter(item => !/^(?:Play the Game|Our Socials|Visit (?:the )?(?:game|website|page)|قم بزيارة صفحة (?:التحالف|اللعبة))$/i.test(
      String(item.evidence || "").trim()
    ))
    .filter(item => !(slug === "alliance-brawl" && /Only Governors? in the alliance at the moment the matchmaking phase starts|Only governors? in the alliance at the moment the matchmaking phase starts|Governors in the alliance at the start of the event matchmaking can earn points/i.test(String(item.evidence || ""))))
    .map(item => ({
      ...item,
      detail: slug === "alliance-brawl" && /Rewards are shown for Town Center 30 in the most advanced kingdoms/i.test(String(item.evidence || ""))
        ? "القيم المعروضة للمكافآت تخص الممالك المتقدمة التي وصل فيها مركز المدينة إلى المستوى 30، وقد تختلف الكميات في الممالك الأحدث."
        : translateKnownTerms(item.detail),
    }));

  if (slug === "defeat-nearby-beasts") {
    data.tips = deduplicateInfoItems([
      ...data.tips,
      ...extractBeastHuntTipsFromSources(sourceParts),
    ]);
  }

  const beastHuntSectionCleanup = slug === "defeat-nearby-beasts"
    ? cleanBeastHuntSections(data)
    : { misclassifiedRankingItemsMoved: 0, duplicateTipsRemoved: 0 };

  if (slug === "alliance-brawl") {
    data.strategies = data.strategies.filter(item =>
      !/Only Governors? in the alliance at the moment the matchmaking phase starts|Only governors? in the alliance at the moment the matchmaking phase starts|Governors in the alliance at the start of the event matchmaking can earn points/i.test(String(item.evidence || ""))
    );
  }

  data.generalNotes = data.generalNotes.map(item => ({
    ...item,
    detail: slug === "alliance-brawl"
      ? translateAllianceBrawlGeneralNote(item)
      : translateKnownTerms(item.detail),
  }));
  const notesByDetail = new Map();
  for (const item of data.generalNotes) {
    const key = normalizeTextForComparison(item.detail);
    if (!key) continue;
    if (!notesByDetail.has(key)) {
      notesByDetail.set(key, item);
    } else {
      const current = notesByDetail.get(key);
      current.supportingSources = [...new Set([
        current.source,
        ...(current.supportingSources || []),
        item.source,
        ...(item.supportingSources || []),
      ].filter(Boolean))];
    }
  }
  data.generalNotes = [...notesByDetail.values()];
  if (slug === "alliance-brawl") {
    const eligibility = data.generalNotes.filter(item =>
      /Only governors? in the alliance at the moment the matchmaking phase starts|Only Governors in the alliance at the moment the matchmaking phase starts|Governors in the alliance at the start of the event matchmaking can earn points|Only Governors in the alliance at the moment the matchmaking phase starts/i.test(String(item.evidence || ""))
    );
    if (eligibility.length > 1) {
      const canonical = {
        ...eligibility[0],
        detail: "يشترط للمشاركة واحتساب النقاط والظهور في الترتيب أن يكون الحاكم عضواً في التحالف عند بدء المطابقة، الساعة 23:00 بالتوقيت العالمي يوم الأحد.",
        supportingSources: [...new Set(eligibility.flatMap(item => [item.source, ...(item.supportingSources || [])]).filter(Boolean))],
      };
      const evidenceSet = new Set(eligibility.map(item => item.evidence));
      data.generalNotes = data.generalNotes.filter(item => !evidenceSet.has(item.evidence));
      data.generalNotes.push(canonical);
    }
  }

  data.eventGeneral.rewards = data.eventGeneral.rewards.map(item => ({
    ...item,
    detail: translateKnownTerms(item.detail),
  }));

  const milestoneRecovery = rebuildMilestonesFromSources(
    data,
    sourceParts
  );

  ensureTaskPointRules(data);
  const sourcePointRules = extractPointRulesFromSourceText(sourceParts);
  // Prefer exact source rows over generic AI paraphrases whenever available.
  data.pointRules = sourcePointRules.length
    ? sourcePointRules
    : deduplicateInfoItems(data.pointRules);
  const aggregatePointRulesRemoved = removeAggregatePointRules(data);

  normalizeStaminaStrategy(data);

  /*
   * ملء الأقسام العامة من البيانات الموحدة حتى لا تبقى
   * فارغة عندما تكون المعلومات موجودة في الأقسام الرئيسية.
   */
  data.eventGeneral.tasks = deduplicateInfoItems(data.tasks);
  data.eventGeneral.pointRules = deduplicateInfoItems(data.pointRules);
  data.eventGeneral.rewards = deduplicateInfoItems([
    ...data.milestoneRewards,
    ...data.rankingRewards,
    ...data.eventGeneral.rewards,
  ]);

  for (const key of INFO_ARRAY_KEYS) {
    data.eventGeneral[key] = deduplicateInfoItems(
      data.eventGeneral[key]
    );
  }

  for (const key of LEGACY_ARRAY_KEYS) {
    data[key] = deduplicateInfoItems(
      data[key].map(item => ({
        ...item,
        detail: translateKnownTerms(item.detail),
      }))
    );
  }

  for (const key of INFO_ARRAY_KEYS) {
    data.eventGeneral[key] = deduplicateInfoItems(
      data.eventGeneral[key].map(item => ({
        ...item,
        detail: translateKnownTerms(item.detail),
      }))
    );
  }

  // إصلاح عنوان general information إذا كان الدليل يحتوي وصفاً موثقاً للفعالية.
  const genericGeneralNotesRepaired = repairGenericGeneralNotes(data);

  // إسقاط أسماء الأقسام العامة التي أعادها النموذج بدلاً من معلومة فعلية.
  const genericPlaceholdersRemoved = removeGenericPlaceholderItems(data);
  const lowSignalItemsRemoved = removeLowSignalEventItems(data, slug);
  aggregatePointRulesRemoved.push(...removeAggregatePointRules(data));

  // لا نحتفظ بأي عنصر لا يمكن العثور على دليله في المصدر المحدد له.
  const unsupportedItemsRemoved = removeUnsupportedInfoItems(data, sourceParts);
  const allianceBrawlSectionQuality = slug === "alliance-brawl"
    ? cleanAllianceBrawlSectionQuality(data)
    : { rankingRewardsRemoved: 0, generalNotesRemoved: 0, tipsTranslated: 0, tipsRemoved: 0, staminaItemsRemoved: 0, englishItemsRemoved: 0 };
  const allianceBrawlGuidanceRecovered = slug === "alliance-brawl"
    ? recoverAllianceBrawlGuidance(data, sourceParts)
    : [];
  // التنظيف بعد استعادة الأدلة، لأن الاستعادة قد تعيد عناصر عامة أو مكافآت مكررة.
  const allianceBrawlPostRecoveryCleanup = slug === "alliance-brawl"
    ? (() => {
        const beforeRanking = Array.isArray(data.rankingRewards) ? data.rankingRewards : [];
        const seenRankingEvidence = new Set();
        let duplicateRankingRewardsRemoved = 0;
        data.rankingRewards = beforeRanking.filter(item => {
          const evidenceKey = normalizeTextForComparison(item?.evidence || "");
          const detailKey = normalizeTextForComparison(item?.detail || "");
          const key = evidenceKey || detailKey;
          if (!key || seenRankingEvidence.has(key)) {
            duplicateRankingRewardsRemoved++;
            return false;
          }
          seenRankingEvidence.add(key);
          return true;
        });
        const beforeStrategies = Array.isArray(data.strategies) ? data.strategies : [];
        let genericStrategiesRemoved = 0;
        data.strategies = beforeStrategies.filter(item => {
          const evidence = String(item?.evidence || "").replace(/\\s+/g, " ").trim();
          const genericLastDayAdvice = /This is the day to use any and all resources you have left/i.test(evidence);
          if (genericLastDayAdvice) genericStrategiesRemoved++;
          return !genericLastDayAdvice;
        });
        data.rankingRewards = deduplicateInfoItems(data.rankingRewards);
        data.strategies = deduplicateInfoItems(data.strategies);
        return { duplicateRankingRewardsRemoved, genericStrategiesRemoved };
      })()
    : { duplicateRankingRewardsRemoved: 0, genericStrategiesRemoved: 0 };
  const allianceBrawlGeneralNotesCleaned = slug === "alliance-brawl"
    ? cleanAllianceBrawlGeneralNotes(data)
    : 0;
  const governorDuelFactsRecovered = slug === "governor-duel"
    ? applyGovernorDuelSourceFacts(data, sourceParts)
    : [];

  // إعادة مزامنة جميع الأقسام العامة بعد حذف العناصر غير المسندة.
  // لا نسمح ببقاء نصائح أو استراتيجيات مختلفة عن الأقسام الرئيسية.
  data.eventGeneral.tasks = deduplicateInfoItems(data.tasks);
  data.eventGeneral.pointRules = deduplicateInfoItems(data.pointRules);
  data.eventGeneral.staminaInformation = deduplicateInfoItems(
    data.staminaInformation
  );
  data.eventGeneral.tips = deduplicateInfoItems(data.tips);
  data.eventGeneral.strategies = deduplicateInfoItems(data.strategies);
  data.eventGeneral.rewards = deduplicateInfoItems([
    ...data.rewards,
    ...data.milestoneRewards,
    ...data.rankingRewards,
  ]);

  const originalDescription = data.description;
  data.description = buildGroundedEventDescription(
    data,
    slug,
    sourceParts
  );
  if (slug === "governor-duel" && governorDuelFactsRecovered.length > 0) {
    const hasOverview = governorDuelFactsRecovered.includes("eventOverview");
    const hasPoints = governorDuelFactsRecovered.includes("winPointRule");
    const hasDailyLimit = governorDuelFactsRecovered.includes("dailyChallenges");
    const descriptionParts = [];
    if (hasOverview) {
      descriptionParts.push("فعالية فردية بنظام 3 ضد 3، يلي يوم التسجيل فيها ستة أيام للقتال");
    }
    if (hasPoints) {
      descriptionParts.push("يتواجه اللاعب بثلاثة فرق بالترتيب، ويحصل كل فريق فائز على نقطة فوز واحدة دون خصم نقاط عند الخسارة");
    }
    if (hasDailyLimit) {
      descriptionParts.push("يمكن خوض حتى 10 تحديات يومياً دون فقدان القوات");
    }
    data.description = descriptionParts.length
      ? `${descriptionParts.join(". ")}.`
      : null;
  }

  const originalDuration = data.duration;
  const sourceDuration = extractDurationFromSources(sourceParts);
  // Only publish a duration when it is explicitly recovered from source text.
  const governorDuelDurationOverride =
    slug === "governor-duel" && Boolean(sourceDuration);
  const selectedDuration = sourceDuration || null;
  data.duration = normalizeArabicDuration(selectedDuration);

  data.designMode = "single";
  data.designCount = 1;
  delete data.days;

  data._quality = {
    expectedMilestones: milestoneRecovery.expectedCount,
    recoveredMilestones: milestoneRecovery.recoveredCount,
    extractedRewardItems: milestoneRecovery.rewardCount,
    discardedModelMilestones: milestoneRecovery.discardedModelMilestones || 0,
    discardedModelMilestoneRewards: milestoneRecovery.discardedModelMilestoneRewards || 0,
    nonTaskModelItemsRemoved,
    duplicateModelTasksReplacedBySource,
    extractedTasksFromSources: sourceTasks.length,
    descriptionGenerated: !(
      typeof originalDescription === "string" && originalDescription.trim()
    ) && Boolean(data.description),
    durationNormalized: originalDuration !== data.duration,
    durationRecoveredFromSources: Boolean(sourceDuration),
    durationSourceOverride: Boolean(sourceDuration) && Boolean(originalDuration) &&
      normalizeTextForComparison(originalDuration) !== normalizeTextForComparison(sourceDuration),
    unsupportedItemsRemoved: unsupportedItemsRemoved.length,
    unsupportedItemPaths: unsupportedItemsRemoved,
    genericPlaceholdersRemoved: genericPlaceholdersRemoved.length,
    lowSignalItemsRemoved: lowSignalItemsRemoved.length,
    lowSignalItemPaths: lowSignalItemsRemoved,
    genericPlaceholderPaths: genericPlaceholdersRemoved,
    genericGeneralNotesRepaired: genericGeneralNotesRepaired.length,
    genericGeneralNoteRepairPaths: genericGeneralNotesRepaired,
    sourcePointRulesRecovered: sourcePointRules.length,
    allianceBrawlMilestonesRecovered:slug==="alliance-brawl"?extractAllianceBrawlMilestones(sourceParts).length:0,
    allianceBrawlTasksRecovered:slug==="alliance-brawl"?extractAllianceBrawlTasks(sourceParts).length:0,
    allianceBrawlRankingRulesRecovered:slug==="alliance-brawl"?extractAllianceBrawlRankingRewards(sourceParts).length:0,
    misclassifiedRankingItemsMoved,
    beastHuntSectionCleanup,
    allianceBrawlGeneralNotesCleaned,
    allianceBrawlPostRecoveryCleanup,
    allianceBrawlSectionQuality,
    allianceBrawlGuidanceRecovered,
    aggregatePointRulesRemoved: aggregatePointRulesRemoved.length,
    aggregatePointRulePaths: aggregatePointRulesRemoved,
    governorDuelFactsRecovered: governorDuelFactsRecovered.length,
    governorDuelFactKeysRecovered: governorDuelFactsRecovered,
    governorDuelFactsExpected: slug === "governor-duel" ? 9 : null,
    modelDescriptionDiscarded: Boolean(
      typeof originalDescription === "string" && originalDescription.trim() &&
      originalDescription !== data.description
    ),
  };

  return data;
}

function findUnmappedPointEvidence(data) {
  const warnings = [];
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const pointRules = Array.isArray(data.pointRules)
    ? data.pointRules
    : [];

  for (let index = 0; index < tasks.length; index++) {
    const task = tasks[index];

    const points = extractExplicitPointValue(
      `${task.detail || ""} ${task.evidence || ""}`
    );

    // المهام التي لا يذكر دليلها نقاطاً مباشرة لا تُعامل كأخطاء.
    // قواعد النقاط تُطلب فقط عندما يذكر النص قيمة نقاط صريحة.
    if (points === null) continue;

    const source = String(task.source || "");

    const mapped = pointRules.some(rule => {
      const rulePoints = extractExplicitPointValue(
        `${rule.detail || ""} ${rule.evidence || ""}`
      );

      return (
        rulePoints === points &&
        String(rule.source || "") === source &&
        String(rule.evidence || "") === String(task.evidence || "")
      );
    });

    if (!mapped) {
      warnings.push(`task_point_rule_missing:${index}`);
    }
  }

  return warnings;
}

function findMissingMilestones(data, sourceParts) {
  const expected = extractExpectedMilestones(sourceParts);
  const warnings = [];

  // بعض الفعاليات لا تحتوي على مراحل مكافآت؛ غياب الدليل ليس خطأ بحد ذاته.
  if (!expected.length) {
    return [];
  }

  const actual = new Map(
    (data.milestones || []).map(item => [
      `${extractMilestoneType(item) || "default"}:${extractMilestoneNumber(item)}`,
      item,
    ])
  );

  for (const milestone of expected) {
    const item = actual.get(`${milestone.type || "default"}:${milestone.number}`);

    if (!item) {
      warnings.push(`milestone_missing:${milestone.number}`);
      continue;
    }

    const detail = String(item.detail || "");
    const correct = new RegExp(
      `الهدف\\s*${milestone.points.toLocaleString("en-US")}\\s*نقطة`
    ).test(detail);

    if (!correct) {
      warnings.push(`milestone_target_mismatch:${milestone.number}`);
    }
  }

  return warnings;
}

function findMilestoneRewardWarnings(data, sourceParts) {
  const warnings = [];
  const expected = extractExpectedMilestones(sourceParts);

  for (const milestone of expected) {
    const expectedRewards = extractRewardsFromMilestoneEvidence(
      milestone.evidence
    );

    const reward = (data.milestoneRewards || []).find(
      item => extractMilestoneNumber(item) === milestone.number &&
        extractMilestoneType(item) === milestone.type
    );

    if (!reward) {
      warnings.push(`milestone_reward_missing:${milestone.number}`);
      continue;
    }

    if (!expectedRewards.length) {
      warnings.push(`milestone_reward_evidence_unreadable:${milestone.number}`);
      continue;
    }

    const detail = String(reward.detail || "");

    for (const expectedReward of expectedRewards) {
      if (!detail.includes(expectedReward.formatted)) {
        warnings.push(
          `milestone_reward_item_or_quantity_missing:${milestone.number}:${expectedReward.raw}`
        );
      }
    }

    const extractedCount = expectedRewards.length;

    if (
      (detail.match(/×/g) || []).length !== extractedCount
    ) {
      warnings.push(
        `milestone_reward_count_mismatch:${milestone.number}`
      );
    }
  }

  return warnings;
}

function findMissingSourceTasks(data, sourceParts) {
  const expectedTasks = extractTasksFromSourceText(sourceParts);
  const warnings = [];

  for (const expected of expectedTasks) {
    const found = (data.tasks || []).some(task =>
      normalizeTextForComparison(task.evidence) ===
        normalizeTextForComparison(expected.evidence) &&
      normalizeTextForComparison(task.detail) ===
        normalizeTextForComparison(expected.detail)
    );

    if (!found) {
      warnings.push(
        `source_task_missing:${normalizeTextForComparison(expected.evidence)}`
      );
    }
  }

  return warnings;
}

function findDuplicateStaminaStrategy(data) {
  const groups = [
    data.staminaInformation,
    data.tips,
    data.eventGeneral?.staminaInformation,
    data.eventGeneral?.tips,
    data.eventGeneral?.strategies,
  ];

  const matches = groups.flatMap(group =>
    (group || []).filter(item =>
      /Hunting Terrors[\s\S]*25 stamina[\s\S]*3 beasts[\s\S]*30 stamina/i.test(
        String(item.evidence || "")
      )
    )
  );

  return matches.length > 1
    ? ["stamina_strategy_duplicated"]
    : [];
}

function normalizeSourceReference(value) {
  return String(value || "")
    .trim()
    .replace(/\/+$/, "");
}

function isEvidenceSupportedBySource(item, sourceParts) {
  const evidence = normalizeTextForComparison(item?.evidence || "");
  const source = normalizeSourceReference(item?.source);
  if (!evidence || !source) return false;

  const matchingSource = (sourceParts || []).find(part =>
    normalizeSourceReference(part.source) === source
  );
  if (!matchingSource) return false;

  const sourceText = normalizeTextForComparison([matchingSource.text || "", matchingSource.structuredText || ""].join("\n"));
  return Boolean(sourceText && sourceText.includes(evidence));
}

function removeUnsupportedInfoItems(data, sourceParts) {
  const removed = [];
  const keys = [...new Set([...LEGACY_ARRAY_KEYS, ...INFO_ARRAY_KEYS])];

  for (const key of keys) {
    const items = Array.isArray(data?.[key]) ? data[key] : [];
    const kept = [];
    items.forEach((item, index) => {
      if (isEvidenceSupportedBySource(item, sourceParts)) {
        kept.push(item);
      } else {
        removed.push(`${key}[${index}]`);
      }
    });
    data[key] = kept;
  }

  if (data.eventGeneral && typeof data.eventGeneral === "object") {
    for (const key of INFO_ARRAY_KEYS) {
      const items = Array.isArray(data.eventGeneral[key])
        ? data.eventGeneral[key]
        : [];
      const kept = [];
      items.forEach((item, index) => {
        if (isEvidenceSupportedBySource(item, sourceParts)) {
          kept.push(item);
        } else {
          removed.push(`eventGeneral.${key}[${index}]`);
        }
      });
      data.eventGeneral[key] = kept;
    }
  }

  return removed;
}

function findUnsupportedEvidence(data, sourceParts) {
  const allowedSources = new Set(
    (sourceParts || [])
      .map(part => normalizeSourceReference(part.source))
      .filter(Boolean)
  );

  const warnings = [];
  const containers = [
    ...LEGACY_ARRAY_KEYS.map(key => ({ name: key, items: data?.[key] })),
    ...INFO_ARRAY_KEYS.map(key => ({
      name: `eventGeneral.${key}`,
      items: data?.eventGeneral?.[key],
    })),
  ];

  for (const container of containers) {
    if (!Array.isArray(container.items)) continue;

    container.items.forEach((item, index) => {
      const evidence = normalizeTextForComparison(item?.evidence || "");
      const source = normalizeSourceReference(item?.source);

      if (evidence && !isEvidenceSupportedBySource(item, sourceParts)) {
        warnings.push(`evidence_not_found_in_sources:${container.name}[${index}]`);
      }

      if (source && allowedSources.size > 0 && !allowedSources.has(source)) {
        warnings.push(`source_not_in_successful_sources:${container.name}[${index}]`);
      }

      if (Array.isArray(item?.supportingSources)) {
        for (const supportingSource of item.supportingSources) {
          const normalizedSource = normalizeSourceReference(supportingSource);
          if (normalizedSource && !allowedSources.has(normalizedSource)) {
            warnings.push(`supporting_source_not_in_successful_sources:${container.name}[${index}]`);
            break;
          }
        }
      }
    });
  }

  return [...new Set(warnings)];
}

function validateInfoItems(container, prefix) {
  const invalidItems = [];

  for (const key of INFO_ARRAY_KEYS) {
    if (!Array.isArray(container?.[key])) {
      invalidItems.push(`${prefix}.${key}:not_array`);
      continue;
    }

    container[key].forEach((item, index) => {
      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item) ||
        typeof item.detail !== "string" ||
        !item.detail.trim() ||
        typeof item.evidence !== "string" ||
        !item.evidence.trim() ||
        typeof item.source !== "string" ||
        !item.source.trim()
      ) {
        invalidItems.push(`${prefix}.${key}[${index}]`);
      }
    });
  }

  return invalidItems;
}

function validateEventAnalysis(data, sourceParts) {
  const missingFields = [];
  const invalidItems = [];

  for (const key of LEGACY_ARRAY_KEYS) {
    if (!Array.isArray(data?.[key])) {
      missingFields.push(key);
      continue;
    }

    data[key].forEach((item, index) => {
      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item) ||
        typeof item.detail !== "string" ||
        !item.detail.trim() ||
        typeof item.evidence !== "string" ||
        !item.evidence.trim() ||
        typeof item.source !== "string" ||
        !item.source.trim()
      ) {
        invalidItems.push(`${key}[${index}]`);
      }
    });
  }

  if (
    !data?.eventGeneral ||
    typeof data.eventGeneral !== "object" ||
    Array.isArray(data.eventGeneral)
  ) {
    missingFields.push("eventGeneral");
  } else {
    invalidItems.push(
      ...validateInfoItems(data.eventGeneral, "eventGeneral")
    );
  }

  const expectedTasks = extractTasksFromSourceText(sourceParts);
  const extractedTasks = deduplicateInfoItems(data.tasks || []);
  const hasAllianceBrawlToolkitSource = (sourceParts || []).some(part => String(part.source || "").includes("ks-toolkit.com/data/events/alliance-brawl"));
  const expectedAllianceBrawlDays = hasAllianceBrawlToolkitSource ? 6 : 0;
  const extractedAllianceBrawlDays = new Set(extractedTasks.map(item => Number(item.dayNumber)).filter(Number.isInteger));
  const missingAllianceBrawlDays = Array.from({ length: expectedAllianceBrawlDays }, (_, index) => index + 1).filter(day => !extractedAllianceBrawlDays.has(day));
  const expectedMilestones = extractExpectedMilestones(sourceParts);
  const duplicateWarnings = [];

  if (extractedTasks.length !== (data.tasks || []).length) {
    duplicateWarnings.push("duplicate_tasks_detected");
  }

  if (deduplicateInfoItems(data.pointRules || []).length !== (data.pointRules || []).length) {
    duplicateWarnings.push("duplicate_point_rules_detected");
  }

  if (
    deduplicateInfoItems(data.eventGeneral?.rewards || []).length !==
    (data.eventGeneral?.rewards || []).length
  ) {
    duplicateWarnings.push("duplicate_event_general_rewards_detected");
  }

  const expectedRewardDetails = (data.milestoneRewards || []).map(item =>
    normalizeTextForComparison(item.detail)
  );
  const generalRewardDetails = (data.eventGeneral?.rewards || []).map(item =>
    normalizeTextForComparison(item.detail)
  );
  for (const detail of expectedRewardDetails) {
    if (!generalRewardDetails.includes(detail)) {
      duplicateWarnings.push("event_general_reward_sync_missing");
      break;
    }
  }

  const expectedSourcePointRules = extractPointRulesFromSourceText(sourceParts);
  const missingSourcePointRules = expectedSourcePointRules.filter(expected =>
    !(data.pointRules || []).some(actual =>
      normalizeTextForComparison(actual.evidence) === normalizeTextForComparison(expected.evidence) &&
      normalizeSourceReference(actual.source) === normalizeSourceReference(expected.source)
    )
  );

  const completenessWarnings = [
    ...(sourceParts.some(part => part.sourceTextTruncated)
      ? ["source_text_truncated_review_required"]
      : []),
    ...(missingSourcePointRules.length
      ? [`source_point_rules_missing:${missingSourcePointRules.length}`]
      : []),
    ...(Number(data?._quality?.genericPlaceholdersRemoved || 0) > 0
      ? [`generic_placeholders_removed:${data._quality.genericPlaceholdersRemoved}`]
      : []),
    ...(Number(data?._quality?.aggregatePointRulesRemoved || 0) > 0
      ? [`aggregate_point_rules_removed:${data._quality.aggregatePointRulesRemoved}`]
      : []),
    ...(Number(data?._quality?.nonTaskModelItemsRemoved || 0) > 0
      ? [`non_task_model_items_removed:${data._quality.nonTaskModelItemsRemoved}`]
      : []),
    ...(Number(data?._quality?.discardedModelMilestones || 0) > 0
      ? [`unverified_model_milestones_removed:${data._quality.discardedModelMilestones}`]
      : []),

    ...findUnmappedPointEvidence(data),
    ...findMissingMilestones(data, sourceParts),
    ...findMilestoneRewardWarnings(data, sourceParts),
    ...findMissingSourceTasks(data, sourceParts),
    ...(missingAllianceBrawlDays.length ? [`alliance_brawl_daily_tasks_missing_days:${missingAllianceBrawlDays.join(",")}`] : []),
    ...findDuplicateStaminaStrategy(data),
    ...findUnsupportedEvidence(data, sourceParts),
    ...duplicateWarnings,
  ];

  return {
    valid:
      missingFields.length === 0 &&
      invalidItems.length === 0,
    complete:
      missingFields.length === 0 &&
      invalidItems.length === 0 &&
      completenessWarnings.length === 0 &&
      expectedTasks.every(expected =>
        extractedTasks.some(task =>
          normalizeTextForComparison(task.evidence) ===
          normalizeTextForComparison(expected.evidence)
        )
      ),
    missingFields,
    invalidItems,
    completenessWarnings,
    qualityNotes: Number(data?._quality?.unsupportedItemsRemoved || 0) > 0
      ? [`unsupported_items_removed:${data._quality.unsupportedItemsRemoved}`]
      : [],
    expectedMilestones: expectedMilestones.length,
    extractedMilestones: (data.milestones || []).length,
    expectedTasks: expectedTasks.length,
    extractedTasks: extractedTasks.length,
  };
}

function buildEventPrompts(slug, sourceParts) {
  const sourceCount = Math.max(1, sourceParts.length);
  const perSourceTextLimit = Math.max(
    1000,
    Math.floor((MAX_AI_INPUT - sourceCount * 180) / sourceCount)
  );

  const sourceText = sourceParts
    .map((part, index) => {
      const structured = String(part.structuredText || part.text || "")
        .substring(0, perSourceTextLimit);
      return `SOURCE ${index + 1}\nURL: ${part.source}\nTITLE: ${part.title || ""}\nSOURCE TEXT TRUNCATED: ${part.sourceTextTruncated ? "YES - source may contain additional data not included" : "NO"}\nCONTENT:\n${structured}`;
    })
    .join("\n\n--- SOURCE BREAK ---\n\n")
    .substring(0, MAX_AI_INPUT);

  let system = `استخرج معلومات فعالية Kingshot من المصادر المرفقة فقط. أعد كائن JSON صحيحاً فقط، بلا Markdown أو نص خارجه.
في eventName استخدم الاسم العربي الوارد في سطر Arabic event name كما هو، ولا تكتب الاسم الإنجليزي. يجب أن يكون الوصف وكل detail باللغة العربية، مع إبقاء الأرقام والمصطلحات والأسماء الرسمية دقيقة.
كل عنصر معلومة يجب أن يكون {"detail":"...","evidence":"...","source":"..."}.
- detail: عربي واضح ومحدد، بحد أقصى 180 حرفاً. تجنب العناوين العامة مثل "النقاط" و"المكافآت" و"النصائح" و"العب اللعبة".
- evidence: اقتباس حرفي متصل من المصدر نفسه، بحد أقصى 260 حرفاً، دون حذف داخلي أو (...). لا تختصر صفوف المكافآت أو جداول النقاط إذا كان الاختصار سيحذف كمية أو وحدة أو قيمة.
- في tasks استخرج كل فعل أو مهمة صريحة يستطيع اللاعب تنفيذها، ولا تخلط بينها وبين وصف نظام الفعالية.
- في مواجهة التحالف تحديداً، لا تخمّن المهام داخل tasks؛ سيعيد Worker بناء المهام اليومية وربطها بأيامها من جداول المصدر المنظمة. تبقى pointRules لقواعد النقاط، وmilestones وmilestoneRewards لعتبات ومكافآت الصناديق.
- في pointRules لا تكرر عشرات الصفوف الرقمية التي تظهر كسطور مستقلة بصيغة النشاط ثم عدد points أو بصيغة عدد points per، لأن Worker يستخرج هذه الصفوف آلياً مع أدلتها. ركّز فقط على قواعد النقاط التي لا يمكن التقاطها كسطر رقمي مستقل، وباختصار.
- في milestoneRewards لا تكتب مكافأة عامة أو عنواناً فقط؛ اذكر الكميات والأسماء والوحدات التي تظهر بوضوح في المصدر، واترك المكافأة فارغة عند تعذر قراءتها.
- source: رابط المصدر الذي يحتوي الاقتباس حرفياً.
لا تنشئ أي معلومة بلا اقتباس حرفي. لا تخترع أرقاماً أو مددًا أو مكافآت.
التصنيف: tasks أفعال اللاعب فقط؛ pointRules قواعد النقاط؛ milestones عتبات التقدم؛ milestoneRewards مكافآت المراحل؛ rankingRewards مكافآت الترتيب؛ staminaInformation الطاقة؛ tips نصائح صريحة؛ strategies استراتيجيات صريحة؛ rewards مكافآت عامة؛ generalNotes التسجيل والمدة والقواعد والجدول وآليات اللعب التي ليست مهاماً؛ conflicts تعارضات مثبتة بين المصدرين.
لا تكرر المعلومة في أكثر من قسم. لا تضع آليات اللعب أو الحدود اليومية في tasks. لا تضع eventGeneral؛ سيُبنى تلقائياً. لا تضع missingInformation.
أعد المفاتيح التالية كلها، وكل قيمة مصفوفة تكون [] عند عدم وجود دليل:
{"eventName":"","description":null,"duration":null,"tasks":[],"pointRules":[],"milestones":[],"milestoneRewards":[],"rankingRewards":[],"staminaInformation":[],"tips":[],"strategies":[],"rewards":[],"conflicts":[],"generalNotes":[]}`;

  if (slug === "alliance-brawl") {
    system += `
تعليمات خاصة لتقليل طول الاستجابة ومنع انقطاع JSON:
- يستخرج Worker آلياً جميع pointRules ومراحل milestones ومكافآت milestoneRewards من الجداول الأصلية؛ لذلك أعد هذه المصفوفات فارغة تماماً، وكذلك tasks وrewards.
- لا تعِد كتابة قواعد النقاط أو صفوف المراحل أو محتويات صناديق المكافآت في أي قسم آخر.
- rankingRewards: أخرج فقط القواعد الصريحة الخاصة بأهلية مكافآت الترتيب أو ترتيب أفضل اللاعبين، بحد أقصى عنصرين، مع اقتباس قصير حرفي ورابط المصدر. لا تستنتج تفاصيل مكافآت غير مذكورة.
- generalNotes: أهم 5 قواعد أو آليات لعب فقط، كل عنصر جملة واحدة قصيرة، مع اقتباس مباشر.
- staminaInformation: لا تخرج إلا معلومات صريحة عن الطاقة، وبحد أقصى عنصرين.
- tips وstrategies: لا تخرج إلا نصائح عملية صريحة من المصدر، وبحد أقصى عنصرين لكل قسم؛ وإلا اتركها فارغة.
- conflicts: أخرج تعارضاً حقيقياً فقط عندما يذكر مصدران معلومتين متناقضتين صراحةً عن المسألة نفسها؛ شروط الأهلية أو العضوية أو المشاركة الواردة في مصدر واحد ليست تعارضاً، وضعها في generalNotes. وبحد أقصى عنصر واحد.
- اجعل description وduration بقيمة null؛ سيبني Worker الوصف ويستخرج المدة من المصدر آلياً.
- لا تكرر أي معلومة بين الأقسام. يجب أن يكون JSON قصيراً ومغلقاً بالكامل مع جميع المفاتيح المطلوبة.
`;
  }

  const user = `EVENT SLUG: ${slug}\nArabic event name: ${getArabicEventName(slug)}\n\nحلل النصوص التالية، والتزم بالاقتباسات الحرفية وروابطها.\n\n${sourceText}`;

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

function normalizeAnalysisResult(data, sourceParts, slug) {
  return normalizeEventAnalysis(data, sourceParts, slug);
}

function buildAnalysisChunks(sourceParts) {
  const totalChars = sourceParts.reduce(
    (sum, part) => sum + String(part.structuredText || part.text || "").length,
    0
  );

  if (totalChars <= MAX_ANALYSIS_CHUNK_CHARS) {
    return [{ index: 0, sourceParts, inputChars: totalChars }];
  }

  const chunks = [];
  let current = [];
  let currentChars = 0;

  for (const part of sourceParts) {
    const text = String(part.structuredText || part.text || "");
    if (text.length <= MAX_ANALYSIS_CHUNK_CHARS) {
      if (current.length && currentChars + text.length > MAX_ANALYSIS_CHUNK_CHARS) {
        chunks.push({ index: chunks.length, sourceParts: current, inputChars: currentChars });
        current = [];
        currentChars = 0;
      }
      current.push(part);
      currentChars += text.length;
      continue;
    }

    if (current.length) {
      chunks.push({ index: chunks.length, sourceParts: current, inputChars: currentChars });
      current = [];
      currentChars = 0;
    }

    // Preserve the source URL and enforce a hard per-chunk character limit.
    const pieces = [];
    let remainingText = text;
    while (remainingText.length > MAX_ANALYSIS_CHUNK_CHARS) {
      let cutAt = remainingText.lastIndexOf("\n", MAX_ANALYSIS_CHUNK_CHARS);
      if (cutAt < Math.floor(MAX_ANALYSIS_CHUNK_CHARS * 0.5)) {
        cutAt = remainingText.lastIndexOf(" ", MAX_ANALYSIS_CHUNK_CHARS);
      }
      if (cutAt < Math.floor(MAX_ANALYSIS_CHUNK_CHARS * 0.5)) {
        cutAt = MAX_ANALYSIS_CHUNK_CHARS;
      }
      const pieceText = remainingText.slice(0, cutAt).trim();
      if (pieceText) pieces.push(pieceText);
      remainingText = remainingText.slice(cutAt).trim();
    }
    if (remainingText) pieces.push(remainingText);

    for (const pieceText of pieces) {
      const splitPart = { ...part, structuredText: pieceText, text: pieceText, structuredContent: null };
      chunks.push({ index: chunks.length, sourceParts: [splitPart], inputChars: pieceText.length });
    }
  }

  if (current.length) {
    chunks.push({ index: chunks.length, sourceParts: current, inputChars: currentChars });
  }

  return chunks;
}

function mergeChunkAnalyses(results) {
  const merged = {
    eventName: "",
    description: null,
    duration: null,
    tasks: [],
    pointRules: [],
    milestones: [],
    milestoneRewards: [],
    rankingRewards: [],
    staminaInformation: [],
    tips: [],
    strategies: [],
    rewards: [],
    conflicts: [],
    missingInformation: [],
    generalNotes: [],
    eventGeneral: {
      tasks: [],
      pointRules: [],
      rewards: [],
      staminaInformation: [],
      tips: [],
      strategies: [],
    },
  };

  const topArrays = [
    "tasks", "pointRules", "milestones", "milestoneRewards",
    "rankingRewards", "staminaInformation", "tips", "strategies",
    "rewards", "conflicts", "missingInformation", "generalNotes",
  ];
  const generalArrays = [
    "tasks", "pointRules", "rewards", "staminaInformation", "tips", "strategies",
  ];

  for (const item of results) {
    const data = item.data || {};
    if (!merged.eventName && data.eventName) merged.eventName = data.eventName;
    if (!merged.description && data.description) merged.description = data.description;
    if (!merged.duration && data.duration) merged.duration = data.duration;

    for (const key of topArrays) {
      if (Array.isArray(data[key])) merged[key].push(...data[key]);
    }
    for (const key of generalArrays) {
      if (Array.isArray(data.eventGeneral?.[key])) {
        merged.eventGeneral[key].push(...data.eventGeneral[key]);
      }
    }
  }

  for (const key of topArrays) merged[key] = deduplicateInfoItems(merged[key]);
  for (const key of generalArrays) merged.eventGeneral[key] = deduplicateInfoItems(merged.eventGeneral[key]);
  return merged;
}

function isTimeoutError(error) {
  return /timed out after \d+ms/i.test(String(error || ""));
}

function selectVisionImageCandidates(sourceParts) {
  const candidates = [];
  const seen = new Set();

  for (const part of sourceParts || []) {
    for (const image of part.structuredContent?.images || []) {
      const url = String(image.url || "");
      if (!url || seen.has(url)) continue;

      let parsedUrl;
      try {
        parsedUrl = new URL(url);
      } catch {
        continue;
      }
      const allowedHosts = new Set([
        "kingshot.wiki",
        "kingshotwiki.com",
        "lh7-rt.googleusercontent.com",
        "got-global-wiki.s3.us-west-1.amazonaws.com",
        "assets.kingshotcommand.com",
        "kingshotmastery.com",
        "cdn.kingshotmastery.com",
        "kingshot.net",
        "kingshotpro.com",
        "ks-toolkit.com",
        "mobalyst.com",
        "www.kingshotguide.org",
        "kingshotalmanach.com",
        "centurygames.helpshift.com",
        "kingshotwin.com",
        "www.kingshotcommand.com",
      ]);
      if (parsedUrl.protocol !== "https:" || !allowedHosts.has(parsedUrl.hostname)) continue;

      const heading = String(image.sectionHeading || "");
      const context = String(image.context || "");
      const labels = `${image.alt || ""} ${image.title || ""} ${parsedUrl.pathname}`;
      const isRewardSection = /reward|milestone|مكاف|مرحلة/i.test(heading);
      const hasRewardLabel = /reward|milestone|مكاف|مرحلة/i.test(labels);

      if (!isRewardSection && !hasRewardLabel) continue;

      seen.add(url);
      candidates.push({
        ...image,
        source: part.source,
        eventSection: heading || (hasRewardLabel ? "Image label indicates rewards" : "Reward-related source context"),
      });
    }
  }

  return candidates.slice(0, MAX_VISION_IMAGES_PER_EVENT);
}

async function fetchVisionImageData(imageUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), VISION_IMAGE_TIMEOUT_MS);

  try {
    const response = await fetch(imageUrl, {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: { "Accept": "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5" },
    });

    if (!response.ok) throw new Error(`Image HTTP ${response.status}`);
    const finalImageUrl = new URL(response.url || imageUrl);
    const allowedHosts = new Set([
      "kingshot.wiki",
      "kingshotwiki.com",
      "lh7-rt.googleusercontent.com",
      "got-global-wiki.s3.us-west-1.amazonaws.com",
      "assets.kingshotcommand.com",
      "kingshotmastery.com",
      "cdn.kingshotmastery.com",
      "kingshot.net",
      "kingshotpro.com",
      "ks-toolkit.com",
      "mobalyst.com",
      "www.kingshotguide.org",
      "kingshotalmanach.com",
      "centurygames.helpshift.com",
      "kingshotwin.com",
      "www.kingshotcommand.com",
    ]);
    if (finalImageUrl.protocol !== "https:" || !allowedHosts.has(finalImageUrl.hostname)) {
      throw new Error("Image redirect target is not an approved source host");
    }

    const contentType = String(response.headers.get("content-type") || "").split(";")[0].toLowerCase();
    if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(contentType)) {
      throw new Error(`Unsupported image content type: ${contentType || "unknown"}`);
    }

    const declaredLength = Number(response.headers.get("content-length") || 0);
    if (declaredLength > MAX_VISION_IMAGE_BYTES) {
      throw new Error(`Image exceeds ${MAX_VISION_IMAGE_BYTES} bytes`);
    }

    const buffer = await response.arrayBuffer();
    if (!buffer.byteLength || buffer.byteLength > MAX_VISION_IMAGE_BYTES) {
      throw new Error(`Image size is invalid or exceeds ${MAX_VISION_IMAGE_BYTES} bytes`);
    }

    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
    }
    return `data:${contentType};base64,${btoa(binary)}`;
  } finally {
    clearTimeout(timer);
  }
}

function formatVisionMilestonesAsSourceText(milestones, eventSection) {
  if (!Array.isArray(milestones) || !milestones.length) return "";

  const typeMatch = String(eventSection || "").match(/Armament\s*Type\s*([12])/i);
  const typeLabel = typeMatch ? `Armament Type ${typeMatch[1]}` : "Image Milestone Rewards";
  const lines = [typeLabel];

  for (const item of milestones) {
    const number = Number(item?.number);
    const points = Number(item?.targetPoints);
    if (!Number.isInteger(number) || number < 1 || !Number.isFinite(points) || points <= 0) continue;

    const rewardParts = [];
    for (const reward of Array.isArray(item.rewards) ? item.rewards : []) {
      const quantity = Number(reward?.quantity);
      const name = String(reward?.name || "").replace(/[\r\n]+/g, " ").trim();
      if (!Number.isFinite(quantity) || quantity <= 0 || !name) continue;
      rewardParts.push(`x ${quantity} ${name}`);
    }

    lines.push(`Milestone #${number} Target Point(s): ${points}${rewardParts.length ? ` – ${rewardParts.join(", ")}` : ""}`);
  }

  return lines.length > 1 ? lines.join("\n") : "";
}

async function extractMilestonesFromImages(env, sourceParts) {
  const candidates = selectVisionImageCandidates(sourceParts);
  const diagnostics = {
    enabled: true,
    model: VISION_MODEL,
    candidateImages: candidates.length,
    analyzedImages: 0,
    recoveredMilestones: 0,
    imageResults: [],
    note: "Vision is limited to reward-related images; failures do not stop text analysis.",
  };

  if (!candidates.length) return diagnostics;
  if (!env.AI) {
    diagnostics.error = "AI binding not found";
    return diagnostics;
  }

  for (const candidate of candidates) {
    const itemDiagnostic = {
      source: candidate.source,
      imageUrl: candidate.url,
      section: candidate.sectionHeading || candidate.eventSection,
      status: "pending",
    };

    try {
      const imageData = await fetchVisionImageData(candidate.url);
      const prompt = [
        "اقرأ صورة مكافآت مراحل فعالية Kingshot بدقة شديدة.",
        "استخرج فقط صفوف المراحل الظاهرة بوضوح. لا تخمّن أي رقم أو مكافأة، واستخدم [] إذا لم تكن البيانات مقروءة.",
        "أعد JSON صالحاً فقط بهذا الشكل: {\"milestones\":[{\"number\":1,\"targetPoints\":680,\"rewards\":[{\"quantity\":35,\"name\":\"خبز\"}]}]}.",
        "number هو رقم المرحلة، targetPoints هو عتبة النقاط، quantity هو عدد القطع، وname هو اسم المكافأة مترجماً إلى العربية بدقة. حافظ على الأعداد والوحدات مثل 10K و5 دقائق داخل الاسم عند ظهورها.",
        "لا تستخرج My Ranking أو My Points أو أزرار Claim أو أرقام المخزون؛ استخرج Target Points ومكافآت الصف فقط.",
        `سياق الصورة من المصدر: ${candidate.sectionHeading || candidate.eventSection || "مكافآت فعالية"}.`,
      ].join("\n");

      const result = await withTimeout(
        env.AI.run(VISION_MODEL, {
          messages: [
            { role: "system", content: "أنت محلل صور ألعاب. الدقة أهم من الاكتمال. أعد JSON فقط ولا تخمّن." },
            { role: "user", content: prompt },
          ],
          image: imageData,
          max_tokens: 1800,
          temperature: 0,
        }),
        VISION_AI_TIMEOUT_MS,
        "Llama 3.2 Vision"
      );

      const content = extractFinalContent(result);
      if (!content) throw new Error("Vision model returned empty content");
      const parsed = parseAIJson(content);
      const milestones = Array.isArray(parsed?.milestones) ? parsed.milestones : [];
      const sourceText = formatVisionMilestonesAsSourceText(milestones, candidate.sectionHeading || candidate.eventSection);

      if (sourceText) {
        const targetPart = sourceParts.find(part => part.source === candidate.source);
        if (targetPart) {
          targetPart.text = `${targetPart.text || ""}\n\n[Vision extraction from source image: ${candidate.url}]\n${sourceText}`;
          targetPart.structuredText = `${targetPart.structuredText || ""}\n\n${sourceText}`;
        }
        const recovered = sourceText.match(/Milestone #\d+/g) || [];
        diagnostics.recoveredMilestones += recovered.length;
        itemDiagnostic.recoveredMilestones = recovered.length;
        itemDiagnostic.status = recovered.length ? "success" : "no_milestones_detected";
      } else {
        itemDiagnostic.status = "no_milestones_detected";
      }

      diagnostics.analyzedImages++;
      itemDiagnostic.usage = result?.usage || null;
    } catch (error) {
      itemDiagnostic.status = "failed";
      itemDiagnostic.error = String(error);
    }

    diagnostics.imageResults.push(itemDiagnostic);
  }

  return diagnostics;
}

async function analyzeEvent(env, slug, successfulSources) {
  const startedAt = Date.now();
  // Alliance Brawl has many related FAQ pages. Keep source fetching broad,
  // but restrict synchronous analysis to the four strongest event-specific
  // sources so the Free Worker CPU budget is not spent processing duplicates.
  const analysisSources = slug === "alliance-brawl"
    ? successfulSources.filter(item => {
        const source = String(item.source || "");
        return source.includes("ks-toolkit.com/data/events/alliance-brawl") ||
          source.includes("kingshot.net/events/alliance-brawl") ||
          source.includes("kingshot.wiki/events/alliance-brawl") ||
          source.includes("centurygames.helpshift.com/hc/en/140-kingshot/section/1500-alliance-brawl");
      }).slice(0, 4)
    : successfulSources;
  if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] ANALYSIS_START", JSON.stringify({ successfulSourceCount: successfulSources.length, selectedSourceCount: analysisSources.length }));
  const sourceParts = analysisSources.map(item => ({
    source: item.source,
    title: item.title || "",
    text: item.extractedText || "",
    structuredContent: item.structuredContent || null,
    structuredText: item.structuredText || item.extractedText || "",
    sourceTextTruncated: Boolean(item.sourceTextTruncated),
    structuredTextLength: Number(item.structuredTextLength || 0),
  }));

  // Text extraction has priority. Vision runs only after all text chunks finish.
  let imageVisionDiagnostics = {
    enabled: true,
    deferredUntilTextAnalysisCompletes: true,
    model: VISION_MODEL,
    candidateImages: 0,
    analyzedImages: 0,
    recoveredMilestones: 0,
    imageResults: [],
  };
  if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] CHUNK_BUILD_START", JSON.stringify({ sourceCount: sourceParts.length, sourceChars: sourceParts.reduce((sum, part) => sum + String(part.structuredText || part.text || "").length, 0) }));
  const chunks = buildAnalysisChunks(sourceParts);
  if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] CHUNK_BUILD_DONE", JSON.stringify({ chunkCount: chunks.length, inputChars: chunks.reduce((sum, chunk) => sum + chunk.inputChars, 0) }));
  const chunkDiagnostics = [];
  const modelAttempts = [];
  const chunkResults = [];
  let fallbackUsed = false;
  let responseCharacters = 0;
  let usage = null;

  for (const chunk of chunks) {
    const chunkStartedAt = Date.now();
    const messages = buildEventPrompts(slug, chunk.sourceParts);
    if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] AI_CALL_START", JSON.stringify({ chunk: chunk.index + 1, inputChars: chunk.inputChars }));
    let parsed = null;
    let chunkModel = null;
    let primaryModelError = null;
    let fallbackModelError = null;
    let chunkResponseCharacters = 0;

    try {
      const result = await runAIWithModel(
        env,
        AI_MODEL,
        messages,
        slug === "alliance-brawl" ? 2200 : MAX_EVENT_ANALYSIS_TOKENS,
        { jsonSchema: slug === "alliance-brawl" ? ALLIANCE_BRAWL_COMPACT_JSON_SCHEMA : EVENT_ANALYSIS_JSON_SCHEMA, temperature: 0.1 }
      );
      const content = extractFinalContent(result);
      if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] AI_CALL_DONE", JSON.stringify({ chunk: chunk.index + 1, responseChars: content.length, elapsedMs: Date.now() - chunkStartedAt }));
      if (!content) throw new Error("Primary model returned empty final content");
      if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] JSON_PARSE_START", JSON.stringify({ responseChars: content.length }));
      parsed = parseAIJson(content);
      if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] JSON_PARSE_DONE", JSON.stringify({ recovered: parsed?.__partialJsonRecovered === true, keys: Object.keys(parsed || {}).length }));
      chunkModel = AI_MODEL;
      responseCharacters += content.length;
      chunkResponseCharacters = content.length;
      usage = result?.usage || usage;
      modelAttempts.push({ chunk: chunk.index + 1, model: AI_MODEL, status: "success" });
    } catch (error) {
      primaryModelError = String(error);
      modelAttempts.push({
        chunk: chunk.index + 1,
        model: AI_MODEL,
        status: isTimeoutError(error) ? "timeout" : "failed",
        error: primaryModelError,
      });

      // A timed-out Workers AI inference is not known to be cancelled.
      // Do not immediately launch a second model and compound latency/quota use.
      if (isTimeoutError(error) || /Too many subrequests/i.test(primaryModelError)) {
        const subrequestLimit = /Too many subrequests/i.test(primaryModelError);
        chunkDiagnostics.push({
          chunk: chunk.index + 1,
          inputChars: chunk.inputChars,
          model: AI_MODEL,
          status: subrequestLimit ? "subrequest_limit" : "timeout",
          elapsedMs: Date.now() - chunkStartedAt,
          error: primaryModelError,
        });
        return {
          success: false,
          imageVisionDiagnostics,
          stage: subrequestLimit ? "WORKER_SUBREQUEST_LIMIT" : "AI_ANALYSIS_FAILED",
          primaryModelError,
          fallbackModelError: null,
          responseCharacters,
          chunkCount: chunks.length,
          chunkDiagnostics,
          modelAttempts,
          totalInputChars: sourceParts.reduce((sum, part) => sum + String(part.structuredText || part.text || "").length, 0),
          sourceStructure: sourceParts.map(part => ({
            source: part.source,
            headings: part.structuredContent?.headings?.length || 0,
            tables: part.structuredContent?.tables?.length || 0,
            images: part.structuredContent?.images?.length || 0,
          })),
          elapsedMs: Date.now() - startedAt,
        };
      }

      // A malformed JSON response is a completed but unusable inference.
      // Retry that chunk once with the independent fallback model; this keeps
      // source evidence while avoiding a permanent failure from one bad JSON
      // generation. Timed-out primary calls are still not duplicated.
      // Fallback handles immediate provider errors and malformed JSON, but never a primary timeout.
      try {
        const result = await runAIWithModel(
          env,
          FALLBACK_MODEL,
          messages,
          MAX_EVENT_ANALYSIS_TOKENS,
          { jsonMode: true, temperature: 0.1 }
        );
        const content = extractFinalContent(result);
        if (!content) throw new Error("GLM fallback returned empty final content");
        parsed = parseAIJson(content);
        chunkModel = FALLBACK_MODEL;
        fallbackUsed = true;
        responseCharacters += content.length;
        chunkResponseCharacters = content.length;
        usage = result?.usage || usage;
        modelAttempts.push({ chunk: chunk.index + 1, model: FALLBACK_MODEL, status: "success" });
      } catch (fallbackError) {
        fallbackModelError = String(fallbackError);
        modelAttempts.push({
          chunk: chunk.index + 1,
          model: FALLBACK_MODEL,
          status: isTimeoutError(fallbackError) ? "timeout" : "failed",
          error: fallbackModelError,
        });
        chunkDiagnostics.push({
          chunk: chunk.index + 1,
          inputChars: chunk.inputChars,
          model: chunkModel,
          status: "failed",
          elapsedMs: Date.now() - chunkStartedAt,
          primaryModelError,
          fallbackModelError,
        });
        return {
          success: false,
          imageVisionDiagnostics,
          stage: /Invalid AI JSON|AI response is not valid JSON/i.test(fallbackModelError)
            ? "AI_INVALID_JSON"
            : "AI_ANALYSIS_FAILED",
          primaryModelError,
          fallbackModelError,
          responseCharacters,
          chunkCount: chunks.length,
          chunkDiagnostics,
          modelAttempts,
          totalInputChars: sourceParts.reduce((sum, part) => sum + String(part.structuredText || part.text || "").length, 0),
          elapsedMs: Date.now() - startedAt,
        };
      }
    }

    chunkResults.push({ data: parsed, model: chunkModel });
    chunkDiagnostics.push({
      chunk: chunk.index + 1,
      inputChars: chunk.inputChars,
      model: chunkModel,
      status: "success",
      elapsedMs: Date.now() - chunkStartedAt,
      responseCharacters: chunkResponseCharacters,
      partialJsonRecovered: parsed?.__partialJsonRecovered === true,
      jsonEnvelopeRecovered: parsed?.__jsonEnvelopeRecovered === true,
    });
  }

  // Optional image inference runs after text so it cannot consume the budget
  // needed to recover the event rules, tasks, and rewards from source pages.
  imageVisionDiagnostics = slug==="alliance-brawl"?{enabled:false,skipped:true,reason:"تم استخراج مكافآت المراحل من جدول نصي منظم؛ لا حاجة لتحليل صورة إضافية.",candidateImages:0,analyzedImages:0,recoveredMilestones:0,imageResults:[]}:await extractMilestonesFromImages(env,sourceParts);

  try {
    if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] MERGE_START", JSON.stringify({ chunks: chunkResults.length }));
    const analysisResult = mergeChunkAnalyses(chunkResults);
    if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] MERGE_DONE", JSON.stringify({ keys: Object.keys(analysisResult || {}).length }));
    if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] NORMALIZE_START");
    const analysis = normalizeAnalysisResult(analysisResult, sourceParts, slug);
    if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] NORMALIZE_DONE", JSON.stringify({ eventGeneralKeys: Object.keys(analysis?.eventGeneral || {}).length }));
    if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] VALIDATE_START");
    const validation = validateEventAnalysis(analysis, sourceParts);
    if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] VALIDATE_DONE", JSON.stringify({ valid: validation?.valid, complete: validation?.complete }));
    const partialJsonRecovered=chunkResults.some(item=>item.data?.__partialJsonRecovered===true);
    const jsonEnvelopeRecoveredChunks=chunkResults.map((item,index)=>item.data?.__jsonEnvelopeRecovered===true?index+1:null).filter(Boolean);
    if(jsonEnvelopeRecoveredChunks.length){validation.jsonEnvelopeRecovered=true;validation.jsonEnvelopeRecoveredChunks=jsonEnvelopeRecoveredChunks;}
    if (partialJsonRecovered) {
      validation.complete = false;
      validation.partialJsonRecovered = true;
      validation.warnings = Array.isArray(validation.warnings) ? validation.warnings : [];
      validation.warnings.push("تم استرداد العناصر المكتملة فقط من استجابة JSON غير مكتملة؛ يلزم مراجعة البيانات.");
    }

    delete analysis._governorDuelFactsRebuilt;
    delete analysis._governorDuelFactsRecovered;
    delete analysis._governorDuelFactsExpected;

    if (!validation.valid) {
      return {
        success: false,
        imageVisionDiagnostics,
        stage: "ANALYSIS_VALIDATION_FAILED",
        validation,
        analysisModel: chunkResults.map(item => item.model).join(","),
        imageVisionDiagnostics,
        fallbackUsed,
        responseCharacters,
        usage,
        chunkCount: chunks.length,
        chunkDiagnostics,
        modelAttempts,
        elapsedMs: Date.now() - startedAt,
      };
    }

    const usefulData =
      INFO_ARRAY_KEYS.some(key => analysis.eventGeneral[key].length > 0) ||
      LEGACY_ARRAY_KEYS.some(key => analysis[key].length > 0);

    if (!usefulData) {
      return {
        success: false,
        imageVisionDiagnostics,
        stage: "EMPTY_ANALYSIS",
        analysisModel: chunkResults.map(item => item.model).join(","),
        fallbackUsed,
        responseCharacters,
        usage,
        chunkCount: chunks.length,
        chunkDiagnostics,
        modelAttempts,
        elapsedMs: Date.now() - startedAt,
      };
    }

    return {
      success: true,
      analysis,
      validation,
      imageVisionDiagnostics,
      analysisModel: [...new Set(chunkResults.map(item => item.model))].join(","),
      fallbackUsed,
      responseCharacters,
      usage,
      chunkCount: chunks.length,
      chunkDiagnostics,
      modelAttempts,
      totalInputChars: sourceParts.reduce((sum, part) => sum + String(part.structuredText || part.text || "").length, 0),
      sourceStructure: sourceParts.map(part => ({
        source: part.source,
        headings: part.structuredContent?.headings?.length || 0,
        tables: part.structuredContent?.tables?.length || 0,
        images: part.structuredContent?.images?.length || 0,
        sourceTextTruncated: Boolean(part.sourceTextTruncated),
        structuredTextLength: Number(part.structuredTextLength || String(part.structuredText || "").length),
      })),
      elapsedMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      success: false,
      imageVisionDiagnostics,
      stage: "ANALYSIS_NORMALIZATION_FAILED",
      error: String(error),
      fallbackUsed,
      responseCharacters,
      chunkCount: chunks.length,
      chunkDiagnostics,
      modelAttempts,
      elapsedMs: Date.now() - startedAt,
    };
  }
}

function validateSlug(slug) {
  return /^[a-z0-9_-]{2,100}$/.test(slug);
}

const KINGSHOTPRO_KVK_DATA_URL = "https://kingshotpro.com/data/kvk.json";

async function fetchKingshotProKvKSource() {
  const startedAt = Date.now();

  try {
    const response = await fetchWithTimeout(KINGSHOTPRO_KVK_DATA_URL);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (
      !data ||
      !Array.isArray(data.days) ||
      data.days.length !== 5 ||
      !data.days.every(day => Array.isArray(day.actions) && day.actions.length > 0)
    ) {
      throw new Error("KingshotPro KvK dataset failed structural validation.");
    }

    const structuredText = [
      "SOURCE: KingshotPro structured KvK scoring dataset",
      "LICENSE: CC-BY-4.0; attribution to KingshotPro (kingshotpro.com) is required.",
      "PROVENANCE:",
      JSON.stringify(data._meta || {}, null, 2),
      "FIVE PREPARATION DAYS AND POINT-SCORING ACTIONS:",
      JSON.stringify(data.days, null, 2),
    ].join("\n\n");

    const contentHash = await hashTextSha256(structuredText);
    const truncated = structuredText.length > MAX_SOURCE_TEXT;

    return {
      source: response.url || KINGSHOTPRO_KVK_DATA_URL,
      success: true,
      status: response.status,
      title: "Kingdom of Power (KvK) — five-day verified scoring dataset",
      textLength: structuredText.length,
      structuredTextLength: structuredText.length,
      sourceTextTruncated: truncated,
      extractedText: structuredText.substring(0, MAX_SOURCE_TEXT),
      structuredText: structuredText.substring(0, MAX_SOURCE_TEXT),
      structuredContent: {
        headings: [
          { level: 1, title: "Kingdom of Power (KvK) scoring" },
          ...data.days.map(day => ({
            level: 2,
            title: `Day ${day.day}: ${day.name}`,
          })),
        ],
        tables: [],
        images: [],
        sections: [],
      },
      contentHash,
      elapsedMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      source: KINGSHOTPRO_KVK_DATA_URL,
      success: false,
      status: 0,
      title: "KingshotPro KvK scoring dataset",
      extractedText: "",
      elapsedMs: Date.now() - startedAt,
      error: String(error),
    };
  }
}


const KINGSHOTCOMMAND_MCP_URL = "https://api.kingshotcommand.com/mcp";
const KINGSHOTCOMMAND_PROTOCOL_VERSION = "2025-03-26";

async function callKingshotCommandMcp(payload, protocolVersion = KINGSHOTCOMMAND_PROTOCOL_VERSION) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SOURCE_TIMEOUT_MS);
  try {
    const response = await fetch(KINGSHOTCOMMAND_MCP_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "MCP-Protocol-Version": protocolVersion,
      },
      body: JSON.stringify(payload),
    });
    const raw = await response.text();
    if (!response.ok) throw new Error("KingshotCommand MCP HTTP " + response.status + ": " + raw.slice(0, 300));
    if (!raw.trim()) return null;
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      const messages = raw
        .split(/\r?\n/)
        .filter(line => /^data\s*:/i.test(line))
        .map(line => line.replace(/^data\s*:/i, "").trim())
        .filter(Boolean)
        .map(line => {
          try { return JSON.parse(line); } catch { return null; }
        })
        .filter(Boolean);
      data = messages.find(message =>
        message.id === payload.id && (message.result || message.error)
      ) || messages.find(message => message.result || message.error) || null;
      if (!data && payload.id === undefined) return null;
      if (!data) {
        throw new Error("KingshotCommand MCP returned neither JSON nor a parseable SSE JSON-RPC response.");
      }
    }
    if (data?.error) throw new Error(data.error.message || "KingshotCommand MCP JSON-RPC error");
    if (data?.result?.isError) {
      const message = (data.result.content || []).map(item => item.text || "").join("\\n");
      throw new Error(message || "KingshotCommand MCP tool reported an error.");
    }
    return data?.result ?? null;
  } finally {
    clearTimeout(timer);
  }
}

function parseKingshotCommandToolContent(result) {
  if (result?.structuredContent && typeof result.structuredContent === "object") {
    return result.structuredContent;
  }
  if (result?.data && typeof result.data === "object") {
    return result.data;
  }
  const texts = (result?.content || [])
    .filter(item => item?.type === "text" && typeof item.text === "string")
    .map(item => item.text.trim())
    .filter(Boolean);
  for (const value of texts) {
    try { return JSON.parse(value); } catch {}
  }
  return texts.join("\\n");
}

function findKingshotCommandMatches(value, output = []) {
  if (!value || typeof value !== "object") return output;
  if (Array.isArray(value)) {
    for (const item of value) findKingshotCommandMatches(item, output);
    return output;
  }
  const key = value.key ?? value.event_key ?? value.slug ?? value.id;
  if (typeof key === "string" && key.trim()) output.push(value);
  for (const child of Object.values(value)) {
    if (child && typeof child === "object") {
      findKingshotCommandMatches(child, output);
    }
  }
  return output;
}

function getSafeEnglishEventName(eventSlug, storedName = "") {
  const slug = canonicalizeEventSlug(eventSlug);
  const knownNames = {
    "all-out": "All Out",
    "alliance-brawl": "Alliance Brawl",
    "bear-hunt": "Bear Hunt",
    "kvk": "Kingdom of Power",
    "strongest-governor": "Strongest Governor",
  };
  if (knownNames[slug]) return knownNames[slug];
  const candidate = String(storedName || "").replace(/\s+/g, " ").trim();
  if (
    candidate &&
    candidate.length <= 80 &&
    !/[\r\n]/.test(String(storedName || "")) &&
    !/\b(event events|event guide)\b/i.test(candidate)
  ) return candidate;
  return nameFromSlug(slug);
}

async function fetchKingshotCommandEventSource(eventName, eventSlug = "") {
  const startedAt = Date.now();
  const source = KINGSHOTCOMMAND_MCP_URL;
  eventName = getSafeEnglishEventName(eventSlug, eventName);
  try {
    const initialized = await callKingshotCommandMcp({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: KINGSHOTCOMMAND_PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: "KingshotAIEventStudio", version: "1.0.0" },
      },
    });
    const negotiatedVersion = initialized?.protocolVersion || KINGSHOTCOMMAND_PROTOCOL_VERSION;
    const supportedVersions = ["2025-03-26", "2025-06-18", "2025-11-25"];
    if (!supportedVersions.includes(negotiatedVersion)) {
      throw new Error("KingshotCommand MCP negotiated an unsupported protocol version: " + negotiatedVersion);
    }
    await callKingshotCommandMcp({
      jsonrpc: "2.0",
      method: "notifications/initialized",
    }, negotiatedVersion);
    const listed = await callKingshotCommandMcp({
      jsonrpc: "2.0", id: 2, method: "tools/list", params: {},
    }, negotiatedVersion);
    const tools = Array.isArray(listed?.tools) ? listed.tools : [];
    const searchTool = tools.find(tool => tool?.name === "search_database");
    const getTool = tools.find(tool => tool?.name === "get_event");
    if (!searchTool?.inputSchema || !getTool?.inputSchema) {
      throw new Error("Required search_database/get_event schemas were not advertised by tools/list.");
    }

    const searchSchema = searchTool.inputSchema;
    const searchProps = searchSchema.properties || {};
    const searchArgs = {};
    const queryKey = Object.keys(searchProps).find(key => /^(query|search|name|term)$/i.test(key));
    if (!queryKey || searchProps[queryKey]?.type !== "string") {
      throw new Error("search_database schema has no recognized string query property.");
    }
    const kindKey = Object.keys(searchProps).find(key => /^(kind|type|category)$/i.test(key));
    if (kindKey) {
      const enumValues = searchProps[kindKey]?.enum;
      const eventValue = Array.isArray(enumValues)
        ? enumValues.find(value => /event/i.test(String(value)))
        : "events";
      if (eventValue) searchArgs[kindKey] = eventValue;
    }
    // Validate required search arguments with a placeholder query; each actual
    // candidate is supplied separately below for exact-name matching.
    searchArgs[queryKey] = String(eventName || "").trim() || "event";
    const requiredSearch = Array.isArray(searchSchema.required) ? searchSchema.required : [];
    const missingSearch = requiredSearch.filter(key => !Object.prototype.hasOwnProperty.call(searchArgs, key));
    if (missingSearch.length) throw new Error("Unsupported required search_database fields: " + missingSearch.join(", "));

    const normalizeCommandTitle = value => normalizeEventName(value)
      .replace(/[^a-z0-9\\u0600-\\u06ff]+/gi, " ")
      .replace(/\\s+/g, " ")
      .trim();
    const searchCandidates = [...new Set([
      String(eventName || "").trim(),
      // MCP is an optional supplemental source. Keep this to one canonical
      // query per invocation so source retrieval and AI analysis retain quota.

    ].filter(Boolean))];
    const exactByKey = new Map();
    let searchDiagnostics = [];
    for (const candidateName of searchCandidates) {
      const candidateArgs = { ...searchArgs, [queryKey]: candidateName };
      const searched = await callKingshotCommandMcp({
        jsonrpc: "2.0", id: 3, method: "tools/call",
        params: { name: "search_database", arguments: candidateArgs },
      }, negotiatedVersion);
      const searchData = parseKingshotCommandToolContent(searched);
      const matches = findKingshotCommandMatches(searchData);
      const normalizedTarget = normalizeCommandTitle(candidateName);
      const getMatchLabel = item => String(
        item.name || item.title || item.event_name || item.eventName ||
        item.display_name || item.displayName || item.canonical_name ||
        item.canonicalName || item.label || ""
      ).trim();
      const exactMatches = matches.filter(item => {
        const candidate = normalizeCommandTitle(getMatchLabel(item));
        return candidate && candidate === normalizedTarget;
      });
      for (const item of exactMatches) {
        const key = String(item.key ?? item.event_key ?? item.slug ?? item.id ?? "");
        if (key) exactByKey.set(key, item);
      }
      searchDiagnostics.push({
        query: candidateName,
        matches: exactMatches.length,
        returnedRecordCount: matches.length,
        returnedNames: matches.slice(0, 8).map(getMatchLabel).filter(Boolean),
        resultType: Array.isArray(searchData) ? "array" : typeof searchData,
        resultKeys: searchData && typeof searchData === "object" && !Array.isArray(searchData)
          ? Object.keys(searchData).slice(0, 20)
          : [],
      });
      // One exact canonical match is sufficient; avoid extra MCP requests for aliases.
      // Only continue to another alias when the current query found no exact match.
      if (exactByKey.size === 1 || exactByKey.size > 1) break;
    }
    const selected = exactByKey.size === 1 ? [...exactByKey.values()][0] : null;
    if (!selected) {
      return {
        source, success: false, status: 200, title: "KingshotCommand event database",
        extractedText: "", elapsedMs: Date.now() - startedAt,
        error: exactByKey.size > 1
          ? "Search returned multiple exact event matches across verified aliases; no result was selected."
          : "No exact event match was returned by search_database for the event name or its known aliases.",
        searchDiagnostics,
      };
    }

    const eventKey = selected.key ?? selected.event_key ?? selected.slug ?? selected.id;
    const getSchema = getTool.inputSchema;
    const getProps = getSchema.properties || {};
    const keyProperty = Object.keys(getProps).find(key => /(^key$|event.?key|slug|(^|_)id$)/i.test(key));
    if (!keyProperty || getProps[keyProperty]?.type !== "string") {
      throw new Error("get_event schema has no recognized string event-key property.");
    }
    const getArgs = { [keyProperty]: String(eventKey) };
    const requiredGet = Array.isArray(getSchema.required) ? getSchema.required : [];
    const missingGet = requiredGet.filter(key => !Object.prototype.hasOwnProperty.call(getArgs, key));
    if (missingGet.length) throw new Error("Unsupported required get_event fields: " + missingGet.join(", "));

    const detail = await callKingshotCommandMcp({
      jsonrpc: "2.0", id: 4, method: "tools/call",
      params: { name: "get_event", arguments: getArgs },
    }, negotiatedVersion);
    const detailData = parseKingshotCommandToolContent(detail);
    const structuredText = [
      "SOURCE: Kingshot Alliance Command public event database",
      "EVENT SEARCH MATCH:",
      JSON.stringify(selected, null, 2),
      "EVENT DETAILS, REWARDS AND GUIDES:",
      typeof detailData === "string" ? detailData : JSON.stringify(detailData, null, 2),
    ].join("\\n\\n");
    if (!structuredText || structuredText.length < 80) {
      throw new Error("KingshotCommand event detail response was empty or too short.");
    }
    const contentHash = await hashTextSha256(structuredText);
    return {
      source: String(selected.url || selected.page_url || source),
      success: true,
      status: 200,
      title: String(selected.name || selected.title || eventName),
      contentHash,
      textLength: structuredText.length,
      structuredTextLength: structuredText.length,
      sourceTextTruncated: structuredText.length > MAX_SOURCE_TEXT,
      extractedText: structuredText.substring(0, MAX_SOURCE_TEXT),
      structuredText: structuredText.substring(0, MAX_SOURCE_TEXT),
      structuredContent: { headings: [{ level: 1, title: String(selected.name || selected.title || eventName) }], tables: [], images: [], sections: [{ type: "p", text: structuredText.substring(0, 12000) }] },
      elapsedMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      source, success: false, status: 0, title: "KingshotCommand event database",
      extractedText: "", elapsedMs: Date.now() - startedAt, error: String(error),
    };
  }
}

async function fetchEventSources(slug, env = null) {
  slug = canonicalizeEventSlug(slug);
  let storedUrls = [];
  if (env?.KSHOT_DB) {
    try {
      const stored = await env.KSHOT_DB.prepare(
        "SELECT source_url FROM event_sources WHERE event_slug = ? ORDER BY last_checked_at DESC"
      ).bind(slug).all();
      storedUrls = (stored.results || [])
        .map(row => String(row.source_url || "").trim())
        .filter(value => {
          if (!/^https?:\/\//i.test(value)) return false;
          try {
            const parsed = new URL(value);
            return ["http:", "https:"].includes(parsed.protocol) &&
              !parsed.username && !parsed.password;
          } catch {
            return false;
          }
        });
    } catch {}
  }

  // Use only concrete detail-page URLs discovered and stored during catalog extraction.
  // Constructing /events/{slug}/ for every host creates false 404s because source URL
  // patterns differ and canonical slugs may not match a site's native path.
  const canonicalSourceUrl = value => {
    try {
      const parsed = new URL(value);
      parsed.hash = "";
      parsed.search = "";
      if (parsed.pathname.length > 1) parsed.pathname = parsed.pathname.replace(/\/+$/, "");
      return parsed.href;
    } catch {
      return "";
    }
  };
  let pageUrls = [...new Set(storedUrls.map(canonicalSourceUrl).filter(Boolean))];
  if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] DB_URLS_LOADED", JSON.stringify({ storedUrlCount: storedUrls.length, uniqueUrlCount: pageUrls.length }));

  // Alliance Brawl is a high-CPU page set: only fetch the four verified,
  // event-specific sources needed for its milestones and daily task tables.
  // Filter BEFORE downloading/parsing HTML, not later during AI analysis.
  if (slug === "alliance-brawl") {
    pageUrls = pageUrls.filter(value => {
      try {
        const url = new URL(value);
        const host = url.hostname.toLowerCase();
        const path = url.pathname.toLowerCase();
        // The Toolkit page contains the six structured daily task/reward
        // tables. Other pages are intentionally excluded from this synchronous
        // route because parsing their large HTML documents exceeds Free CPU.
        return host === "ks-toolkit.com" &&
          path.includes("/data/events/alliance-brawl");
      } catch {
        return false;
      }
    });
  }

  if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] SOURCE_FETCH_START", JSON.stringify({ pageUrlCount: pageUrls.length, urls: pageUrls }));
  const initialResults = await mapWithConcurrency(pageUrls, 3, pageUrl => fetchEventPage(pageUrl, null, slug));
  if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] SOURCE_FETCH_DONE", JSON.stringify({ resultCount: initialResults.length, successfulCount: initialResults.filter(item => item.success).length }));
  const relatedUrls = slug === "alliance-brawl"
    ? []
    : [...new Set(initialResults.flatMap(x => Array.isArray(x.relatedPages) ? x.relatedPages : []).map(canonicalSourceUrl).filter(Boolean))]
        .filter(x => !pageUrls.includes(x));
  const relatedResults = await mapWithConcurrency(relatedUrls, 3, pageUrl => fetchEventPage(pageUrl, null, slug));
  const sourceResults = [...initialResults, ...relatedResults];
  const eventRow = env?.KSHOT_DB
    ? await env.KSHOT_DB.prepare("SELECT english_name FROM events WHERE slug = ?").bind(slug).first().catch(() => null)
    : null;

  // Alliance Brawl already has the four strongest primary sources above.
  // Skip the optional multi-call MCP request for this event to protect CPU
  // and subrequest budgets on the Free Worker.
  if (slug !== "alliance-brawl" && (eventRow?.english_name || slug) && sourceResults.length <= 8) {
    sourceResults.push(await fetchKingshotCommandEventSource(
      getSafeEnglishEventName(slug, eventRow?.english_name || ""),
      slug
    ));
  } else if (slug !== "alliance-brawl" && (eventRow?.english_name || slug)) {
    sourceResults.push({
      source: KINGSHOTCOMMAND_MCP_URL,
      success: false,
      deferred: true,
      status: 0,
      title: "KingshotCommand event database",
      extractedText: "",
      elapsedMs: 0,
      error: "Deferred to protect the per-invocation subrequest budget after fetching " + sourceResults.length + " event pages.",
    });
  }
  const normalizedSlug = String(slug || "").toLowerCase();
  if (
    normalizedSlug === "kvk" ||
    normalizedSlug.includes("kingdom-of-power")
  ) {
    sourceResults.push(await fetchKingshotProKvKSource());
  }

  const successfulSources = sourceResults.filter(
    item => item.success && item.extractedText
  );

  return {
    success: successfulSources.length > 0,
    sourceResults,
    successfulSources,
  };
}


const EVENT_ENGLISH_ALIASES = {
  "alliance-brawl": ["Alliance Brawl Event", "Alliance Brawl"],
  "bear-hunt": ["Bear Trap"],
  "kvk": ["KvK", "SvS", "Kingdom vs Kingdom", "Kingdom of Power"],
  "kingdom-of-power-duel-of-the-elites": ["Duel of the Elites"],
  "strongest-governor": ["Hall of Governors"],
  "all-out": ["All Out Event", "All-Out Kill Event", "Kill Event", "KE (Kill Event)", "KE"],
  "defeat-nearby-beasts": ["Nearby Beasts", "Hunt Beasts"],
  "viking-vengeance": ["Vikings"],
};

function getArabicAliasList(slug) {
  const key = canonicalizeEventSlug(slug);
  const known = [
    EVENT_ARABIC_NAMES[key] || "",
    ...(EVENT_NAME_ALIASES[key] || []),
  ];
  return [...new Set(known.map(value => String(value || "").trim()).filter(Boolean))];
}

function getEnglishAliasList(slug) {
  const known = EVENT_ENGLISH_ALIASES[canonicalizeEventSlug(slug)] || [];
  return [...new Set(known.map(value => String(value || "").trim()).filter(Boolean))];
}

async function saveEventCatalogToD1(env, events, syncRunId) {
  if (!env.KSHOT_DB) throw new Error("D1 binding KSHOT_DB is unavailable.");

  let eventsUpdated = 0;
  let aliasesSaved = 0;
  let sourcesSaved = 0;

  for (const event of events || []) {
    const slug = canonicalizeEventSlug(event.slug);
    const englishName = String(event.name || nameFromSlug(slug)).trim();
    if (!validateSlug(slug) || !englishName) continue;

    const arabicAliases = getArabicAliasList(slug);
    const arabicName = arabicAliases[0] || null;

    const eventWrite = await env.KSHOT_DB.prepare(
      `INSERT INTO events (slug, english_name, arabic_name, description, duration, verified, status, updated_at)
       VALUES (?, ?, ?, NULL, NULL, 0, 'pending', CURRENT_TIMESTAMP)
       ON CONFLICT(slug) DO UPDATE SET
         english_name = excluded.english_name,
         arabic_name = CASE
           WHEN events.arabic_name IS NULL OR events.arabic_name = events.english_name
             THEN excluded.arabic_name
           ELSE events.arabic_name
         END,
         updated_at = CURRENT_TIMESTAMP
       WHERE events.english_name <> excluded.english_name
          OR events.arabic_name IS NULL
          OR events.arabic_name = events.english_name`
    ).bind(slug, englishName, arabicName).run();
    if (Number(eventWrite.meta?.changes || 0) > 0) eventsUpdated++;

    await env.KSHOT_DB.prepare(
      `INSERT INTO event_sync_queue
         (event_slug, task_type, status, priority, created_at, updated_at)
       SELECT ?, 'full_analysis', 'pending', 100, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
       WHERE NOT EXISTS (
         SELECT 1 FROM event_details WHERE event_slug = ?
       )
       ON CONFLICT(event_slug) DO UPDATE SET
         status = CASE
           WHEN event_sync_queue.status IN ('completed', 'needs_review')
             THEN 'pending'
           ELSE event_sync_queue.status
         END,
         task_type = 'full_analysis',
         updated_at = CURRENT_TIMESTAMP
       WHERE NOT EXISTS (
         SELECT 1 FROM event_details WHERE event_slug = ?
       )`
    ).bind(slug, slug, slug).run();

    for (const alias of arabicAliases) {
      const normalized = normalizeEventName(alias);
      if (!normalized) continue;
      await env.KSHOT_DB.prepare(
        `INSERT INTO event_aliases (event_slug, alias, alias_normalized, alias_language)
         VALUES (?, ?, ?, 'ar')
         ON CONFLICT(event_slug, alias_normalized) DO UPDATE SET alias = excluded.alias`
      ).bind(slug, alias, normalized).run();
      aliasesSaved++;
    }

    for (const alias of getEnglishAliasList(slug)) {
      const normalized = normalizeEventName(alias);
      if (!normalized) continue;
      await env.KSHOT_DB.prepare(
        `INSERT INTO event_aliases (event_slug, alias, alias_normalized, alias_language)
         VALUES (?, ?, ?, 'en')
         ON CONFLICT(event_slug, alias_normalized) DO UPDATE SET alias = excluded.alias, alias_language = 'en'`
      ).bind(slug, alias, normalized).run();
      aliasesSaved++;
    }

    const sourcePages = Array.isArray(event.sourcePages) && event.sourcePages.length
      ? event.sourcePages
      : [{
          sourceName: event.source || "https://kingshot.wiki/events/",
          sourceUrl: event.url || buildEventPageUrl(
            event.source || "https://kingshot.wiki/events/",
            slug
          ),
        }];
    for (const page of sourcePages) {
      const sourceUrl = String(page?.sourceUrl || event.url || "").trim();
      if (!/^https?:\/\//i.test(sourceUrl)) continue;
      const sourceName = String(page?.sourceName || new URL(sourceUrl).origin);
      await env.KSHOT_DB.prepare(
        `INSERT INTO event_sources (event_slug, source_name, source_url, http_status, evidence_json, last_checked_at)
         VALUES (?, ?, ?, NULL, ?, NULL)
         ON CONFLICT(event_slug, source_url) DO UPDATE SET
           source_name = excluded.source_name,
           evidence_json = excluded.evidence_json`
      ).bind(slug, sourceName, sourceUrl, JSON.stringify({
        catalogTitle: englishName,
        catalogUrl: sourceUrl,
        collectedBy: "sync-events",
      })).run();
      sourcesSaved++;
    }
  }

  return { eventsUpdated, aliasesSaved, sourcesSaved };
}

async function saveEventAnalysisToD1(env, slug, analysis, validation, analysisModel, successfulSources) {
  if (!env.KSHOT_DB) throw new Error("D1 binding KSHOT_DB is unavailable.");

  const existing = await env.KSHOT_DB.prepare(
    `SELECT d.analysis_json, d.validation_json, d.content_hash, d.ai_model,
            d.analyzed_at, e.verified, e.status
     FROM event_details d
     LEFT JOIN events e ON e.slug = d.event_slug
     WHERE d.event_slug = ?`
  ).bind(slug).first();

  let previousValidation = {};
  try {
    previousValidation = JSON.parse(existing?.validation_json || "{}");
  } catch {}

  const previousAnalysisWasVerified = Boolean(
    existing &&
    (
      previousValidation.complete === true ||
      (Number(existing.verified) === 1 && String(existing.status || "") === "verified")
    )
  );

  const newValidationIsComplete = validation?.complete === true;
  const preservePreviousAnalysis = previousAnalysisWasVerified && !newValidationIsComplete;
  const eventName = String(
    analysis?.eventName || getArabicEventName(slug) || nameFromSlug(slug)
  );

  let contentHash = String(existing?.content_hash || "");
  let analysisJson = String(existing?.analysis_json || "{}");
  let validationJson = String(existing?.validation_json || "{}");

  if (preservePreviousAnalysis) {
    validationJson = JSON.stringify({
      ...previousValidation,
      preservedPreviousCompleteAnalysis: true,
      latestRefreshAttempt: {
        attemptedAt: new Date().toISOString(),
        complete: false,
        attemptedModel: String(analysisModel || "unknown"),
        validation: validation || {},
      },
    });

    await env.KSHOT_DB.prepare(
      `UPDATE event_details
       SET validation_json = ?, updated_at = CURRENT_TIMESTAMP
       WHERE event_slug = ?`
    ).bind(validationJson, slug).run();

    await env.KSHOT_DB.prepare(
      `UPDATE event_sync_queue
       SET status = 'needs_review',
           last_error = ?,
           next_attempt_at = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE event_slug = ?`
    ).bind(
      "An incomplete refresh was rejected; the previous verified analysis was preserved for review.",
      slug
    ).run();
  } else {
    await env.KSHOT_DB.prepare(
      `INSERT INTO events (slug, english_name, arabic_name, verified, status, updated_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(slug) DO UPDATE SET
         arabic_name = COALESCE(excluded.arabic_name, events.arabic_name),
         verified = excluded.verified,
         status = excluded.status,
         updated_at = CURRENT_TIMESTAMP`
    ).bind(
      slug,
      nameFromSlug(slug),
      eventName,
      newValidationIsComplete ? 1 : 0,
      newValidationIsComplete ? "verified" : "needs_review"
    ).run();

    analysisJson = JSON.stringify(analysis || {});
    validationJson = JSON.stringify(validation || {});
    contentHash = await (async () => {
      try {
        const bytes = new TextEncoder().encode(analysisJson);
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        return Array.from(new Uint8Array(digest))
          .map(value => value.toString(16).padStart(2, "0"))
          .join("");
      } catch {
        return null;
      }
    })();

    await env.KSHOT_DB.prepare(
      `INSERT INTO event_details
         (event_slug, analysis_json, validation_json, content_hash, ai_model, analyzed_at, updated_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT(event_slug) DO UPDATE SET
         analysis_json = excluded.analysis_json,
         validation_json = excluded.validation_json,
         content_hash = excluded.content_hash,
         ai_model = excluded.ai_model,
         analyzed_at = CURRENT_TIMESTAMP,
         updated_at = CURRENT_TIMESTAMP`
    ).bind(
      slug,
      analysisJson,
      validationJson,
      contentHash,
      String(analysisModel || "unknown")
    ).run();

    await env.KSHOT_DB.prepare(
      `UPDATE event_sync_queue
       SET status = ?, last_error = NULL, next_attempt_at = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE event_slug = ?`
    ).bind(newValidationIsComplete ? "completed" : "needs_review", slug).run();
  }

  let sourcesSaved = 0;
  for (const source of successfulSources || []) {
    const sourceUrl = String(source.source || "").trim();
    if (!sourceUrl.startsWith("http://") && !sourceUrl.startsWith("https://")) continue;
    const sourceName = (() => {
      try { return new URL(sourceUrl).origin; }
      catch { return "Kingshot source"; }
    })();

    await env.KSHOT_DB.prepare(
      `INSERT INTO event_sources
         (event_slug, source_name, source_url, http_status, evidence_json, last_checked_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(event_slug, source_url) DO UPDATE SET
         source_name = excluded.source_name,
         http_status = excluded.http_status,
         evidence_json = excluded.evidence_json,
         last_checked_at = CURRENT_TIMESTAMP`
    ).bind(
      slug,
      sourceName,
      sourceUrl,
      Number(source.status) || null,
      JSON.stringify({
        title: source.title || "",
        textLength: source.textLength || String(source.extractedText || "").length,
        structuredTextLength: source.structuredTextLength || String(source.structuredText || "").length,
        sourceTextTruncated: Boolean(source.sourceTextTruncated),
        contentHash: source.contentHash || null,
        headings: source.structuredContent?.headings?.length || 0,
        tables: source.structuredContent?.tables?.length || 0,
        images: source.structuredContent?.images?.length || 0,
        sourceDate: source.sourceDate || null,
      })
    ).run();
    sourcesSaved++;
  }

  return {
    saved: true,
    slug,
    contentHash,
    sourceCount: sourcesSaved,
    preservedPreviousAnalysis: preservePreviousAnalysis,
    validationComplete: newValidationIsComplete,
  };
}

async function checkEventSourceChanges(env, slug) {
  slug = canonicalizeEventSlug(slug);
  if (!env.KSHOT_DB) throw new Error("D1 binding KSHOT_DB is unavailable.");
  const fetched = await fetchEventSources(slug, env);
  if (!fetched.success) {
    await env.KSHOT_DB.prepare(
      "UPDATE event_sources SET last_checked_at = CURRENT_TIMESTAMP WHERE event_slug = ?"
    ).bind(slug).run();
    return { success: false, slug, changed: false, error: "No event source could be fetched." };
  }

  let changed = false;
  let compared = 0;
  let initialized = 0;

  for (const source of fetched.successfulSources) {
    const sourceName = String(source.source || "");
    const sourceUrl = sourceName;

    const existing = await env.KSHOT_DB.prepare(
      "SELECT evidence_json FROM event_sources WHERE event_slug = ? AND source_url = ?"
    ).bind(slug, sourceUrl).first();

    let evidence = {};
    try {
      evidence = JSON.parse(existing?.evidence_json || "{}");
    } catch {}

    const oldHash = String(evidence.contentHash || "");
    const newHash = String(source.contentHash || "");
    if (!newHash) {
      await env.KSHOT_DB.prepare(
        "UPDATE event_sources SET http_status = ?, last_checked_at = CURRENT_TIMESTAMP WHERE event_slug = ? AND source_url = ?"
      ).bind(Number(source.status) || 200, slug, sourceUrl).run();
      continue;
    }

    if (oldHash && oldHash !== newHash) changed = true;
    const oldSourceDate = String(evidence.sourceDate || "");
    const newSourceDate = String(source.sourceDate || "");
    if (oldSourceDate && newSourceDate && oldSourceDate !== newSourceDate) changed = true;
    if (!oldHash) initialized++;

    const updatedEvidence = {
      ...evidence,
      title: source.title || evidence.title || "",
      textLength: source.textLength || String(source.extractedText || "").length,
      structuredTextLength: source.structuredTextLength || String(source.structuredText || "").length,
      sourceTextTruncated: Boolean(source.sourceTextTruncated),
      contentHash: newHash,
      headings: source.structuredContent?.headings?.length || 0,
      tables: source.structuredContent?.tables?.length || 0,
      images: source.structuredContent?.images?.length || 0,
      sourceDate: source.sourceDate || evidence.sourceDate || null,
      lastContentCheck: new Date().toISOString(),
    };

    await env.KSHOT_DB.prepare(
      `INSERT INTO event_sources
         (event_slug, source_name, source_url, http_status, evidence_json, last_checked_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(event_slug, source_url) DO UPDATE SET
         source_name = excluded.source_name,
         http_status = excluded.http_status,
         evidence_json = excluded.evidence_json,
         last_checked_at = CURRENT_TIMESTAMP`
    ).bind(
      slug,
      sourceName || "Kingshot source",
      sourceUrl,
      Number(source.status) || 200,
      JSON.stringify(updatedEvidence)
    ).run();

    compared++;
  }

  if (changed) {
    await env.KSHOT_DB.prepare(
      `INSERT INTO event_sync_queue
         (event_slug, task_type, status, priority, created_at, updated_at)
       VALUES (?, 'refresh_analysis', 'pending', 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT(event_slug) DO UPDATE SET
         task_type = 'refresh_analysis',
         status = CASE
           WHEN event_sync_queue.status = 'processing' THEN 'processing'
           ELSE 'pending'
         END,
         priority = 10,
         next_attempt_at = NULL,
         last_error = NULL,
         updated_at = CURRENT_TIMESTAMP`
    ).bind(slug).run();
  }

  return { success: true, slug, changed, comparedSources: compared, initializedHashes: initialized };
}

async function getD1RecordCounts(env) {
  const names = ["events", "event_aliases", "event_details", "event_sources", "sync_runs", "event_sync_queue"];
  const counts = {};
  for (const name of names) {
    const row = await env.KSHOT_DB.prepare(`SELECT COUNT(*) AS total FROM ${name}`).first();
    counts[name] = Number(row?.total || 0);
  }
  return counts;
}


function eventNameSimilarity(a, b) {
  const left = normalizeTextForComparison(a);
  const right = normalizeTextForComparison(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) {
    return Math.min(left.length, right.length) / Math.max(left.length, right.length) * 0.96;
  }
  const aTokens = new Set(left.split(" ").filter(Boolean));
  const bTokens = new Set(right.split(" ").filter(Boolean));
  const intersection = [...aTokens].filter(token => bTokens.has(token)).length;
  const union = new Set([...aTokens, ...bTokens]).size || 1;
  const tokenScore = intersection / union;
  const maxLen = Math.max(left.length, right.length);
  if (maxLen > 100) return tokenScore;
  let previous = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i++) {
    const current = [i];
    for (let j = 1; j <= right.length; j++) {
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1,
        previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return Math.max(1 - previous[right.length] / maxLen, tokenScore);
}

async function getDatabaseEventCandidates(env) {
  if (!env?.KSHOT_DB) return [];
  const result = await env.KSHOT_DB.prepare(
    `SELECT e.slug, e.english_name, e.arabic_name, e.verified, e.status,
            a.alias, a.alias_language
     FROM events e
     LEFT JOIN event_aliases a ON a.event_slug = e.slug
     ORDER BY e.english_name COLLATE NOCASE`
  ).all();
  const bySlug = new Map();
  for (const row of result.results || []) {
    const slug = String(row.slug || "");
    if (!slug) continue;
    if (!bySlug.has(slug)) bySlug.set(slug, {
      slug, name: String(row.english_name || nameFromSlug(slug)),
      arabicName: String(row.arabic_name || ""),
      verified: Number(row.verified) === 1,
      status: String(row.status || "pending"),
      aliases: [],
    });
    if (row.alias) bySlug.get(slug).aliases.push(String(row.alias));
  }
  return Array.from(bySlug.values());
}

function findBestDatabaseEventMatch(inputName, candidates) {
  const normalizedInput = normalizeTextForComparison(inputName);
  if (!normalizedInput) return null;
  const ranked = [];
  for (const event of candidates || []) {
    const names = [event.name, event.arabicName, ...(event.aliases || [])].filter(Boolean);
    let score = 0;
    let matchedName = "";
    for (const name of names) {
      const candidate = normalizeTextForComparison(name);
      const current = candidate === normalizedInput ? 1 : eventNameSimilarity(normalizedInput, candidate);
      if (current > score) { score = current; matchedName = name; }
    }
    if (score >= 0.78) ranked.push({ ...event, score, matchedName });
  }
  ranked.sort((a, b) => b.score - a.score);
  if (!ranked.length) return null;
  if (ranked.length > 1 && ranked[0].score - ranked[1].score < 0.06) {
    return { ambiguous: true, matches: ranked.slice(0, 5) };
  }
  return ranked[0];
}

async function handleWorkerFetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    const url = new URL(request.url);

    // Read-only D1 connectivity check. This endpoint does not modify database data.
    if (request.method === "GET" && url.pathname === "/db-status") {
      if (!env.KSHOT_DB) {
        return jsonResponse({
          success: false,
          bindingAvailable: false,
          bindingName: "KSHOT_DB",
          error: "D1 binding KSHOT_DB is not available to this Worker deployment.",
        }, 500);
      }

      try {
        const ping = await env.KSHOT_DB.prepare("SELECT 1 AS connected").first();
        const tableResult = await env.KSHOT_DB.prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('events', 'event_aliases', 'event_details', 'event_sources', 'sync_runs', 'event_sync_queue') ORDER BY name"
        ).all();
        const indexResult = await env.KSHOT_DB.prepare(
          "SELECT name FROM sqlite_master WHERE type = 'index' AND name IN ('idx_events_english_name', 'idx_events_arabic_name', 'idx_event_aliases_normalized', 'idx_event_sources_slug', 'idx_events_status', 'idx_event_sync_queue_status_priority') ORDER BY name"
        ).all();

        const tables = (tableResult.results || []).map(row => row.name);
        const indexes = (indexResult.results || []).map(row => row.name);
        const expectedTables = [
          "events",
          "event_aliases",
          "event_details",
          "event_sources",
          "sync_runs",
          "event_sync_queue",
        ];
        const expectedIndexes = [
          "idx_events_english_name",
          "idx_events_arabic_name",
          "idx_event_aliases_normalized",
          "idx_event_sources_slug",
          "idx_events_status",
          "idx_event_sync_queue_status_priority",
        ];
        const missingTables = expectedTables.filter(name => !tables.includes(name));
        const missingIndexes = expectedIndexes.filter(name => !indexes.includes(name));

        return jsonResponse({
          success: ping?.connected === 1 && missingTables.length === 0 && missingIndexes.length === 0,
          bindingAvailable: true,
          bindingName: "KSHOT_DB",
          databaseConnected: ping?.connected === 1,
          databaseName: "kingshot_events_db",
          tables,
          tableCount: tables.length,
          missingTables,
          indexes,
          indexCount: indexes.length,
          missingIndexes,
          readOnlyTest: true,
        });
      } catch (error) {
        return jsonResponse({
          success: false,
          bindingAvailable: true,
          bindingName: "KSHOT_DB",
          databaseConnected: false,
          error: String(error),
        }, 500);
      }
    }

    if (request.method === "GET" && url.pathname === "/") {
      return jsonResponse({
        success: true,
        service: "Kingshot AI Event Studio",
        status: "Worker is running",
        aiBinding: Boolean(env.AI),
        currentAIModel: AI_MODEL,
        fallbackAIModel: FALLBACK_MODEL,
        legacyLlamaTestModel: LLAMA_MODEL,
        visionAIModel: VISION_MODEL,
        visionImageLimitPerEvent: MAX_VISION_IMAGES_PER_EVENT,
        analysisEngineVersion: ANALYSIS_ENGINE_VERSION,
        analysisMethod: "Llama 3.1 8B fast primary, GLM 4.7 fallback on immediate failures, reward-image extraction with Llama 3.2 Vision, unified Arabic analysis with strict source evidence",
        designMode: "single",
        endpoints: [
          "/db-status",
          "/db-counts",
          "POST /sync-events (requires SYNC_SECRET)",
          "POST /backfill-events (requires SYNC_SECRET; body: {batchSize: 1..3})",
          "GET /test-ai (requires SYNC_SECRET)",
          "GET /test-llama (requires SYNC_SECRET)",
          "/recognize-event",
          "/test-sources",
          "/extract-events",
          "GET /extract-event-details?slug=... (returns cached analysis when available; refresh=true requires SYNC_SECRET)",
          "GET /test-event-sources?slug=... (requires SYNC_SECRET; read-only source diagnostics)",
        ],
      });
    }

    if (request.method === "GET" && url.pathname === "/test-ai") {
      const suppliedSecret = request.headers.get("Authorization") || "";
      if (!env.SYNC_SECRET || suppliedSecret !== `Bearer ${env.SYNC_SECRET}`) {
        return jsonResponse({ success: false, error: "Unauthorized" }, 401);
      }
      const startedAt = Date.now();

      try {
        const result = await runAI(
          env,
          [
            {
              role: "system",
              content: "أنت مساعد يتحدث باللغة العربية.",
            },
            {
              role: "user",
              content: "اكتب جملة عربية قصيرة تؤكد نجاح اختبار الذكاء الاصطناعي.",
            },
          ],
          150
        );

        return jsonResponse({
          success: true,
          stage: "AI_TEST",
          aiModel: AI_MODEL,
          elapsedMs: Date.now() - startedAt,
          result,
        });
      } catch (error) {
        return jsonResponse({
          success: false,
          stage: "AI_TEST",
          aiModel: AI_MODEL,
          elapsedMs: Date.now() - startedAt,
          error: String(error),
        }, 502);
      }
    }

    if (request.method === "GET" && url.pathname === "/test-llama") {
      const suppliedSecret = request.headers.get("Authorization") || "";
      if (!env.SYNC_SECRET || suppliedSecret !== `Bearer ${env.SYNC_SECRET}`) {
        return jsonResponse({ success: false, error: "Unauthorized" }, 401);
      }
      const startedAt = Date.now();

      try {
        const result = await runAIWithModel(
          env,
          LLAMA_MODEL,
          [
            {
              role: "system",
              content: "أنت مساعد عربي. أجب مباشرة وباختصار شديد. لا تشرح ولا تضف أي نص آخر.",
            },
            {
              role: "user",
              content: "اكتب حرفياً: تم اجتياز اختبار نموذج Llama بنجاح.",
            },
          ],
          100
        );

        const finalContent = extractFinalContent(result);
        const message = result?.choices?.[0]?.message || {};

        return jsonResponse({
          success: finalContent.length > 0,
          test: "Llama final content test",
          stage: "LLAMA_TEST",
          aiModel: LLAMA_MODEL,
          elapsedMs: Date.now() - startedAt,
          contentFound: finalContent.length > 0,
          response: finalContent || null,
          finishReason: result?.choices?.[0]?.finish_reason || null,
          reasoningContentFound:
            typeof message.reasoning_content === "string" &&
            message.reasoning_content.trim().length > 0,
          usage: result?.usage || null,
        }, finalContent ? 200 : 502);
      } catch (error) {
        return jsonResponse({
          success: false,
          test: "Llama final content test",
          stage: "LLAMA_TEST",
          aiModel: LLAMA_MODEL,
          elapsedMs: Date.now() - startedAt,
          error: String(error),
        }, 502);
      }
    }

    if (request.method === "POST" && url.pathname === "/recognize-event") {
      try {
        let body;

        try {
          body = await request.json();
        } catch {
          return jsonResponse({
            success: false,
            error: "Invalid JSON",
          }, 400);
        }

        const eventName = String(body.eventName || "").trim();

        if (!eventName) {
          return jsonResponse({
            success: false,
            error: "Event name is required",
          }, 400);
        }

        if (eventName.length > 120) {
          return jsonResponse({
            success: false,
            error: "Event name is too long",
          }, 400);
        }

        const databaseCandidates = await getDatabaseEventCandidates(env);
        const databaseMatch = findBestDatabaseEventMatch(eventName, databaseCandidates);

        if (databaseMatch?.ambiguous) {
          return jsonResponse({
            success: true,
            verifiedBySources: false,
            needsUserConfirmation: true,
            recognitionMethod: "database_fuzzy_match_ambiguous",
            inputArabicName: eventName,
            matchStatus: "ambiguous",
            confidence: "medium",
            candidates: databaseMatch.matches.map(item => ({
              slug: item.slug, englishName: item.name, arabicName: item.arabicName,
              matchedAlias: item.matchedName, confidence: Number(item.score.toFixed(3)),
            })),
            reason: "وجد النظام أكثر من فعالية متقاربة في قاعدة البيانات؛ يلزم اختيار المقصودة.",
          });
        }

        if (databaseMatch && databaseMatch.score >= 0.92) {
          return jsonResponse({
            success: true,
            verifiedBySources: databaseMatch.verified === true && databaseMatch.status === "verified",
            needsUserConfirmation: !(databaseMatch.verified === true && databaseMatch.status === "verified"),
            recognitionMethod: "database_exact_or_near_match",
            inputArabicName: eventName,
            possibleArabicName: databaseMatch.arabicName || getArabicEventName(databaseMatch.slug),
            englishName: databaseMatch.name,
            slug: databaseMatch.slug,
            aliases: databaseMatch.aliases,
            matchStatus: "possible_match",
            confidence: "high",
            reason: databaseMatch.verified === true && databaseMatch.status === "verified"
              ? "تم العثور على الفعالية ومطابقة اسمها، كما أن تحليلها محفوظ ومكتمل التحقق."
              : "تم التعرف على هوية الفعالية من قاعدة البيانات، لكن بياناتها لم تجتز التحقق الكامل بعد؛ يلزم تأكيد الفعالية أو مراجعة تحليلها.",
            databaseMatch: true,
            databaseStatus: databaseMatch.status,
            databaseVerified: databaseMatch.verified,
          });
        }

        const catalog = await fetchEventCatalog();
        const knownAlias = findKnownArabicAlias(eventName);

        if (knownAlias) {
          const matchedEvent = catalog.events.find(
            item => item.slug.toLowerCase() === knownAlias.slug
          );

          if (!matchedEvent) {
            return jsonResponse({
              success: true,
              verifiedBySources: false,
              needsUserConfirmation: true,
              inputArabicName: eventName,
              possibleArabicName: knownAlias.alias,
              englishName: "",
              slug: knownAlias.slug,
              aliases: EVENT_NAME_ALIASES[knownAlias.slug] || [],
              matchStatus: "unknown",
              confidence: "low",
              reason: "الاسم يطابق اسماً عربياً معروفاً، لكن معرّف الفعالية لم يظهر في قائمة الفعاليات الحالية للمصادر.",
              catalogTotalEvents: catalog.events.length,
              catalogSuccessfulSources: catalog.successfulSources,
              sources: catalog.sourceResults.map(item => item.source),
            });
          }

          return jsonResponse({
            success: true,
            verifiedBySources: true,
            needsUserConfirmation: true,
            recognitionMethod: "known_arabic_alias_and_live_catalog",
            inputArabicName: eventName,
            possibleArabicName: knownAlias.alias,
            englishName: matchedEvent.name,
            slug: matchedEvent.slug,
            aliases: EVENT_NAME_ALIASES[knownAlias.slug] || [],
            matchStatus: "possible_match",
            confidence: "high",
            reason: "تمت مطابقة الاسم العربي مع اسم بديل معروف، ثم التأكد من وجود معرّف الفعالية في قائمة الفعاليات المستخرجة من المصادر.",
            eventUrl: matchedEvent.url,
            sources: catalog.sourceResults
              .filter(item => item.success)
              .map(item => item.source),
            catalogTotalEvents: catalog.events.length,
            catalogSuccessfulSources: catalog.successfulSources,
          });
        }

        const liveCandidates = catalog.events.map(item => ({
          name: item.name, slug: item.slug, aliases: [], origin: "live_catalog",
        }));
        const dbCandidates = databaseCandidates.map(item => ({
          name: item.name, arabicName: item.arabicName, aliases: item.aliases,
          slug: item.slug, origin: "database",
        }));
        const candidateMap = new Map();
        for (const candidate of [...liveCandidates, ...dbCandidates]) {
          if (!candidateMap.has(candidate.slug)) candidateMap.set(candidate.slug, candidate);
          else {
            const existing = candidateMap.get(candidate.slug);
            existing.aliases = [...new Set([
              ...(existing.aliases || []), ...(candidate.aliases || []), candidate.arabicName || "",
            ].filter(Boolean))];
          }
        }
        const candidates = Array.from(candidateMap.values());

        if (candidates.length === 0) {
          return jsonResponse({
            success: false,
            stage: "EVENT_CATALOG",
            error: "لم نتمكن من استخراج قائمة الفعاليات من المصادر.",
            catalogSuccessfulSources: catalog.successfulSources,
          }, 502);
        }

        const aiResult = await runAIWithModel(
          env,
          LLAMA_MODEL,
          [
            {
              role: "system",
              content: `أنت متخصص في مطابقة أسماء فعاليات لعبة Kingshot. اختر فقط من قائمة الفعاليات المقدمة من قاعدة بيانات التطبيق أو المصادر الحية. قد يكون اسم المستخدم عربياً أو إنجليزياً أو مكتوباً بخطأ بسيط أو باسم مختصر. افحص الاسم العربي والإنجليزي والأسماء البديلة. لا تخترع اسماً أو slug ولا تقترح فعالية غير موجودة في القائمة. إذا لم يوجد تطابق واضح فأعد matchStatus بقيمة unknown. أعد JSON فقط بالشكل: {"possibleArabicName":"","englishName":"","slug":"","aliases":[],"matchStatus":"possible_match أو unknown","reason":""}`,
            },
            {
              role: "user",
              content: `اسم الفعالية الذي أدخله المستخدم: ${eventName}\n\nقائمة الفعاليات من قاعدة البيانات والمصادر الحية: ${JSON.stringify(candidates)}\n\nاختر التطابق الأقرب من هذه القائمة فقط. إذا كان هناك أكثر من احتمال متقارب، أعد unknown واذكر ذلك في reason.`,
            },
          ],
          500,
          {
            jsonMode: true,
            temperature: 0.1,
          }
        );

        const aiContent = extractFinalContent(aiResult);
        if (!aiContent) throw new Error("Llama returned empty final content");

        const data = parseAIJson(aiContent);

        const liveVerifiedEvent = catalog.events.find(
          item =>
            item.slug === String(data.slug || "") &&
            item.name === String(data.englishName || "")
        );
        const databaseCandidate = databaseCandidates.find(
          item =>
            item.slug === String(data.slug || "") &&
            item.name === String(data.englishName || "")
        );
        const matchedEvent = liveVerifiedEvent || databaseCandidate;
        const trustedDatabaseEvent = Boolean(
          databaseCandidate &&
          databaseCandidate.verified === true &&
          databaseCandidate.status === "verified"
        );

        const confidenceOk =
          data.matchStatus === "possible_match" &&
          Boolean(matchedEvent);
        const sourceVerified = Boolean(liveVerifiedEvent || trustedDatabaseEvent);

        return jsonResponse({
          success: true,
          verifiedBySources: confidenceOk && sourceVerified,
          needsUserConfirmation: true,
          recognitionMethod: "llama_candidate_match_and_catalog",
          inputArabicName: eventName,
          possibleArabicName: String(data.possibleArabicName || (matchedEvent ? getArabicEventName(matchedEvent.slug) : "")),
          englishName: confidenceOk ? matchedEvent.name : "",
          slug: confidenceOk ? matchedEvent.slug : "",
          aliases: Array.isArray(data.aliases)
            ? data.aliases.map(String)
            : [],
          matchStatus: confidenceOk ? "possible_match" : "unknown",
          confidence: confidenceOk && sourceVerified ? "medium" : "low",
          reason: String(data.reason || "") + (
            confidenceOk && !sourceVerified
              ? " ملاحظة: تم التعرف على الاسم من سجل قاعدة البيانات، لكن سجل الفعالية لم يجتز التحقق من المصادر بعد."
              : ""
          ),
          databaseStatus: databaseCandidate?.status || null,
          databaseVerified: databaseCandidate?.verified || false,
          eventUrl: confidenceOk ? (matchedEvent.url || null) : null,
          sources: catalog.sourceResults
            .filter(item => item.success)
            .map(item => item.source),
          catalogTotalEvents: catalog.events.length,
          catalogSuccessfulSources: catalog.successfulSources,
        });
      } catch (error) {
        return jsonResponse({
          success: false,
          stage: "EVENT_RECOGNITION",
          error: String(error),
        }, 502);
      }
    }

    if (request.method === "GET" && url.pathname === "/test-sources") {
      const diagnosticSources = [...new Set([
        ...EVENT_SOURCES,
        "https://centurygames.helpshift.com/hc/en/140-kingshot/?l=en",
        "https://mobalyst.com/kingshot/guides",
        "https://www.kingshotguide.org/guide",
        "https://kingshotalmanach.com/",
        "https://kingshotpro.com/events-guide.html",
      ])];
      const results = await mapWithConcurrency(
        diagnosticSources,
        4,
        async source => {
          const startedAt = Date.now();

          try {
            const response = await fetchWithTimeout(source);
            const html = await response.text();

            return {
              source,
              status: response.status,
              success: response.ok,
              contentLength: html.length,
              pageTitle: extractPageTitle(html),
              elapsedMs: Date.now() - startedAt,
              sample: html.substring(0, 500),
            };
          } catch (error) {
            return {
              source,
              success: false,
              elapsedMs: Date.now() - startedAt,
              error: String(error),
            };
          }
        }
      );

      return jsonResponse({
        success: true,
        test: "Kingshot sources connectivity",
        sourceResults: results,
      });
    }


    if (request.method === "POST" && url.pathname === "/internal/check-event-sources") {
      const suppliedSecret = request.headers.get("Authorization") || "";
      if (!env.SYNC_SECRET || suppliedSecret !== `Bearer ${env.SYNC_SECRET}`) {
        return jsonResponse({ success: false, error: "Unauthorized" }, 401);
      }
      if (!env.KSHOT_DB) {
        return jsonResponse({ success: false, error: "D1 binding KSHOT_DB is unavailable." }, 500);
      }
      try {
        const body = await request.json();
        const slug = canonicalizeEventSlug(String(body?.slug || "").trim().toLowerCase());
        if (!validateSlug(slug)) {
          return jsonResponse({ success: false, error: "Invalid event slug." }, 400);
        }
        return jsonResponse(await checkEventSourceChanges(env, slug));
      } catch (error) {
        return jsonResponse({ success: false, error: String(error) }, 502);
      }
    }

    if (request.method === "POST" && url.pathname === "/sync-events") {
      const suppliedSecret = request.headers.get("Authorization") || "";
      if (!env.SYNC_SECRET || suppliedSecret !== `Bearer ${env.SYNC_SECRET}`) {
        return jsonResponse({ success: false, error: "Unauthorized. Configure SYNC_SECRET and send it as a Bearer token." }, 401);
      }
      if (!env.KSHOT_DB) {
        return jsonResponse({ success: false, error: "D1 binding KSHOT_DB is unavailable." }, 500);
      }

      const startedAt = Date.now();
      let runId = null;
      try {
        const runInsert = await env.KSHOT_DB.prepare(
          "INSERT INTO sync_runs (status) VALUES ('running')"
        ).run();
        runId = runInsert.meta?.last_row_id || null;

        const catalog = await fetchEventCatalog();
        if (!catalog.successfulSources || !(catalog.events || []).length) {
          throw new Error("No usable event catalog entries were extracted from the configured sources.");
        }
        const saveResult = await saveEventCatalogToD1(env, catalog.events || [], runId);
        await env.KSHOT_DB.prepare(
          "DELETE FROM sync_runs WHERE finished_at IS NOT NULL AND finished_at < datetime('now', '-90 days')"
        ).run();

        const counts = await getD1RecordCounts(env);

        if (runId !== null) {
          await env.KSHOT_DB.prepare(
            "UPDATE sync_runs SET finished_at = CURRENT_TIMESTAMP, status = 'completed', events_found = ?, events_updated = ? WHERE id = ?"
          ).bind((catalog.events || []).length, saveResult.eventsUpdated, runId).run();
        }

        return jsonResponse({
          success: true,
          operation: "event_catalog_sync",
          eventsFound: (catalog.events || []).length,
          catalogSuccessfulSources: catalog.successfulSources || 0,
          catalogSources: (catalog.sourceResults || []).map(item => ({
            source: item.source,
            success: Boolean(item.success),
            status: Number(item.status || 0),
            eventsFound: (item.events || []).length,
            error: item.error || null,
          })),
          ...saveResult,
          counts,
          elapsedMs: Date.now() - startedAt,
        });
      } catch (error) {
        if (runId !== null) {
          try {
            await env.KSHOT_DB.prepare(
              "UPDATE sync_runs SET finished_at = CURRENT_TIMESTAMP, status = 'failed', errors_json = ? WHERE id = ?"
            ).bind(JSON.stringify([String(error)]), runId).run();
          } catch {}
        }
        return jsonResponse({
          success: false,
          operation: "event_catalog_sync",
          error: String(error),
          elapsedMs: Date.now() - startedAt,
        }, 502);
      }
    }

    if (request.method === "POST" && url.pathname === "/backfill-events") {
      const suppliedSecret = request.headers.get("Authorization") || "";
      if (!env.SYNC_SECRET || suppliedSecret !== `Bearer ${env.SYNC_SECRET}`) {
        return jsonResponse({ success: false, error: "Unauthorized" }, 401);
      }
      if (!env.KSHOT_DB) {
        return jsonResponse({ success: false, error: "D1 binding KSHOT_DB is unavailable." }, 500);
      }

      const startedAt = Date.now();
      let requestedBatchSize=2,requestBody={};
      try{requestBody=await request.json().catch(()=>({}));const parsed=Number(requestBody?.batchSize);if(Number.isFinite(parsed)&&parsed>0)requestedBatchSize=Math.floor(parsed);}catch{}
      const batchSize=Math.max(1,Math.min(3,requestedBatchSize));
      let refreshCatalog=typeof requestBody?.refreshCatalog==="boolean"?requestBody.refreshCatalog:null;
      const retryFailed=requestBody?.retryFailed===true;
      const retrySlugs=[...new Set((Array.isArray(requestBody?.retrySlugs)?requestBody.retrySlugs:[])
        .map(value=>canonicalizeEventSlug(String(value||"").trim().toLowerCase()))
        .filter(validateSlug))].slice(0,10);
      try{
        const current=await env.KSHOT_DB.prepare("SELECT COUNT(*) AS total FROM events").first();
        if(refreshCatalog===null)refreshCatalog=Number(current?.total||0)===0;
        let catalogResult=null;
        if(refreshCatalog){
          const catalogResponse = await handleWorkerFetch(
            new Request("https://internal.kingshot.local/sync-events", {
              method: "POST",
              headers: { "Authorization": `Bearer ${env.SYNC_SECRET}` },
            }),
            env
          );
          catalogResult=await catalogResponse.json().catch(()=>null);
          if(!catalogResponse.ok||!catalogResult?.success)return jsonResponse({success:false,stage:"CATALOG_SYNC",error:catalogResult?.error||`Catalog sync failed: HTTP ${catalogResponse.status}`,catalogResult,elapsedMs:Date.now()-startedAt},502);
        }
        if(retryFailed)await env.KSHOT_DB.prepare(
          `UPDATE event_sync_queue SET status='pending',attempts=0,next_attempt_at=NULL,last_error=COALESCE(last_error,'Manual retry requested'),updated_at=CURRENT_TIMESTAMP WHERE status IN ('retry','needs_review')`
        ).run();
        if(retrySlugs.length){
          for(const retrySlug of retrySlugs){
            await env.KSHOT_DB.prepare(
              `UPDATE event_sync_queue
               SET status='pending',attempts=0,priority=0,next_attempt_at=NULL,
                   last_error=COALESCE(last_error,'Targeted manual retry requested'),
                   updated_at=CURRENT_TIMESTAMP
               WHERE event_slug=? AND status IN ('retry','needs_review','pending')`
            ).bind(retrySlug).run();
          }
        }

        // Recover abandoned work from interrupted manual backfill calls.
        await env.KSHOT_DB.prepare(
          `UPDATE event_sync_queue
           SET status = 'pending',
               last_error = COALESCE(last_error, 'Recovered after interrupted backfill request'),
               updated_at = CURRENT_TIMESTAMP
           WHERE status = 'processing'
             AND last_attempt_at < datetime('now', '-20 minutes')`
        ).run();

        const processedEvents = [];
        let attempted = 0;

        while (attempted < batchSize) {
          const task = await env.KSHOT_DB.prepare(
            `SELECT q.event_slug
             FROM event_sync_queue q
             LEFT JOIN event_details d ON d.event_slug = q.event_slug
             WHERE q.status IN ('pending', 'retry')
               AND (q.next_attempt_at IS NULL OR q.next_attempt_at <= CURRENT_TIMESTAMP)
             ORDER BY q.priority ASC, q.created_at ASC
             LIMIT 1`
          ).first();

          if (!task?.event_slug) break;
          const slug = String(task.event_slug);

          const claim = await env.KSHOT_DB.prepare(
            `UPDATE event_sync_queue
             SET status = 'processing',
                 attempts = attempts + 1,
                 last_attempt_at = CURRENT_TIMESTAMP,
                 updated_at = CURRENT_TIMESTAMP
             WHERE event_slug = ?
               AND status IN ('pending', 'retry')`
          ).bind(slug).run();

          if (!claim.meta?.changes) continue;

          attempted++;
          try {
            const detailResponse = await handleWorkerFetch(
              new Request(
                `https://internal.kingshot.local/extract-event-details?slug=${encodeURIComponent(slug)}&refresh=true`,
                { headers: { "Authorization": `Bearer ${env.SYNC_SECRET}` } }
              ),
              env
            );
            const detailContentType = detailResponse.headers.get("content-type") || "";
            const detailRawBody = await detailResponse.text();
            let detailResult = null;
            try { detailResult = JSON.parse(detailRawBody); } catch {}
            const saved = Boolean(detailResponse.ok && detailResult?.success && detailResult?.databaseSave?.saved);

            if (saved) {
              processedEvents.push({
                slug,
                success: true,
                complete: Boolean(detailResult?.validation?.complete),
                sourceCount: Number(detailResult?.databaseSave?.sourceCount || 0),
              });
              if (detailResult?.databaseSave?.validationComplete !== true) {
                await env.KSHOT_DB.prepare(
                  `UPDATE event_sync_queue
                   SET status = 'needs_review',
                       last_error = 'تم حفظ تحليل جزئي مسترد من JSON؛ يلزم التحقق اليدوي.',
                       next_attempt_at = NULL,
                       updated_at = CURRENT_TIMESTAMP
                   WHERE event_slug = ?`
                ).bind(slug).run();
              }
            } else {
              const failure = String(
                detailResult?.analysisError ||
                detailResult?.databaseSaveError ||
                detailResult?.error ||
                `HTTP ${detailResponse.status}`
              ).slice(0, 1000);
              await env.KSHOT_DB.prepare(
                `UPDATE event_sync_queue
                 SET status=CASE WHEN attempts>=3 THEN 'needs_review' ELSE 'retry' END,
                     last_error = ?,
                     next_attempt_at=CASE WHEN attempts>=3 THEN NULL ELSE datetime('now','+1 day') END,
                     updated_at=CURRENT_TIMESTAMP
                 WHERE event_slug = ?`
              ).bind(failure, slug).run();
              processedEvents.push({
                slug,
                success: false,
                error: failure,
                detailEndpoint: {
                  requestedUrl: new URL(`/extract-event-details?slug=${encodeURIComponent(slug)}&refresh=true`, request.url).href,
                  responseUrl: detailResponse.url || null,
                  httpStatus: detailResponse.status,
                  contentType: detailContentType,
                  responseBodyPreview: detailRawBody.slice(0, 1800),
                },
                sourceDiagnostics: Array.isArray(detailResult?.sourceResults)
                  ? detailResult.sourceResults.map(item => ({
                      source: item.source || null,
                      success: Boolean(item.success),
                      status: Number(item.status || 0),
                      title: item.title || null,
                      textLength: Number(item.textLength || 0),
                      error: item.error || null,
                      searchDiagnostics: Array.isArray(item.searchDiagnostics) ? item.searchDiagnostics : undefined,
                    }))
                  : [],
                analysisStage: detailResult?.stage || detailResult?.analysisStage || null,
                analysisDiagnostics: detailResult?.analysisDiagnostics || null,
                primaryModelError: detailResult?.primaryModelError || detailResult?.analysisDiagnostics?.primaryModelError || null,
                fallbackModelError: detailResult?.fallbackModelError || detailResult?.analysisDiagnostics?.fallbackModelError || null,
                chunkDiagnostics: detailResult?.chunkDiagnostics || detailResult?.analysisDiagnostics?.chunkDiagnostics || [],
                modelAttempts: detailResult?.modelAttempts || detailResult?.analysisDiagnostics?.modelAttempts || [],
                imageVisionDiagnostics: detailResult?.imageVisionDiagnostics || detailResult?.analysisDiagnostics?.imageVisionDiagnostics || null,
              });
            }
          } catch (error) {
            const failure = String(error).slice(0, 1000);
            await env.KSHOT_DB.prepare(
              `UPDATE event_sync_queue
               SET status=CASE WHEN attempts>=3 THEN 'needs_review' ELSE 'retry' END,
                   last_error = ?,
                   next_attempt_at=CASE WHEN attempts>=3 THEN NULL ELSE datetime('now','+1 day') END,
                   updated_at=CURRENT_TIMESTAMP
               WHERE event_slug = ?`
            ).bind(failure, slug).run();
            processedEvents.push({ slug, success: false, error: failure });
          }
        }

        const pending=await env.KSHOT_DB.prepare(`SELECT COUNT(*) AS total FROM event_sync_queue WHERE status IN ('pending','retry','processing')`).first();
        const deferredRetries=await env.KSHOT_DB.prepare("SELECT COUNT(*) AS total FROM event_sync_queue WHERE status='retry' AND next_attempt_at>CURRENT_TIMESTAMP AND attempts<3").first();
        const needsReview = await env.KSHOT_DB.prepare(
          "SELECT COUNT(*) AS total FROM event_sync_queue WHERE status = 'needs_review'"
        ).first();
        const counts = await getD1RecordCounts(env);

        return jsonResponse({
          success: true,
          operation: "initial_event_backfill",
          catalog:catalogResult?{refreshed:true,eventsFound:catalogResult.eventsFound,eventsUpdated:catalogResult.eventsUpdated}:{refreshed:false},
          retrySlugs,
          batchSize,
          attempted,
          processedEvents,
          remainingTasks:Number(pending?.total||0),
          deferredRetries:Number(deferredRetries?.total||0),
          needsReview:Number(needsReview?.total||0),
          catalogRefreshed:Boolean(catalogResult),
          counts,
          nextStep:Number(pending?.total||0)>0
            ? (Number(deferredRetries?.total||0)>0?"Continue with refreshCatalog:false. To retry deferred failures use retryFailed:true; each event is limited to three attempts.":"Continue with POST /backfill-events using refreshCatalog:false.")
            : "No pending analysis tasks remain. Review events marked needs_review.",
          elapsedMs: Date.now() - startedAt,
        });
      } catch (error) {
        return jsonResponse({
          success: false,
          operation: "initial_event_backfill",
          error: String(error),
          elapsedMs: Date.now() - startedAt,
        }, 502);
      }
    }

    if (request.method === "GET" && url.pathname === "/db-counts") {
      if (!env.KSHOT_DB) return jsonResponse({ success: false, error: "D1 binding KSHOT_DB is unavailable." }, 500);
      try {
        return jsonResponse({ success: true, counts: await getD1RecordCounts(env), readOnlyTest: true });
      } catch (error) {
        return jsonResponse({ success: false, error: String(error) }, 500);
      }
    }

    if (request.method === "GET" && url.pathname === "/extract-events") {
      const sourceResults = await mapWithConcurrency(
        EVENT_SOURCES,
        4,
        async source => {
          try {
            const response = await fetchWithTimeout(source);

            if (!response.ok) {
              return {
                source,
                success: false,
                status: response.status,
                totalEvents: 0,
                events: [],
              };
            }

            const html = await response.text();
            const events = extractEventLinks(
              html,
              response.url || source
            );

            return {
              source,
              success: true,
              status: response.status,
              totalEvents: events.length,
              events,
            };
          } catch (error) {
            return {
              source,
              success: false,
              error: String(error),
              totalEvents: 0,
              events: [],
            };
          }
        }
      );

      const combinedEvents = [];
      const seen = new Set();

      for (const result of sourceResults) {
        for (const event of result.events || []) {
          const key = event.slug.toLowerCase();

          if (!seen.has(key)) {
            seen.add(key);

            combinedEvents.push({
              ...event,
              sources: sourceResults
                .filter(item =>
                  (item.events || []).some(
                    entry => entry.slug.toLowerCase() === key
                  )
                )
                .map(item => item.source),
            });
          }
        }
      }

      const successfulSources = sourceResults.filter(
        item => item.success
      ).length;

      const extractionSucceeded = successfulSources > 0;

      return jsonResponse({
        success: extractionSucceeded,
        test: "Kingshot event extraction",
        successfulSources,
        totalSources: sourceResults.length,
        totalUniqueEvents: combinedEvents.length,
        sourceResults,
        allEvents: combinedEvents,
        ...(extractionSucceeded
          ? {}
          : { error: "تعذر استخراج قائمة الفعاليات من جميع المصادر." }),
      }, extractionSucceeded ? 200 : 502);
    }

    if (request.method === "GET" && url.pathname === "/test-event-sources") {
      const suppliedSecret = request.headers.get("Authorization") || "";
      if (!env.SYNC_SECRET || suppliedSecret !== `Bearer ${env.SYNC_SECRET}`) {
        return jsonResponse({ success: false, error: "Unauthorized" }, 401);
      }
      if (!env.KSHOT_DB) return jsonResponse({ success: false, error: "D1 binding KSHOT_DB is unavailable." }, 500);
      const slug = canonicalizeEventSlug(String(url.searchParams.get("slug") || "").trim().toLowerCase());
      if (!slug || !validateSlug(slug)) return jsonResponse({ success: false, error: "A valid event slug is required." }, 400);
      const startedAt = Date.now();
      const stored = await env.KSHOT_DB.prepare(
        "SELECT source_name, source_url, http_status, evidence_json, last_checked_at FROM event_sources WHERE event_slug = ? ORDER BY source_name, source_url"
      ).bind(slug).all();
      const fetched = await fetchEventSources(slug, env);
      return jsonResponse({
        success: fetched.success,
        test: "read_only_event_source_diagnostics",
        readOnly: true,
        slug,
        storedSourceCount: (stored.results || []).length,
        storedSources: (stored.results || []).map(row => ({
          sourceName: row.source_name,
          sourceUrl: row.source_url,
          lastHttpStatus: row.http_status,
          lastCheckedAt: row.last_checked_at,
          evidence: (() => { try { return JSON.parse(row.evidence_json || "{}"); } catch { return null; } })(),
        })),
        sourceResults: fetched.sourceResults.map(item => ({
          source: item.source || null,
          success: Boolean(item.success),
          status: Number(item.status || 0),
          title: item.title || null,
          textLength: Number(item.textLength || item.structuredTextLength || 0),
          error: item.error || null,
          searchDiagnostics: Array.isArray(item.searchDiagnostics) ? item.searchDiagnostics : undefined,
        })),
        successfulSourceCount: fetched.successfulSources.length,
        elapsedMs: Date.now() - startedAt,
      });
    }

    if (
      request.method === "GET" &&
      url.pathname === "/extract-event-details"
    ) {
      const startedAt = Date.now();
      let currentStage = "VALIDATION";

      try {
        const slug = canonicalizeEventSlug(
          String(url.searchParams.get("slug") || "").trim().toLowerCase()
        );

        if (!slug) {
          return jsonResponse({
            success: false,
            error: "Event slug is required",
            example: "/extract-event-details?slug=defeat-nearby-beasts",
          }, 400);
        }

        if (!validateSlug(slug)) {
          return jsonResponse({
            success: false,
            error: "Invalid event slug",
          }, 400);
        }

        const forceRefresh = url.searchParams.get("refresh") === "true";
        if (forceRefresh) {
          const suppliedSecret = request.headers.get("Authorization") || "";
          if (!env.SYNC_SECRET || suppliedSecret !== `Bearer ${env.SYNC_SECRET}`) {
            return jsonResponse({ success: false, error: "Unauthorized" }, 401);
          }
        }

        if (env.KSHOT_DB && !forceRefresh) {
          const stored = await env.KSHOT_DB.prepare(
            `SELECT d.analysis_json, d.validation_json, d.content_hash, d.ai_model,
                    d.analyzed_at, e.english_name, e.arabic_name, e.verified, e.status
             FROM event_details d
             INNER JOIN events e ON e.slug = d.event_slug
             WHERE d.event_slug = ?`
          ).bind(slug).first();

          if (stored?.analysis_json) {
            try {
              const storedAnalysis = JSON.parse(stored.analysis_json);
              const storedValidation = JSON.parse(stored.validation_json || "{}");
              const storedComplete = storedValidation.complete === true ||
                (Number(stored.verified) === 1 && String(stored.status || "") === "verified");

              return jsonResponse({
                success: true,
                test: "Kingshot event details extraction",
                slug,
                eventName: storedAnalysis.eventName || stored.arabic_name || stored.english_name,
                cached: true,
                aiAnalysis: true,
                analysis: storedAnalysis,
                databaseSave: {
                  saved: true,
                  slug,
                  contentHash: stored.content_hash || null,
                  sourceCount: null,
                  preservedPreviousAnalysis: false,
                  validationComplete: storedComplete,
                  cached: true,
                },
                analysisModel: stored.ai_model || null,
                validation: storedValidation,
                needsReview: !storedComplete,
                stage: "CACHED",
                analyzedAt: stored.analyzed_at || null,
                note: storedComplete
                  ? "تم استرجاع التحليل المكتمل المحفوظ في قاعدة البيانات دون إعادة تشغيل الذكاء الاصطناعي."
                  : "تم استرجاع التحليل المحفوظ كما هو؛ حالته تحتاج إلى مراجعة. استخدم refresh=true لطلب تحليل جديد.",
              });
            } catch (cacheError) {
              console.log("Stored event analysis could not be parsed; falling back to fresh analysis:", slug, String(cacheError));
            }
          }
        }

        currentStage = "FETCH_SOURCES";
        if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] ROUTE_FETCH_START");

        const fetched = await fetchEventSources(slug, env);
        if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] ROUTE_FETCH_DONE", JSON.stringify({ successfulSources: fetched.successfulSources.length, elapsedMs: Date.now() - startedAt }));

        if (!fetched.success) {
          return jsonResponse({
            success: false,
            stage: currentStage,
            error: "Could not retrieve event details from any source",
            slug,
            sourceResults: fetched.sourceResults,
            elapsedMs: Date.now() - startedAt,
          }, 502);
        }

        currentStage = "AI_ANALYSIS";
        if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] ROUTE_ANALYSIS_START", JSON.stringify({ elapsedMs: Date.now() - startedAt }));

        const analysisResult = await analyzeEvent(
          env,
          slug,
          fetched.successfulSources
        );
        if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] ROUTE_ANALYSIS_DONE", JSON.stringify({ success: analysisResult?.success, stage: analysisResult?.stage, elapsedMs: Date.now() - startedAt }));

        if (!analysisResult.success) {
          return jsonResponse({
            success: false,
            test: "Kingshot event details extraction",
            analysisEngineVersion: ANALYSIS_ENGINE_VERSION,
            slug,
            eventName: getArabicEventName(slug),
            totalSources: fetched.sourceResults.length,
            successfulSources: fetched.successfulSources.length,
            sourceResults: fetched.sourceResults.map(item => ({
              source: item.source,
              success: item.success,
              status: item.status,
              title: item.title,
              textLength: item.textLength || 0,
              elapsedMs: item.elapsedMs,
              error: item.error || null,
            })),
            aiAnalysis: false,
            analysis: null,
            analysisModel: null,
            analysisError: analysisResult.error || analysisResult.stage,
            analysisStage: analysisResult.stage,
            analysisDiagnostics: analysisResult,
            imageVisionDiagnostics: analysisResult.imageVisionDiagnostics || null,
            needsReview: true,
            stage: analysisResult.stage,
            elapsedMs: Date.now() - startedAt,
            note: "لم يكتمل تحليل الفعالية. لم يتم اعتماد بيانات جزئية.",
          }, 502);
        }

        if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] FINAL_ANALYSIS_COPY_START");
        const finalAnalysis = {
          ...analysisResult.analysis,
        };
        if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] FINAL_ANALYSIS_COPY_DONE");

        let databaseSave = null;
        let databaseSaveError = null;
        if (env.KSHOT_DB) {
          try {
            if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] DB_SAVE_START");
            databaseSave = await saveEventAnalysisToD1(
              env,
              slug,
              finalAnalysis,
              analysisResult.validation,
              analysisResult.analysisModel,
              fetched.successfulSources
            );
            if (slug === "alliance-brawl") console.log("[AB_CPU_DIAG] DB_SAVE_DONE", JSON.stringify({ saved: databaseSave?.saved }));
          } catch (saveError) {
            databaseSaveError = String(saveError);
          }
        }

        return jsonResponse({
          success: true,
          test: "Kingshot event details extraction",
          analysisEngineVersion: ANALYSIS_ENGINE_VERSION,
          slug,
          eventName: finalAnalysis.eventName || getArabicEventName(slug),
          totalSources: fetched.sourceResults.length,
          successfulSources: fetched.successfulSources.length,
          sourceResults: fetched.sourceResults.map(item => ({
            source: item.source,
            success: item.success,
            status: item.status,
            title: item.title,
            textLength: item.textLength || 0,
            elapsedMs: item.elapsedMs,
            error: item.error || null,
          })),
          aiAnalysis: true,
          analysis: finalAnalysis,
          databaseSave,
          databaseSaveError,
          analysisModel: analysisResult.analysisModel,
          fallbackUsed: analysisResult.fallbackUsed,
          primaryModelError: analysisResult.primaryModelError || null,
          fallbackModelError: analysisResult.fallbackModelError || null,
          chunkCount: analysisResult.chunkCount,
          chunkDiagnostics: analysisResult.chunkDiagnostics,
          modelAttempts: analysisResult.modelAttempts,
          totalInputChars: analysisResult.totalInputChars,
          sourceStructure: analysisResult.sourceStructure,
          imageVisionDiagnostics: analysisResult.imageVisionDiagnostics || null,
          usage: analysisResult.usage || null,
          validation: analysisResult.validation,
          designMode: "single",
          designCount: 1,
          needsReview: !analysisResult.validation.complete,
          stage: "COMPLETED",
          elapsedMs: Date.now() - startedAt,
          note: analysisResult.validation.complete
            ? "تم تحليل المعلومات المتاحة في المصادر والتحقق من الأدلة. قد تكون بعض الأقسام فارغة إذا لم ترد معلوماتها في المصادر المسترجعة."
            : "اكتمل التحليل الأولي، لكن توجد تحذيرات في اكتمال البيانات. يجب مراجعتها قبل الاعتماد.",
        });
      } catch (error) {
        return jsonResponse({
          success: false,
          stage: currentStage,
          error: String(error),
          elapsedMs: Date.now() - startedAt,
        }, 500);
      }
    }

    return jsonResponse({
      success: false,
      error: "Endpoint not found",
    }, 404);
}

export default {
  async scheduled(controller, env, ctx) {
    const DAILY_CRON = "0 0 * * *";
    // Keep the single daily Cron invocation safely below the Workers
    // subrequest ceiling; the queue rotates through the catalog over time.
    const DAILY_SOURCE_CHECK_LIMIT = 1;
    const DAILY_ANALYSIS_LIMIT = 1;

    if (controller.cron !== DAILY_CRON) {
      console.log("Ignored unexpected cron expression:", controller.cron);
      return;
    }
    if (!env.KSHOT_DB || !env.SYNC_SECRET) {
      throw new Error("Daily sync requires KSHOT_DB and SYNC_SECRET.");
    }

    const authHeaders = {
      "Authorization": `Bearer ${env.SYNC_SECRET}`,
      "Content-Type": "application/json",
    };

    const catalogResponse = await handleWorkerFetch(
      new Request("https://internal.kingshot.local/sync-events", {
        method: "POST",
        headers: authHeaders,
      }),
      env
    );
    if (!catalogResponse.ok) {
      const errorText = await catalogResponse.text();
      throw new Error(`Daily catalog sync failed (${catalogResponse.status}): ${errorText.slice(0, 500)}`);
    }

    await env.KSHOT_DB.prepare(
      `UPDATE event_sync_queue
       SET status = 'pending', updated_at = CURRENT_TIMESTAMP
       WHERE status = 'processing'
         AND last_attempt_at < datetime('now', '-1 day')`
    ).run();

    // Rotate through previously analyzed events and compare compact source hashes.
    const checkTasks=await env.KSHOT_DB.prepare(`SELECT e.slug FROM events e INNER JOIN event_details d ON d.event_slug=e.slug LEFT JOIN event_sources s ON s.event_slug=e.slug GROUP BY e.slug ORDER BY MAX(COALESCE(s.last_checked_at,e.updated_at,'1970-01-01 00:00:00')) ASC,e.slug ASC LIMIT ${DAILY_SOURCE_CHECK_LIMIT}`).all();
    let sourceChecks=0;
    for(const checkTask of (checkTasks.results||[])){
      try {
        const r = await handleWorkerFetch(
          new Request("https://internal.kingshot.local/internal/check-event-sources", {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify({ slug: String(checkTask.slug) }),
          }),
          env
        );
        if (!r.ok) console.log("Daily source check failed:", checkTask.slug, r.status);
        else sourceChecks++;
      } catch (error) {
        console.log("Daily source check error:", checkTask.slug, String(error));
      }
    }

    let processed = 0;
    while (processed < DAILY_ANALYSIS_LIMIT) {
      const task = await env.KSHOT_DB.prepare(
        `SELECT event_slug
         FROM event_sync_queue
         WHERE status IN ('pending', 'retry')
           AND (next_attempt_at IS NULL OR next_attempt_at <= CURRENT_TIMESTAMP)
         ORDER BY priority ASC, created_at ASC
         LIMIT 1`
      ).first();
      if (!task?.event_slug) break;

      const slug = String(task.event_slug);
      const claim = await env.KSHOT_DB.prepare(
        `UPDATE event_sync_queue
         SET status = 'processing',
             attempts = attempts + 1,
             last_attempt_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE event_slug = ?
           AND status IN ('pending', 'retry')
           AND (next_attempt_at IS NULL OR next_attempt_at <= CURRENT_TIMESTAMP)`
      ).bind(slug).run();

      if (!claim.meta?.changes) continue;

      try {
        const detailResponse = await handleWorkerFetch(
          new Request(
            `https://internal.kingshot.local/extract-event-details?slug=${encodeURIComponent(slug)}&refresh=true`,
            { headers: authHeaders }
          ),
          env
        );
        const detailResult = await detailResponse.json();
        if (!detailResponse.ok || !detailResult?.success || !detailResult?.databaseSave?.saved) {
          const failure = String(
            detailResult?.analysisError ||
            detailResult?.databaseSaveError ||
            detailResult?.error ||
            `HTTP ${detailResponse.status}`
          ).slice(0, 1000);
          await env.KSHOT_DB.prepare(
            `UPDATE event_sync_queue
             SET status = CASE WHEN attempts >= 3 THEN 'needs_review' ELSE 'retry' END,
                 last_error = ?,
                 next_attempt_at = CASE WHEN attempts >= 3 THEN NULL ELSE datetime('now', '+1 day') END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE event_slug = ?`
          ).bind(failure, slug).run();
        } else if (
          detailResult?.databaseSave?.validationComplete === true &&
          detailResult?.databaseSave?.preservedPreviousAnalysis !== true
        ) {
          await env.KSHOT_DB.prepare(
            `UPDATE event_sync_queue
             SET status = CASE WHEN status = 'processing' THEN 'completed' ELSE status END,
                 last_error = NULL,
                 next_attempt_at = NULL,
                 updated_at = CURRENT_TIMESTAMP
             WHERE event_slug = ?`
          ).bind(slug).run();
        } else if (detailResult?.success && detailResult?.databaseSave?.saved) {
          await env.KSHOT_DB.prepare(
            `UPDATE event_sync_queue
             SET status = 'needs_review',
                 last_error = 'Saved partial AI analysis; manual review required.',
                 next_attempt_at = NULL,
                 updated_at = CURRENT_TIMESTAMP
             WHERE event_slug = ?`
          ).bind(slug).run();
        }
      } catch (error) {
        await env.KSHOT_DB.prepare(
          `UPDATE event_sync_queue
           SET status = CASE WHEN attempts >= 3 THEN 'needs_review' ELSE 'retry' END,
               last_error = ?,
               next_attempt_at = CASE WHEN attempts >= 3 THEN NULL ELSE datetime('now', '+1 day') END,
               updated_at = CURRENT_TIMESTAMP
           WHERE event_slug = ?`
        ).bind(String(error).slice(0, 1000), slug).run();
      }
      processed++;
    }

    console.log("Daily Kingshot sync finished:", {
      catalogStatus: catalogResponse.status,
      sourceChecks,
      analysesAttempted: processed,
    });
  },

  async fetch(request, env) {
    return handleWorkerFetch(request, env);
  },
};
