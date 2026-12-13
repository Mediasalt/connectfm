// RSS-flöde för Dagens bibelord: /andakt/rss
// Visar bara andakter med datum till och med dagens datum (svensk tid).

const SITE = "https://connectfm.se";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SV_MONTHS = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function todayStockholm(now) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

// Andakten publiceras kl. 05:00 UTC (06:00 vintertid, 07:00 sommartid i Sverige)
function pubDate(date) {
  const d = new Date(date + "T05:00:00Z");
  return `${DAYS[d.getUTCDay()]}, ${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} 05:00:00 GMT`;
}

function svDate(date) {
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${SV_MONTHS[m - 1]}`;
}

function item(e) {
  const url = `${SITE}/andakt/${e.date}`;
  const img = `${SITE}/img/andakt/${e.date}.jpg`;
  const paras = String(e.text || "").split(/\n\n+/).map(p => `<p>${esc(p)}</p>`).join("");
  const html =
    `<p><img src="${img}" alt="${esc(e.verse)}" width="1200" height="630"></p>` +
    `<blockquote><p><strong>${esc(e.verse)}</strong></p><p>${esc(e.ref)}</p></blockquote>` +
    paras +
    (e.prayer ? `<p><em>Bön: ${esc(e.prayer)}</em></p>` : "") +
    `<p><small>Bibeltexten är hämtad från Svenska Folkbibeln 2015 (SFB).</small></p>`;
  return `<item>
<title>${esc(svDate(e.date) + ": " + e.title)}</title>
<link>${url}</link>
<guid isPermaLink="true">${url}</guid>
<pubDate>${pubDate(e.date)}</pubDate>
<description>${esc(e.verse + " (" + e.ref + ")")}</description>
<content:encoded><![CDATA[${html.replace(/\]\]>/g, "]]&gt;")}]]></content:encoded>
<enclosure url="${img}" type="image/jpeg" length="0"/>
<media:content url="${img}" medium="image" type="image/jpeg" width="1200" height="630"/>
</item>`;
}

export function buildFeed(all, now) {
  const today = todayStockholm(now);
  const items = all.filter(e => e && e.date && e.date <= today).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 31);
  const last = items.length ? pubDate(items[0].date) : pubDate(today);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
<title>Dagens bibelord – Connect:FM</title>
<link>${SITE}/andakt/</link>
<atom:link href="${SITE}/andakt/rss" rel="self" type="application/rss+xml"/>
<description>Ett bibelord med en kort andakt och bön, varje dag. Från Connect:FM.</description>
<language>sv</language>
<lastBuildDate>${last}</lastBuildDate>
<ttl>60</ttl>
<image><url>${SITE}/img/icon-512.png</url><title>Dagens bibelord – Connect:FM</title><link>${SITE}/andakt/</link></image>
${items.map(item).join("\n")}
</channel>
</rss>
`;
}

export async function onRequest(context) {
  const res = await context.env.ASSETS.fetch(new URL("/andakt.json", context.request.url));
  const all = await res.json();
  return new Response(buildFeed(all, new Date()), {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=900",
      "access-control-allow-origin": "*"
    }
  });
}
