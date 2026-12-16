import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const creators = [
  'aiwithremy', 'contentbyaiden', 'handlytech', 'mavgpt', 'nateherkai',
  'nick_saraev', 'rizdev.in', 'thevarunmayya', 'atlasaibuilder', 'vaibhavv.ai',
  'soravjain', 'rowancheung', 'matthew_berman', 'alliekmiller', 'theaigrid',
];
// Matthew links @matthewberman_ai as his Instagram account in his media kit.
const instagramHandles = {
  matthew_berman: { handle: 'matthewberman_ai', source: 'https://forwardfuture.com/media-kit' },
};
const pilotCreator = creators[0];
const reelLimit = 30;
const rankingLimit = 30;
const minimumProvisionalSample = 5;
const threshold = 3;
const maxPages = 8;
const reportDirectory = () => process.env.REELS_REPORT_DIR ||
  fileURLToPath(new URL('./.local/reels-research/', import.meta.url));
const viewDefinition = 'Meta view_count includes paid and organic views and can include Facebook views on crossposts.';

const toolRules = [
  ['Claude Code', /\bclaude[\s_-]*code\b/i],
  ['Claude', /\bclaude(?:\b|[_-])|#claude/iu],
  ['ChatGPT', /\bchat[\s_-]*gpt/i],
  ['GPT models', /\bgpt[\s-]?[456]\b/i],
  ['Codex', /\bcodex\b/i],
  ['Gemini', /\bgemini(?:\b|[_-])/i],
  ['Nano Banana', /\bnano[\s_-]*banana/i],
  ['NotebookLM', /\bnotebook[\s_-]*lm\b/i],
  ['Qwen', /\bqwen(?:[\d.]|\b)/i],
  ['Grok', /\bgrok\b/i],
  ['DeepSeek', /\bdeep[\s_-]*seek\b/i],
  ['Ollama', /\bollama\b/i],
  ['OpenClaw', /\bopen[\s_-]*claw\b/i],
  ['n8n', /\bn8n\b/i],
  ['Lovable', /\blovable(?:\.dev|\s+(?:ai|app|website))|#lovable/iu],
  ['Cursor', /\b(?:Cursor (?:AI|IDE|agent|editor)|(?:build|code|using|use|switch|in|with) Cursor)\b|#cursor(?:ai|ide)?\b/i],
  ['Replit', /\breplit\b/i],
  ['Canva', /\bcanva\b/i],
  ['Perplexity', /\bperplexity\b/i],
  ['Higgsfield', /\bhiggsfield/i],
  ['Seedance', /\bseedance/i],
  ['Kling', /\bkling(?:[\s_-]*\d|\b)/i],
  ['Veo', /\bveo(?:[\s_-]*\d|\b)/i],
  ['Sora', /\bsora(?:[\s_-]*\d|\b)/i],
  ['Midjourney', /\bmidjourney\b/i],
  ['ElevenLabs', /\beleven[\s_-]*labs\b/i],
  ['HeyGen', /\bhey[\s_-]*gen\b/i],
  ['Runway', /\brunway(?:ml|\s+(?:ai|gen[\s-]?\d))\b|#runway\b/i],
  ['Zapier', /\bzapier\b/i],
  ['Make', /\bmake\.com\b/i],
];

const topicRules = [
  ['Agents and automation', /\b(?:agents?|agentic|automat(?:e|ion)|n8n|zapier|make\.com)\b/i],
  ['AI coding and app building', /\b(?:vibe coding|cursor|replit|lovable|bolt\.new|codex|claude code|build (?:an? )?(?:app|website)|coding)\b/i],
  ['AI video, image and voice', /\b(?:veo|kling|sora|seedance|higgsfield|nano banana|midjourney|runway|heygen|elevenlabs|image generation|video generation|text.to.video|voice clone)\b/i],
  ['Prompts and assistants', /\b(?:prompt(?:ing|s)?|chatgpt|gemini|copilot|claude|custom gpts?)\b/i],
  ['Research and productivity', /\b(?:notebooklm|deep research|perplexity|study|spreadsheet|productivity|meeting notes|workflows?)\b/i],
  ['Marketing and content creation', /\b(?:ugc|marketing|content creation|faceless|thumbnails?|lead generation|social media)\b/i],
  ['Business and freelancing', /\b(?:freelanc\w*|clients?|business|agency|revenue|profit|side hustle)\b/i],
];
const hookRules = [
  ['Comment keyword or DM offer', /\bcomment\s+.{1,55}?(?:i(?:’|')?ll|we(?:’|')?ll|to get|and get|for)\b/i],
  ['Question', /\?/],
  ['Curiosity or contrarian claim', /\b(?:nobody (?:tells|talks)|stop using|most people|secret|you won.t believe|instead of|you.re doing .* wrong)\b/i],
  ['Specific promise or stakes', /\b(?:in \d+ (?:seconds?|minutes?|hours?)|save \d+|\d+ ways|free tool|without (?:coding|paying)|zero (?:code|cost))\b/i],
  ['Proof or challenge', /\b(?:i (?:built|tested|tried|asked|made|gave|let)|watch (?:me|what happens)|can (?:ai|chatgpt|gemini|claude))\b/i],
  ['Direct instruction', /\b(?:here.s how|how to|try this|do this|use this|copy this)\b/i],
];
const formatRules = [
  ['Tutorial or walkthrough', /\b(?:step.by.step|tutorial|walkthrough|here.s how|how to|follow these steps)\b/i],
  ['Demo or experiment', /\b(?:i (?:built|tested|tried|asked|made|gave|let)|demo|watch (?:me|what happens)|test(?:ed|ing))\b/i],
  ['List or roundup', /\b(?:top \d+|\d+ (?:\w+ )?(?:ways|ai tools|tools|tips|codes|plugins|prompts)|roundup)\b/i],
  ['Comparison or before/after', /\b(?:vs\.?|versus|compared|head.to.head|before and after|before\/after)\b/i],
  ['Creator story or case study', /\b(?:case study|how i (?:built|grew|started|made)|my journey|behind the scenes)\b/i],
  ['Launch or news update', /\b(?:just (?:launched|released|announced|dropped)|breaking|new update|release notes)\b/i],
];
const matches = (rules, value) => rules.filter(([, pattern]) => pattern.test(value)).map(([label]) => label);
const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;

function reelCode(value) {
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || !['instagram.com', 'www.instagram.com'].includes(url.hostname)) return null;
  return /^\/(?:[\w.]+\/)?(?:reels?|p)\/([\w-]{3,30})\/?$/.exec(url.pathname)?.[1] ?? null;
}

function fromMeta(row) {
  const code = reelCode(row.permalink);
  const published = Date.parse(row.timestamp);
  if (!code || !Number.isFinite(published)) throw new Error('Meta returned a Reel without a valid link or timestamp.');
  const caption = typeof row.caption === 'string' ? row.caption : null;
  const captionHook = caption?.split(/\r?\n/).map((line) => line.trim())
    .find((line) => /\p{L}|\p{N}/u.test(line) && !/^(?:[#@]\S+\s*)+$/.test(line)) ?? null;
  const topics = matches(topicRules, caption ?? '');
  const formats = matches(formatRules, caption ?? '');
  const hooks = matches(hookRules, captionHook ?? '');
  const hashtags = [...new Set((caption ?? '').match(/#[\p{L}\p{N}_]+/gu)?.map((tag) => tag.toLowerCase()) ?? [])];
  const views = count(row.view_count);
  const likes = count(row.like_count);
  const comments = count(row.comments_count);
  const engagementPerView = views > 0 && likes !== null && comments !== null ? (likes + comments) / views : null;
  return {
    permalink: `https://www.instagram.com/reel/${code}/`,
    videoUrl: typeof row.media_url === 'string' && row.media_url.startsWith('https://') ? row.media_url : null,
    publishedAt: new Date(published).toISOString(),
    views, likes, comments, engagementPerView, caption, captionHook, hashtags, topics, formats, hooks,
    tools: matches(toolRules, caption ?? ''),
  };
}

const reelFields = [
  'timestamp', 'media_product_type', 'permalink', 'media_url',
  'caption', 'view_count', 'like_count', 'comments_count',
].join(',');

function metaConfig() {
  const accountId = process.env.REELS_META_ACCOUNT_ID?.trim();
  const token = process.env.REELS_META_ACCESS_TOKEN?.trim();
  if (!/^\d+$/.test(accountId ?? '') || !token) {
    throw new Error('Set REELS_META_ACCOUNT_ID and REELS_META_ACCESS_TOKEN in the private .env file.');
  }
  return { accountId, token };
}

async function mediaPage(creator, { accountId, token, profile }, cursor, fetchPage) {
  // Meta returns nested edge cursors; request the next page from the same account node.
  if (cursor && !/^[a-zA-Z0-9_+=\/-]+$/.test(cursor)) throw new Error('Meta returned an unsupported pagination cursor.');
  const edge = `media.limit(50)${cursor ? `.after(${cursor})` : ''}{${reelFields}}`;
  const query = new URLSearchParams({ fields: `business_discovery.username(${creator}){${profile ? 'followers_count,' : ''}${edge}}` });
  const url = `https://graph.facebook.com/v27.0/${accountId}?${query}`;
  let response;
  try {
    response = await fetchPage(url, { headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(12000), redirect: 'error' });
  } catch {
    throw new Error('Meta Graph API was unreachable or timed out.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.error) {
    const { code, error_subcode: subcode } = body?.error ?? {};
    // API error bodies can contain URLs or confidential request data.
    const reason = ({
      110: 'user not found by Business Discovery',
      4: 'API rate limit', 10: 'missing app permission', 17: 'API rate limit',
      32: 'API rate limit', 100: 'account unavailable or unsupported request',
      190: 'invalid or expired access token', 200: 'missing permission or inaccessible account',
      613: 'API rate limit', 80002: 'API rate limit',
    })[code];
    const error = new Error(`Meta returned HTTP ${response.status}${Number.isInteger(code) ? ` / code ${code}` : ''}${Number.isInteger(subcode) ? ` / subcode ${subcode}` : ''}${reason ? ` (${reason})` : ''}.`);
    error.stopRun = [4, 17, 32, 190, 613, 80002].includes(code) || response.status === 429;
    throw error;
  }
  const media = body?.business_discovery?.media;
  if (!Array.isArray(media?.data)) throw new Error('Meta did not return a Business Discovery media edge for this creator.');
  if (profile) profile.followers = count(body.business_discovery.followers_count);
  return media;
}

export async function collectMarketAccount(creator, previous = [], fetchPage = fetch, token) {
  if (!/^[a-z0-9_.]{1,30}$/i.test(creator)) throw Error('Invalid handle');
  const profile = {};
  const result = await collectCreator(creator, { ...metaConfig(), ...(token ? {token} : {}), profile }, fetchPage, previous);
  return { ...result, ...profile };
}

async function collectCreator(creator, config, fetchPage, previous = []) {
  const collected = new Map();
  const seenCursors = new Set();
  let cursor;
  let exhausted = false;
  let issue = null;
  let stopRun = false;
  try {
    for (let page = 0; page < maxPages; page++) {
      const media = await mediaPage(creator, config, cursor, fetchPage);
      for (const row of media.data) {
        if (row.media_product_type !== 'REELS' && !/^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?reels?\//.test(row.permalink ?? '')) continue;
        const reel = fromMeta(row);
        if (!collected.has(reel.permalink)) collected.set(reel.permalink, reel);
      }
      // A complete saved window and an overlapping page retain the older baseline.
      if (previous.length === reelLimit && previous.some(r => collected.has(r.permalink))) {
        for (const row of previous) if (!collected.has(row.permalink)) collected.set(row.permalink, row);
        break;
      }
      const nextCursor = media.paging?.cursors?.after;
      if (!nextCursor || !media.data.length) {
        exhausted = true;
        break;
      }
      if (collected.size >= reelLimit) break;
      if (seenCursors.has(nextCursor)) throw new Error('Meta repeated a pagination cursor.');
      seenCursors.add(nextCursor);
      cursor = nextCursor;
    }
    if (!exhausted && collected.size < reelLimit) issue = `Reached the fetch limit of ${maxPages} media pages.`;
  } catch (error) {
    issue = error.message;
    stopRun = Boolean(error.stopRun);
  }
  return {
    ...scoreCreator(creator, [...collected.values()], { exhausted, issue }),
    fetchedAt: new Date().toISOString(),
    stopRun,
  };
}

export function scoreCreator(creator, rows, { exhausted, issue = null }) {
  const reels = [...rows].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, reelLimit);
  const known = reels.map((reel) => reel.views).filter((views) => views !== null).sort((a, b) => a - b);
  const center = Math.floor(known.length / 2);
  const completeWindow = !issue && (reels.length === reelLimit || exhausted);
  const fullViewCoverage = completeWindow && known.length === reels.length;
  const enoughViews = known.length >= minimumProvisionalSample || (fullViewCoverage && known.length > 0);
  const medianViews = enoughViews ?
    (known.length % 2 ? known[center] : (known[center - 1] + known[center]) / 2) : null;
  const confirmedBaseline = fullViewCoverage && medianViews > 0;
  return {
    creator, status: issue ? (reels.length ? 'partial' : 'failed') : (completeWindow ? 'complete' : 'partial'),
    issue, completeWindow, viewsSampleSize: known.length, medianViews, confirmedBaseline,
    reels: reels.map((reel) => {
      const outlierRatio = medianViews > 0 && reel.views !== null ? reel.views / medianViews : null;
      return {
        ...reel, outlierRatio,
        outlier: confirmedBaseline && outlierRatio > threshold,
        provisionalOutlier: !confirmedBaseline && outlierRatio > threshold,
      };
    }),
  };
}

const opportunityRules = [
  {
    title: 'ChatGPT’de “gizli kod” iddiasını test et',
    hook: 'Bu gerçekten bir ChatGPT komutu mu, yoksa sadece yazdığımız kelime mi?',
    demo: 'Tamamen uydurma bir örnek üzerinden popüler bir komut iddiasını normal Türkçe bir istemle karşılaştır. Modelin neyi doğrulayabildiğini ve nerede varsayım yaptığını göster.',
    match: /\b(?:chatgpt|gpt)\b[\s\S]*\b(?:secret\s+(?:chatgpt\s+)?codes?|protect your privacy|slash commands?)\b|\bsecret\s+chatgpt\s+codes?\b/i,
  },
  {
    title: 'Claude ile Türkçe CV’den LinkedIn özeti çıkar',
    hook: 'Aynı CV’yi iki farklı iş ilanına göre nasıl yazarsın?',
    demo: 'Uydurma bir CV ve Türkiye’deki iki örnek iş ilanıyla iki özet hazırla. Deneyim uydurup uydurmadığını satır satır kontrol et. Paylaşım ve başvuru kararını kullanıcıya bırak.',
    match: /(?:\bclaude\b[\s\S]*\blinkedin\b|\blinkedin\b[\s\S]*\bclaude\b)/i,
  },
  {
    title: 'Bir esnafın ürün sayfasını yapay zekâyla yenile',
    hook: 'Aynı ürün, iki mağaza sayfası. Hangisinde teslimat ve iade daha anlaşılır?',
    demo: 'Kurgusal bir Türk kahvesi markası için TL fiyatlı örnek sayfa oluştur. Eski ve yeni sayfayı ürün bilgisi, teslimat ve iade metninin anlaşılırlığı üzerinden karşılaştır.',
    match: /\b(?:dropshipping|e.?commerce|online store|store template|AI built the whole store)\b/i,
  },
  {
    title: 'İnterneti kapatıp bilgisayarda Türkçe AI dene',
    hook: 'Wi-Fi kapalıyken yapay zekâ bu Türkçe notu özetleyebilir mi?',
    demo: 'Önceden indirilmiş yerel bir modelle kendi Türkçe notunu özetle. Bilgisayar özellikleriyle birlikte gerçek süreyi ve çıktının bir hatasını göster.',
    match: /\b(?:local model|local llm|run (?:big )?(?:ai|llm|qwen)|normal (?:pc|laptop)|ollama|offline model)\b/i,
  },
  {
    title: 'Aynı ürün fotoğrafından iki reklam açılışı üret',
    hook: 'Tek ürün fotoğrafından iki farklı açılış. Hangisi ürünü daha iyi gösterir?',
    demo: 'Kendi çektiğin bir ürün fotoğrafıyla iki kısa reklam açılışı oluştur. Güzel görünen kareyle ürünü doğru gösteren kareyi ayır ve kusurları ekranda işaretle.',
    match: /(?:\b(?:seedance|kling|higgsfield|veo|nano banana)\b[\s\S]*\b(?:image.to.video|product (?:image|video|shot|photo)|i (?:used|made|generated|built|created)|generated clip)\b|\b(?:image.to.video|product (?:image|video|shot|photo))\b[\s\S]*\b(?:seedance|kling|higgsfield|veo|nano banana)\b)/i,
  },
  {
    title: 'Claude Code’a aynı görevi iki ayarla ver',
    hook: 'Aynı kod görevinde daha uzun talimat daha iyi sonuç veriyor mu?',
    demo: 'Küçük bir Türkçe arayüz düzeltmesini iki ayrı oturumda çalıştır. Test sonucunu, süreyi ve görülebiliyorsa token kullanımını karşılaştır.',
    match: /(?:\bclaude(?:\s+code)?\b[\s\S]*\b(?:token usage|coding usage|cost more|cut.{0,40}(?:cost|tokens)|tokens? (?:usage|cost))\b|\b(?:tokens?|coding usage)\b[\s\S]*\bclaude code\b)/i,
  },
];

const rankEntry = ({ permalink, creator, views, outlierRatio, outlier, medianViews, likes, comments, publishedAt }) =>
  ({ permalink, creator, views, outlierRatio, outlier, medianViews, likes, comments, publishedAt });

function rankReport(accounts) {
  const rows = accounts.flatMap(({ creator, medianViews, confirmedBaseline, reels }) =>
    reels.map((reel) => ({ ...reel, creator, medianViews, confirmedBaseline })));
  const byViews = rows.filter(({ views }) => views !== null)
    .sort((a, b) => b.views - a.views || (b.outlierRatio ?? 0) - (a.outlierRatio ?? 0) ||
      b.publishedAt.localeCompare(a.publishedAt) || a.permalink.localeCompare(b.permalink));
  const candidates = byViews.filter(({ outlier }) => outlier);
  const byOutlierScore = rows.filter(({ confirmedBaseline, outlierRatio }) => confirmedBaseline && outlierRatio !== null)
    .sort((a, b) => b.outlierRatio - a.outlierRatio || b.views - a.views ||
      b.publishedAt.localeCompare(a.publishedAt) || a.permalink.localeCompare(b.permalink));

  const recurring = {};
  for (const category of ['tools', 'topics', 'formats', 'hooks', 'hashtags']) {
    const occurrences = new Map();
    for (const reel of candidates) {
      for (const label of reel[category] ?? []) {
        if (!occurrences.has(label)) occurrences.set(label, []);
        occurrences.get(label).push(reel);
      }
    }
    recurring[category] = [...occurrences]
      .filter(([, examples]) => examples.length >= 2)
      .map(([label, examples]) => ({
        label, reelCount: examples.length,
        creatorCount: new Set(examples.map((example) => example.creator)).size,
        sources: examples.map((example) => example.permalink),
      }))
      .sort((a, b) => b.creatorCount - a.creatorCount || b.reelCount - a.reelCount || a.label.localeCompare(b.label));
  }

  const opportunities = opportunityRules.map(({ match, ...idea }) => ({
    ...idea,
    sources: candidates.filter(({ caption }) => caption && match.test(caption)).slice(0, 4).map(rankEntry),
  })).filter(({ sources }) => sources.length)
    .sort((a, b) => b.sources[0].views - a.sources[0].views || b.sources[0].outlierRatio - a.sources[0].outlierRatio);

  return {
    coverage: {
      accountsRequested: accounts.length,
      accountsWithReels: accounts.filter(({ reels }) => reels.length > 0).length,
      reelsRequested: accounts.length * reelLimit,
      reelsRetrieved: rows.length,
      missingMetrics: Object.fromEntries(['views', 'caption', 'likes', 'comments', 'permalink', 'videoUrl', 'engagementPerView']
        .map((key) => [key, rows.filter((row) => row[key] === null || row[key] === '').length])),
    },
    topByViews: byViews.slice(0, rankingLimit).map(rankEntry),
    topByOutlierScore: byOutlierScore.slice(0, rankingLimit).map(rankEntry),
    outliers: candidates.map(rankEntry),
    recurring,
    opportunities,
  };
}

const markdownText = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/[\\`*_[\]|~!]/g, '\\$&').replace(/\r?\n/g, ' ');
const number = (value) => value === null ? '—' : value.toLocaleString('en-US');
const ratio = (value) => value === null ? '—' : `${value.toFixed(2)}×`;
const date = (value) => value.slice(0, 10);

function markdown(report) {
  const { coverage } = report;
  const missing = coverage.missingMetrics;
  const lines = [
    '# Instagram competitor research', '',
    `Meta Business Discovery snapshot · ${report.generatedAt}`, '',
    `**${coverage.reelsRetrieved}/${coverage.reelsRequested} Reels** from **${coverage.accountsWithReels}/${coverage.accountsRequested} creators**. **${report.outliers.length} confirmed outliers** exceeded 3× their creator’s median.`, '',
    report.viewDefinition,
    'An outlier score is views divided by the creator’s median. Confirmation requires all views in the most recent 30-Reel window, or in the full available window for smaller accounts. Scores from a partial view sample are provisional and omitted from the score ranking.', '',
    'Tools and topics are identified from caption text. Formats and caption-hook types are inferred from wording. Spoken hooks, transcripts and on-screen content were not assessed. Caption claims are preserved as source material and may be unverified.', '',
    '## Coverage and missing metrics', '',
    '| Instagram creator | Reels | With views | Median views | >3× | API status |',
    '| --- | ---: | ---: | ---: | ---: | --- |',
  ];
  for (const { creator, requestedHandle, handleSource, reels, viewsSampleSize, medianViews, status, issue } of report.creators) {
    const account = `[@${creator}](https://www.instagram.com/${creator}/)`;
    const handleNote = handleSource ? ` (listed as @${requestedHandle}; [handle source](${handleSource}))` : '';
    lines.push(`| ${account}${handleNote} | ${reels.length} | ${viewsSampleSize} | ${number(medianViews)} | ${reels.filter((reel) => reel.outlier).length} | ${markdownText(issue ?? status)} |`);
  }
  lines.push('', `Among retrieved Reels, missing values · Views ${missing.views}, captions ${missing.caption}, likes ${missing.likes}, comments ${missing.comments}, Instagram permalinks ${missing.permalink}, direct video URLs ${missing.videoUrl}, calculated engagement per view ${missing.engagementPerView}.`, '');

  for (const [title, ranking] of [
    ['Top 30 Reels by absolute views', report.topByViews],
    ['Top 30 Reels by outlier score', report.topByOutlierScore],
  ]) {
    lines.push(`## ${title}`, '', '| Rank | Creator and Reel | Views | Creator median | Outlier score | >3× confirmed |',
      '| ---: | --- | ---: | ---: | ---: | --- |');
    ranking.forEach((reel, index) => {
      lines.push(`| ${index + 1} | [@${reel.creator}](${reel.permalink}) | ${number(reel.views)} | ${number(reel.medianViews)} | ${ratio(reel.outlierRatio)} | ${reel.outlier ? 'Yes' : '—'} |`);
    });
    lines.push('');
  }

  lines.push('## Recurring patterns in confirmed outliers', '',
    'Frequency counts how many confirmed outliers contain each caption signal and how many creators those Reels span. A Reel can match several signals.', '');
  const categoryName = { tools: 'AI tools and models', topics: 'Topics', formats: 'Likely formats', hooks: 'Caption opener patterns', hashtags: 'Hashtags' };
  for (const [category, entries] of Object.entries(report.recurring)) {
    lines.push(`### ${categoryName[category]}`, '');
    if (!entries.length) lines.push('No repeated matches in confirmed outliers.');
    for (const { label, reelCount, creatorCount, sources } of entries) {
      lines.push(`- ${markdownText(label)} · ${reelCount} Reels across ${creatorCount} creators · ${sources.slice(0, 3).map((url, index) => `[example ${index + 1}](${url})`).join(', ')}`);
    }
    lines.push('');
  }

  lines.push('## Türkiye için içerik fırsatları', '',
    'These are proposed scripts and demonstrations. The linked captions and outlier metrics support the premise. The numbers measure source Reels and do not establish Turkish audience demand.', '');
  if (!report.opportunities.length) lines.push('No confirmed captions matched the current idea criteria.', '');
  report.opportunities.forEach((idea, index) => {
    lines.push(`### ${index + 1}. ${idea.title}`, '', `**Önerilen açılış** · ${idea.hook}`, '',
      `**Çekim fikri** · ${idea.demo}`, '',
      `**Kaynaklar** · ${idea.sources.map((reel) => `[@${reel.creator}](${reel.permalink}) (${number(reel.views)} views, ${ratio(reel.outlierRatio)})`).join(' · ')}`, '');
  });

  lines.push('## Original captions and Reel metrics', '');
  for (const account of report.creators) {
    if (!account.reels.length) continue;
    lines.push(`### @${account.creator}`, '');
    for (const reel of account.reels) {
      const status = reel.outlier ? ' · confirmed outlier' : reel.provisionalOutlier ? ' · provisional outlier' : '';
      const tags = [...reel.tools, ...reel.topics, ...reel.hooks, ...reel.formats];
      const rate = reel.engagementPerView === null ? '—' : `${(reel.engagementPerView * 100).toFixed(2)}%`;
      lines.push(`- [Reel · ${date(reel.publishedAt)}](${reel.permalink}) · ${number(reel.views)} views · ${number(reel.likes)} likes · ${number(reel.comments)} comments · ${rate} engagement per view · ${ratio(reel.outlierRatio)}${status}`);
      if (reel.caption !== null) {
        lines.push('', ...reel.caption.split(/\r?\n/).map((captionLine) => `  > ${markdownText(captionLine)}`), '');
      } else {
        lines.push('  - Caption unavailable.');
      }
      if (reel.captionHook) lines.push(`  - Caption opener · “${markdownText(reel.captionHook)}”`);
      if (tags.length) lines.push(`  - Caption signals · ${tags.join(', ')}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

async function saveReport(name, report) {
  const directory = reportDirectory();
  await mkdir(directory, { recursive: true, mode: 0o700 });
  for (const [extension, contents] of [['md', markdown(report)], ['json', JSON.stringify(report, null, 2) + '\n']]) {
    const path = join(directory, `${name}.${extension}`);
    const temp = `${path}.${randomUUID()}.tmp`;
    try {
      await writeFile(temp, contents, { mode: 0o600 });
      await rename(temp, path);
    } finally {
      await rm(temp, { force: true });
    }
  }
}

async function readReport(name) {
  try { return JSON.parse(await readFile(join(reportDirectory(), `${name}.json`), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

let ongoing;
export async function runResearch(creator, fetchPage = fetch) {
  if (ongoing) throw new Error('A Reels research run is already in progress.');
  ongoing = true;
  try {
    const requestedCreator = Object.entries(instagramHandles).find(([, { handle }]) => handle === creator)?.[0] ?? creator;
    if (requestedCreator && !creators.includes(requestedCreator)) throw new Error('Use a creator from the tracked roster.');
    const config = metaConfig();
    if (!creator) {
      const pilot = await readReport(`pilot-${pilotCreator}`);
      if (!pilot?.creators[0]?.confirmedBaseline) {
        throw new Error(`Complete the @${pilotCreator} one-creator pilot with a usable view baseline before running the full roster.`);
      }
    }
    const accounts = [];
    let stopRun = false;
    for (const requestedHandle of requestedCreator ? [requestedCreator] : creators) {
      const { handle = requestedHandle, source: handleSource } = instagramHandles[requestedHandle] ?? {};
      const accountIdentity = { requestedHandle, ...(handleSource ? { handleSource } : {}) };
      if (stopRun) {
        accounts.push({ ...scoreCreator(handle, [], { issue: 'Skipped after Meta returned a token or rate-limit error.' }),
          ...accountIdentity, fetchedAt: null, status: 'skipped' });
        continue;
      }
      const { stopRun: stop, ...account } = await collectCreator(handle, config, fetchPage);
      accounts.push({ ...account, ...accountIdentity });
      stopRun = stop;
    }
    const report = {
      generatedAt: new Date().toISOString(), provider: 'meta_business_discovery', viewDefinition,
      reelsPerCreator: reelLimit, minimumProvisionalSample, outlierThreshold: threshold, creators: accounts,
      ...rankReport(accounts),
    };
    const target = creator ? 'pilot-' + creator : 'latest';
    const previous = await readReport(target);
    const lost = previous?.creators?.some(old => old.reels?.length && !accounts.some(a => a.creator===old.creator && !a.issue && a.reels.length));
    if (lost || !report.coverage.reelsRetrieved || accounts.some(a=>a.status==='skipped')) {
      throw new Error((accounts.find(a=>a.issue)?.issue || 'Incomplete collection')+' Previous report retained.');
    }
    await saveReport(creator ? `pilot-${creator}` : 'latest', report);
    return report;
  } finally {
    ongoing = false;
  }
}

async function spokenReference(permalink) {
  const library = await readReport('spoken-library');
  const entry = library?.records.find((row) => row.outlier && row.permalink === permalink);
  if (!entry?.analysis) return null;

  const comparison = library.comparisons.find((item) => item.outliers.includes(permalink));
  const useOpening = entry.status === 'transcribed' && entry.openingAgreement && !entry.caution;
  return {
    ...entry.analysis,
    machineTranscribedOpening: useOpening ? entry.hook : null,
    sameCreatorComparison: comparison?.finding,
    proposedTurkishTest: comparison?.turkishTest,
  };
}

export async function reviewedPlan(evidence) {
  const library = await readReport('visual-library');
  return library?.productionPlans?.find(plan => plan.source === evidence.source &&
    plan.draft.title === evidence.adaptation?.title)?.draft;
}

async function visualReference(permalink, adaptation) {
  const library = await readReport('visual-library');
  if (!library) return null;
  const links = [permalink, ...(adaptation?.otherSources ?? []).map((item) => item.source)];
  for (const link of links) {
    const row = library.records.find((item) => item.group === 'outlier' && item.permalink === link);
    if (!row) continue;
    return {
      source: link, opening: row.opening, technique: row.technique, layout: row.layout,
      firstExample: row.firstProductOrExample, laterBeat: row.laterBeat, estimatedPayoff: row.payoff,
      duration: row.duration, sceneChangesPerMinute: row.metrics.changesPerMinute,
    };
  }
  return null;
}

export async function competitorEvidence(input) {
  const selection = /^market(?:\s+(\d+))?$/i.exec(input);
  if (selection) {
    const report = await readReport('market');
    if (!report || Date.now() - Date.parse(report.asOf) > 48 * 3600000) {
      throw new Error('Refresh market research before choosing a concept.');
    }
    const id = report.ranked[Number(selection[1] || 1) - 1];
    const item = report.assessments.find(a => a.id === id && a.status === 'eligible');
    if (!item) throw new Error('Choose a ranked market concept between 1 and ' + report.ranked.length);
    const r = item.source;
    if (Date.now() - Date.parse(r.observedAt) > 48 * 3600000) throw new Error('Refresh the source metrics.');
    return {
      source: r.permalink, creator: r.creator, collectedAt: r.observedAt, views: r.views,
      medianViews: r.median, outlierRatio: r.ratio,
      spokenReference: await spokenReference(r.permalink),
      visualReference: await visualReference(r.permalink),
      market: { id, spokenDraft: item.spokenDraft, score: item.score, confidence: item.confidence, verify: item.verify,
        assets: item.assets, opening: item.experiment.opening, demo: item.demo,
        test: item.experiment.test, links: item.market.matched.slice(0, 2).map(x => x.permalink) },
      adaptation: { title: item.title, proposedHook: item.hooks[0], alternatives: item.hooks.slice(1),
        proposedDemo: item.adaptation,
        localCoverage: item.market.coverage, otherSources: [] },
    };
  }


  const code = reelCode(input);
  const viralMode = /^viral(?:\s+(\d+))?$/i.exec(input);
  if (!code && !viralMode) return null;
  const report = await readReport('latest') ?? await readReport(`pilot-${pilotCreator}`);
  if (!report) throw new Error('No Instagram research report yet. Run the one-creator pilot first.');

  const opportunities = report.opportunities ?? [];
  const permalink = code ? `https://www.instagram.com/reel/${code}/` : null;
  const opportunity = viralMode ? opportunities[Number(viralMode[1] ?? 1) - 1] :
    opportunities.find(({ sources }) => sources.some((source) => source.permalink === permalink));
  if (viralMode && !opportunity) {
    throw new Error(opportunities.length ? `Choose a viral concept from 1 to ${opportunities.length} in the Instagram report.` :
      'No ranked Turkish concepts in the research report yet. Choose a confirmed Reel link or refresh the report.');
  }
  const ranked = viralMode ? opportunity.sources[0] : report.outliers.find((entry) => entry.permalink === permalink);
  if (!ranked) throw new Error('Choose a confirmed outlier from the latest Instagram research report.');

  const account = report.creators.find(({ creator }) => creator === ranked.creator);
  const reel = account.reels.find((entry) => entry.permalink === ranked.permalink);
  const recurring = Object.fromEntries(Object.entries(report.recurring).map(([category, entries]) =>
    [category, entries.filter((entry) => entry.sources.includes(ranked.permalink)).slice(0, 4)
      .map(({ label, creatorCount, reelCount }) => ({ label, creatorCount, reelCount }))]));
  const adaptation = opportunity ? {
    title: opportunity.title, proposedHook: opportunity.hook, proposedDemo: opportunity.demo,
    otherSources: opportunity.sources.filter((source) => source.permalink !== ranked.permalink).slice(0, 3)
      .map(({ creator, permalink: source, views, outlierRatio }) => ({ creator, source, views, outlierRatio })),
  } : null;
  return {
    source: ranked.permalink, creator: account.creator, collectedAt: account.fetchedAt,
    spokenReference: await spokenReference(ranked.permalink),
    visualReference: await visualReference(ranked.permalink, adaptation),
    views: reel.views, medianViews: account.medianViews, outlierRatio: reel.outlierRatio,
    caption: reel.caption?.slice(0, 2200) ?? null, captionHook: reel.captionHook?.slice(0, 350) ?? null,
    tools: reel.tools ?? [], topics: reel.topics, captionFormats: reel.formats, recurring, adaptation,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    const creator = args.length === 2 && args[0] === '--creator' ? args[1].replace(/^@/, '').toLowerCase() : null;
    if (!creator && (args.length !== 1 || args[0] !== '--all')) {
      throw new Error('Run: node --env-file=.env reels-research.mjs --creator aiwithremy (or --all after the pilot).');
    }
    const report = await runResearch(creator);
    for (const account of report.creators) {
      console.log(`@${account.creator}: ${account.reels.length}/${reelLimit} Reels, ${account.viewsSampleSize} with views, ${account.status}${account.issue ? ` (${account.issue})` : ''}`);
    }
    console.log(`Saved ${creator ? `pilot-${creator}` : 'latest'}.json and .md in ${reportDirectory()}. ${report.outliers.length} confirmed outliers.`);
    if (report.creators.some((account) => !account.confirmedBaseline)) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
