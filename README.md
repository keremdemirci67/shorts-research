# Shorts Research

A local Instagram Reels research and writing app for Turkish talking-head videos. Explorer shows collected Reels, Opportunities ranks stories against a Turkish watchlist, and Script Lab drafts and reviews scripts with linked source evidence.

## Start the Reels app

Use Node.js 22.12 or newer. Run these commands from a fresh checkout. The one-time initialization creates an empty library with the Turkish watchlist and a sample foreign creator. It refuses to overwrite an existing library.

```sh
cp -n .env.example .env
node --input-type=module <<'JS'
import {mkdirSync,writeFileSync} from 'node:fs'
import config from './market-config.json' with {type:'json'}
const dir = '.local/reels-research'
mkdirSync(dir, {recursive:true, mode:0o700})
const accounts = config.turkish.map(creator => ({creator, market:'TR'}))
accounts.push({creator:'rowancheung', market:'foreign'})
const library = {accounts, rows:[], asOf:new Date().toISOString()}
writeFileSync(dir+'/market-reels.json', JSON.stringify(library), {flag:'wx', mode:0o600})
JS
node --env-file=.env service.mjs
```

Open [Explorer](http://127.0.0.1:8765/). To collect Reels, configure the Meta settings in `.env` using the [research guide](REELS-RESEARCH.md), restart the server and choose **Refresh research**. Add more foreign accounts to the initial account list for a diverse batch.

Use Ollama with `ollama pull qwen3-embedding:0.6b` for ranking and install the model named by `OLLAMA_MODEL` for local writing. Script Lab can generate up to ten drafts from unused Reels published in the last 30 days. Gemini is optional. Selecting cloud generation sends selected source text, writing preferences and drafts to Google and may incur charges. Verify claims before recording.

Run `node --test checks.mjs` for the automated tests. Credentials, research data, editorial memory, generated scripts and cached media stay in `.env` and `.local/` outside Git. Back them up separately to preserve a working library.

## Optional YouTube and n8n workflow

Self-hosted n8n, Airtable Free, the YouTube Data API's free quota, and a local Ollama model. The workflow has a search form and an idea form. The local Node service handles API batching, field mapping, and model output validation without community nodes. No subscription or paid AI key is needed.

### Setup

1. Create a blank Airtable base in a Free workspace. Copy the base ID (the part starting with `app` in its URL). Create a personal access token scoped to that base with `data.records:read`, `data.records:write`, `schema.bases:read`, and `schema.bases:write`. The schema scopes are used for setup.
2. Enable YouTube Data API v3 in a Google Cloud project and create an API key restricted to that API.
3. Copy `.env.example` to `.env` next to this README and fill in the values. Keep `.env` private. From this directory, use Node 22 and run:
   
   ```sh
   node --env-file=.env service.mjs --setup
   node --env-file=.env service.mjs
   ```
   
   Setup creates the **Shorts** and **Ideas** tables in the base you supply. Leave the second command running.
4. Start Ollama locally and run `ollama pull qwen3:4b`. If you already have a compatible local model, set `OLLAMA_MODEL` in `.env` and restart the service.
5. In a separate terminal, start n8n with `N8N_LISTEN_ADDRESS=127.0.0.1 npx n8n`. Open [localhost:5678](http://localhost:5678), complete local account setup, and import **Shorts Research.n8n.json** via **Import from File**. Run n8n directly on the same Mac so its HTTP nodes can reach the service on loopback.
6. Test each form from its trigger node, then publish the workflow and bookmark each trigger's **Production URL**. Keep the service and n8n running for the forms and daily metadata refresh. The production form URLs are intended for local use.

## Use

- Open **Find Shorts**, type a niche, and submit. The default upload window is 14 days. The form returns up to 20 links sorted by public YouTube views from up to two search pages. These are Shorts candidates based on duration. Some will be regular videos.
- In Airtable's **Shorts** table, check **Shortlist** and put a sentence about the useful hook, structure, or pacing in **Notes**. Search reruns update a video's metadata and preserve those fields. Uncheck references you don't want in the next session.
- Open **Generate ideas**, enter the target niche, and optionally add creative direction. It uses up to 10 checked rows with notes. It only sends your notes and direction to the local model. Three ideas appear on the form and in **Ideas**, with a spoken opener, first shot, beat outline, and inspiration.

The results use public view counts. Like and comment counts are displayed as reported. Calculated outlier badges are outside this version. Airtable Free allows 1,000 records per base and 1,000 API calls per workspace per month. The daily refresh checks older metadata. If you stop using the workflow, remove old YouTube data from Airtable before the 30-day refresh window lapses.

## Write a script with Gemini

Pick a topic from the view-ranked results and open [Write Shorts script](http://localhost:5678/form/shorts-script). Enter the topic in your own words, choose a language, and optionally add direction. Gemini writes one 30–45 second script with spoken lines, shots, on-screen text, and claims to verify. The script is saved in the **Scripts** table.

Use a [Google AI Studio API key](https://aistudio.google.com/apikey) from a project on the Gemini API free tier. Add it as `GEMINI_API_KEY` in the local `.env` and restart the service. If updating an existing base, rerun `node --env-file=.env service.mjs --setup` to create the Scripts table. Gemini receives the topic, language, and direction entered in the form.

In the Airtable **Shorts** table on this Mac, click **Write script** in the row you want. The button opens the local service, takes that row's title as the topic, and saves one script per source row in **Scripts**. Running the button again updates that script. Keep the local service running. For an import into a fresh base, add an Airtable Button field with the action **Open URL** and the formula `IF({Title}, "http://127.0.0.1:8765/write-from-short?record=" & RECORD_ID())`.

## Airtable’dan Reel Studio’ya taslak gönderme

Yerel Shorts servisi (8765) ve Reel Studio (4317) açıkken **Scripts** tablosundaki **Reel Studio’ya gönder** butonu konuşma metnini ve çekim planını Studio’da taslak olarak açılabilir hale getirir. Aynı sürüm tekrar gönderilirse mevcut taslağa dönersin. Airtable’da metni veya çekim planını değiştirip tekrar gönderirsen ayrı bir taslak oluşturulur.

Yeni bir Airtable tabanında **Scripts** tablosuna **Button → Open URL** alanı ekle. URL formülü: `IF(AND({Spoken script}, {Shot list}), "http://127.0.0.1:8765/send-to-reel-studio?record=" & RECORD_ID())`.

## Instagram rakip araştırması

Araştırma, Meta Business Discovery ve yerel Ollama kullanır. Node 22 ile çalışır ve ek npm paketi gerektirmez. Kurulum ve kaynak karşılaştırması için [Instagram araştırma kılavuzuna](REELS-RESEARCH.md) bak.

Araştırma raporundaki **Ranked outliers** bölümünden bir Reel bağlantısını seç. [Write Shorts script](http://localhost:5678/form/shorts-script) formunda bağlantıyı **Topic** alanına yapıştır. Dil alanını boş bırakırsan yerel Ollama, Türkiye'deki izleyiciye uygun Türkçe bir senaryo yazar. Sonuç **Scripts** tablosuna kaydedilir ve mevcut **Reel Studio’ya gönder** butonuyla aktarılır. Yazılı bir konu girdiğinde formun mevcut Gemini akışı çalışır.
