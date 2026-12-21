// Node 20+. No npm packages or third-party card services required.
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const handle = "mak-raiaan";
const dateKey = date => date.toISOString().slice(0, 10);
const monthName = date => date.toLocaleString("en-US", {month:"short", timeZone:"UTC"});
const fmt = n => n.toLocaleString("en-US");
const xml = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const nfmt = n => n < 10000 ? fmt(n) : new Intl.NumberFormat("en", {notation:"compact",maximumFractionDigits:1}).format(n);
const label = (n, singular, plural = singular + "s") => `${fmt(n)} ${n === 1 ? singular : plural}`;
const palettes = ["#c8abff", "#ff81bc", "#ffedb9", "#a1ded9", "#d3cfda"];
const [lilac, pink, butter] = palettes;
const paper = "#fff9f0", quiet = "#d4c9df", ink = "#1c1624";
const assertCount = n => {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("Missing or invalid count");
  return n;
};

function monthStarts(now) {
  return Array.from({length:12}, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()-11+i, 1)));
}

// The date window covers 11 complete calendar months plus the current month to date.
export function summarise(now, repos, days, followers, commits, prs) {
  const months = monthStarts(now);
  const start = dateKey(months[0]), end = dateKey(now);
  const daily = new Map(days.filter(d => d.date >= start && d.date <= end)
    .map(d => [d.date, assertCount(d.contributionCount)]));
  const points = months.map(m => ({name: monthName(m), count: 0}));
  let active = 0, streak = 0, best = 0, sum = 0;
  for (const d = new Date(months[0]); d <= now; d.setUTCDate(d.getUTCDate()+1)) {
    const key = dateKey(d);
    if (!daily.has(key)) throw new Error("Incomplete contribution calendar for " + key);
    const count = daily.get(key);
    points[(12 + d.getUTCMonth() - months[0].getUTCMonth()) % 12].count += count;
    sum += count;
    if (count > 0) active++;
    streak = count > 0 ? streak+1 : 0;
    best = Math.max(best, streak);
  }
  let stars = 0, forks = 0;
  const languages = new Map();
  for (const r of repos) {
    if (r.isFork) continue;
    stars += assertCount(r.stargazerCount);
    forks += assertCount(r.forkCount);
    const lang = r.primaryLanguage?.name;
    if (lang) languages.set(lang, (languages.get(lang) ?? 0)+1);
  }
  let breakdown = [...languages].sort(([a,n],[b,m]) => m-n || a.localeCompare(b,"en"));
  if (breakdown.length > 5) breakdown = [...breakdown.slice(0,4), ["Other", breakdown.slice(4).reduce((s,p) => s+p[1],0)]];
  const range = monthName(months[0]) + (months[0].getUTCFullYear() !== now.getUTCFullYear() ? " "+months[0].getUTCFullYear() : "") +
    " – " + monthName(now) + " " + now.getUTCFullYear();
  return {asOf: end, range, stars, repos: repos.length, forks,
    followers:assertCount(followers), commits:assertCount(commits), prs:assertCount(prs),
    points, active, best, sum, breakdown};
}

const profileQuery = `query ($login: String!, $from: DateTime!, $to: DateTime!, $after: String) {
  user(login: $login) {
    followers { totalCount }
    pullRequests { totalCount }
    repositories(first:100, after:$after, privacy:PUBLIC, ownerAffiliations:[OWNER]) {
      nodes { isFork stargazerCount forkCount primaryLanguage { name } }
      pageInfo { hasNextPage endCursor }
    }
    contributionsCollection(from:$from, to:$to) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`;

async function api(path, body) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is required for the GitHub GraphQL API");
  for (let attempt=1; attempt <= 3; attempt++) {
    try {
      const response = await fetch("https://api.github.com/"+path, {
        method: body ? "POST" : "GET",
        headers: {authorization: "Bearer " + token, accept:"application/vnd.github+json",
          "content-type":"application/json", "user-agent":"mak-raiaan-profile"},
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) throw new Error("GitHub API returned "+response.status);
      const result = await response.json();
      if (result.errors?.length) throw new Error(result.errors.map(err => err.message).join(", "));
      if (result.incomplete_results) throw new Error("GitHub search returned incomplete results");
      return result;
    } catch (err) {
      if (attempt === 3) throw err;
      await new Promise(resolve => setTimeout(resolve, attempt * 2500));
    }
  }
}

export async function collect(now = new Date()) {
  let user, after = null;
  const repos = [];
  const from = monthStarts(now)[0].toISOString(), to = now.toISOString();
  do {
    const result = await api("graphql", {
      query:profileQuery, variables:{login:handle, from, to, after}
    });
    user = result.data.user;
    repos.push(...user.repositories.nodes);
    const page = user.repositories.pageInfo;
    after = page.hasNextPage ? page.endCursor : null;
  } while (after);
  const days = user.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays);
  const query = new URLSearchParams({q:"author:"+handle, per_page:1});
  const commits = await api("search/commits?"+query);
  return summarise(now, repos, days, user.followers.totalCount, commits.total_count, user.pullRequests.totalCount);
}

// The same data drives the compact and wide layouts.
function text(x,y,value,size,fill=paper,cls="sans",anchor="start",extra="") {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}" font-size="${size}" fill="${fill}" ${extra}>${xml(value)}</text>`;
}
const rule = (x1,y1,x2,y2,dash="4 5") =>
  `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#665672" stroke-dasharray="${dash}" fill="none"/>`;
const sparkle = (x,y,k,color) =>
  `<path fill="${color}" transform="translate(${x} ${y}) scale(${k})" d="M0-19C1-5 4-2 15 0 4 2 1 5 0 19-1 5-4 2-15 0-4-2-1-5 0-19Z"/>`;

function bars(d,x,y,w) {
  const baseline = y+159;
  const highest = Math.max(1, ...d.points.map(p=>p.count));
  const step = w/12;
  const svg = [text(x,y+1,nfmt(d.sum)+(d.sum===1?" contribution":" contributions"),26,paper,"title"),
    text(x+w,y,d.range,14,quiet,"mono","end")];
  for (const pct of [0,.5,1]) svg.push(rule(x,baseline-pct*104,x+w,baseline-pct*104,pct===0?"none":"2 5"));
  d.points.forEach(({count,name},i) => {
    const center = +(x+(i+.5)*step).toFixed(2);
    const h = +(104*count/highest).toFixed(2);
    const color = count === highest ? pink : lilac;
    svg.push(`<g><title>${xml(name)} · ${label(count,"contribution")}</title>`);
    if (h > 0) svg.push(`<rect x="${center-9}" y="${baseline-h}" width="18" height="${h}" rx="2" fill="${color}"/>`);
    svg.push(text(center,baseline-h-8,nfmt(count),count<1000?14:11,count===highest?pink:paper,"mono","middle"),
      text(center,baseline+20,name,13,quiet,"mono","middle"),"</g>");
  });
  svg.push(text(x,y+216,label(d.active,"active day"),16,paper,"bold"),
    text(x+w,y+216,d.best ? "Best streak · "+label(d.best,"day") : "No streak yet",16,paper,"bold","end"));
  return svg.join("\n");
}

function record(d,x,y,w) {
  const total = d.breakdown.reduce((sum,item)=>sum+item[1],0);
  const cx=x+75, cy=y+117, r=65;
  const svg = [text(x,y+1,"Top languages",27,paper,"title")];
  if (!total) return svg[0] + text(x,y+100,"No languages detected yet",17,quiet);
  svg.push(`<g transform="translate(${cx} ${cy})"><circle r="74" fill="#100d15" stroke="#52425b"/>`);
  for (let i=29;i<=56;i+=4) svg.push(`<circle r="${i}" fill="none" stroke="#392f42"/>`);
  let angle=0;
  const delta = d.breakdown.length === 5 ? 33 : 37;
  d.breakdown.forEach(([name,n],i)=>{
    const share = n/total;
    const length = Math.PI*2*r;
    const gap = share===1 ? 0 : Math.min(3, share*length*.1);
    const dash = +(share*length-gap).toFixed(4);
    svg.push(`<circle r="${r}" fill="none" stroke="${palettes[i]}" stroke-width="13" stroke-dasharray="${dash} ${length-dash}" transform="rotate(${(angle*360-90).toFixed(4)})"><title>${xml(name)} · ${label(n,"repository","repositories")}</title></circle>`);
    angle += share;
  });
  svg.push(`<g class="turn"><path d="M-53 -4A53 53 0 0 1-27 -46L-10 -16A19 19 0 0 0-19 -1ZM53 4A53 53 0 0 1 27 46L10 16A19 19 0 0 0 19 1Z" fill="#ffffff" opacity=".055"/><circle r="23" fill="${butter}"/><circle r="19" fill="none" stroke="#382840" stroke-width=".9"/><circle r="4" fill="${ink}"/><circle cx="0" cy="-14" r="2.2" fill="${ink}"/></g></g>`);
  d.breakdown.forEach(([name,n],i)=>{
    const mid = cy + (i-(d.breakdown.length-1)/2)*delta;
    const length = w-213;
    const fit = name.length*8.75 > length ? `textLength="${length}" lengthAdjust="spacingAndGlyphs"` : "";
    svg.push(`<circle cx="${x+175}" cy="${mid}" r="5" fill="${palettes[i]}"/>`,
      text(x+190,mid+5,name,16,paper,"sans","start",fit),
      text(x+w,mid+5,nfmt(n),16,palettes[i],"fixed","end"));
  });
  svg.push(text(x,y+216,"Primary language in "+label(total,"repo"),16,quiet,"sans"));
  return svg.join("\n");
}

export function render(d, small=false) {
  const width = small ? 428 : 900, height = small ? 836 : 464;
  const stamp = new Date(d.asOf+"T00:00:00Z").toLocaleDateString("en-GB",{day:"2-digit", month:"short",year:"numeric",timeZone:"UTC"}).toUpperCase();
  const totals = [[d.stars,"Stars earned"],[d.repos,"Public repos"],[d.forks,"Forks"],[d.followers,"Followers"],[d.commits,"Commits"],[d.prs,"Pull requests"]];
  const desc = totals.map(([v,k])=>k+" "+fmt(v)).join(", ") + ". " + d.range + " · " +
      label(d.sum,"contribution") + ", " + label(d.active,"active day") + ", best streak " + label(d.best,"day") +
      ". Primary languages by repository · "+d.breakdown.map(pair=>pair.join(" ")).join(", ")+".";
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
<title id="title">GitHub stats · ${xml(stamp)}</title><desc id="desc">${xml(desc)}</desc>
<defs>
  <style>
    .sans,.bold{font-family:Arial,Helvetica,sans-serif}
    .mono,.fixed{font-family:"Courier New",monospace}
    .title{font-family:"Times New Roman","Liberation Serif",Times,serif;font-style:italic;font-weight:700}
    .num{font-family:"Times New Roman","Liberation Serif",Times,serif;font-weight:700}
    .bold,.fixed{font-weight:bold}
    @media (prefers-reduced-motion: no-preference){.turn{animation:spin 15s linear infinite}}
    @keyframes spin{to{transform:rotate(360deg)}}
  </style>
  <pattern id="dots" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(20)"><circle cx="2.5" cy="2.5" r="1.4" fill="#a783cc" opacity=".36"/></pattern>
</defs>
<rect width="100%" height="100%" rx="15" fill="${ink}"/>
<path d="M${width-145} 0H${width-17}Q${width} 0 ${width} 17V90Z" fill="url(#dots)"/>
<g transform="translate(42 40) rotate(-11)">
<path d="M-1-22L5-8 22-8 10 3 14 21 0 12-15 20-10 3-22-9-6-8Z" fill="${lilac}" stroke="${paper}" stroke-width="2.8" stroke-linejoin="round"/>
<path d="M-2-17L1-4 15-5 5 3 10 16-1 8-11 14-6 1-15-5-3-4Z" stroke="${ink}" stroke-width="1.7" fill="none"/></g>
<path d="M78 59Q162 51 230 57Q161 54 101 64" stroke="${pink}" stroke-width="2.5" stroke-linejoin="round" fill="none"/>`,
    text(76,51,"GitHub stats",34,paper,"title","start",'textLength="175" lengthAdjust="spacingAndGlyphs"'),
    text(width-32,45,stamp,15,paper,"fixed","end",'letter-spacing="1.4"'),
    sparkle(width-(small?161:177),39,.56,pink)];
  const n = small ? 3 : 6;
  const col = (width-24)/n;
  totals.forEach(([value,name],i)=>{
    const x = 12+col*(i%n+.5), top = 85+Math.floor(i/n)*88;
    if (i%n) parts.push(rule(x-col/2,top+4,x-col/2,top+58,"2 4"));
    parts.push(text(x,top+33,nfmt(value),value>999?34:41,i===0?pink:lilac,"num","middle"),
      text(x,top+59,name,16,paper,"sans","middle"));
  });
  if (small) {
    parts.push(rule(26,260,402,260),bars(d,26,302,376),rule(26,548,402,548),record(d,26,590,376));
  } else {
    parts.push(rule(32,175,868,175),bars(d,32,219,410),rule(466,201,466,430),record(d,489,219,379));
  }
  parts.push("</svg>\n");
  return parts.join("\n");
}

export async function saveCards(stats) {
  const cards = [
    [new URL("../../assets/github.svg", import.meta.url), render(stats)],
    [new URL("../../assets/github-small.svg", import.meta.url), render(stats,true)]
  ];
  // Do not create a new bot commit solely because the date advanced.
  const comparable = svg => svg.replace(/\b\d{2} [A-Z]{3} \d{4}\b/g,"");
  const previous = await Promise.all(cards.map(([path]) =>
    readFile(path,"utf8").catch(err => {
      if (err.code === "ENOENT") return "";
      throw err;
    })));
  if (cards.every(([,svg],i) => comparable(svg) === comparable(previous[i]))) return;
  await Promise.all(cards.map(([path,svg]) => writeFile(path,svg)));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await saveCards(await collect());
}
