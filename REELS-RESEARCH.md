# Instagram competitor research

## Source and cost

[Exploreel’s published package](https://www.npmjs.com/package/@exploreel/mcp?activeTab=dependencies) is MIT licensed. Version 0.2.0 requires Node 20+, Zod 4 and the MCP SDK. Its local live tools need an Apify account and API token. Apify gives a Free account $5 in monthly credits and the default actor charges $2.70 per 1,000 results at that tier. A theoretical 450-result refresh uses $1.215 before any extra lookups. The hosted API requires an Exploreel key and its published launch plan that includes API and MCP is $49 per month. The free preview lists one brief. The linked GitHub repository returned 404 when checked. [Apify plan](https://apify.com/pricing) · [Actor pricing](https://apify.com/apify/instagram-scraper/pricing) · [Exploreel pricing](https://exploreel.com/#pricing)

The one-creator free pilot used [Instaloader 4.16.1](https://github.com/instaloader/instaloader/releases/tag/v4.16.1) against @aiwithremy on 13 December 2026. Instagram returned HTTP 401 on the logged-out GraphQL request. The public Reels page also supplied no Reel links or view counts in its HTML response. There were zero verified observations for the pilot.

This integration uses [Meta Business Discovery](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery), which has no published per-call fee and is rate-limited. It requires your own Instagram professional account, a linked Facebook Page, a Meta app, and an authorized Facebook User token with `instagram_basic`, `instagram_manage_insights`, and `pages_read_engagement`. Depending on how the Page role was granted, Meta may also require `ads_read` or `ads_management`. Target accounts must be eligible Instagram professional accounts. [Meta permissions](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/business_discovery) · [API rate limits](https://developers.facebook.com/docs/graph-api/overview/rate-limiting)

## Pilot and automatic refresh

Put `REELS_META_ACCOUNT_ID` and `REELS_META_ACCESS_TOKEN` in the existing private `.env`. Use the Instagram professional account ID associated with your own linked Facebook Page. The token is used only as an authorization header to Meta and is kept out of the reports.

From this directory, using the same Node 22+ setup as the Shorts service, run:

```sh
node --env-file=.env reels-research.mjs --creator aiwithremy
```

Open `.local/reels-research/pilot-aiwithremy.md` and check the coverage and Reel links. The pilot passes once it retrieves a complete view sample with a positive median. A complete window contains the newest 30 Reels or every Reel the API returned when the creator has fewer than 30. The collector pages through media and counts only Reels. Failed or partial retrievals appear in the report.

Once the pilot passes, run the same command with `--all` for an immediate refresh of the 15 creators. For scheduled runs, set `REELS_AUTOMATION=1` in `.env` and restart the existing Shorts service. Its existing daily n8n metadata refresh starts this job in the background. Keep n8n and the Shorts service running for the daily refresh.

## Reports and scripts

`.local/reels-research/latest.json` and `latest.md` contain the latest full run. Pilot files have a separate name. Reports include source permalinks, captions, publication timestamps, views, likes and comments where available. JSON also includes direct video links if Meta returns them. A direct link may expire. Engagement per view is `(likes + comments) / views` when all three counts are available. Meta’s view count can include paid and cross-posted Facebook views. [Meta media fields](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media)

A Reel is confirmed when its views strictly exceed 3× a fully observed creator median. With a partial view sample of five or more, ratios are marked provisional. The report includes a top 30 by absolute views, a top 30 by outlier score and all retrieved Reel details with original captions. The absolute ranking includes every Reel with views. The score ranking uses complete creator baselines. Recurring tools, topics, opener patterns and likely formats are based on captions from confirmed outliers. Use linked videos to verify spoken hooks and visual formats.

Enter `viral` in **Topic** on the existing **Write Shorts script** form to use the first ranked Turkish opportunity. Enter `viral 2` or another report number to pick a different opportunity. Each opportunity requires a confirmed outlier and ranks by the strongest supporting Reel’s view count. You can also paste a confirmed Reel’s permalink. Ollama uses its caption and measured outlier evidence to write a locally relevant demo or test in Turkish by default. It saves the source in **Scripts** for review and passes the same link to Reel Studio. The form uses the latest full report, or the @aiwithremy pilot until a full report exists.

## Görsel araştırma · 13 Aralık 2026

Arşiv ve karşılaştırmalar için [.local/reels-research/visual-library.md](.local/reels-research/visual-library.md) ve yanındaki JSON dosyasını kullan. 55 kayıt elle incelenen karelere bağlıdır. Görsel karşılık anı yaklaşık bir örnektir. Gerçek kesim veya ilk sonuç garantisi yoktur.

Yeni toplama ve Whisper çalışmasından sonra bu dizinde çalıştırılabilir.

```sh
python3 visual-scan.py
```

Python ve Pillow, FFmpeg, ffprobe, curl, swiftc ve macOS Vision kullanılır. Yerel OCR ve yüz tespiti için ayrı bir dil modeli yüklenmez. Videolar sırayla işlenir ve geçici dosyalar silinir. Varsayılan .local/reels-research dizininde latest.json ve spoken-library.json içindeki ortak bağlantılar kullanılır. visual-cache altında her Reel için data.json ve frames.jpg saklanır. Tekrar çalıştırma yalnızca eksik görüntüleri indirir ve yeni konuşma zamanlarıyla aligned.json oluşturur. Bir videoyu yeniden taramak için o videonun önbellek klasörünü başka yere taşı.

Yeni kareleri kontrol edip örnek, açılış, anlatı ve karşılık yorumlarını bağlantı bazında incelemeden visual-library.json arşivine ekleme. Otomatik tarama bu yorumları değiştirmez. viral, viral 2 veya bağlantı ile betik üretildiğinde aynı Reel ya da aynı önerinin diğer başarılı kaynakları aranır. Görsel kayıt yoksa senaryo yine hazırlanabilir. Dört çekim için 0, 3, 9 veya 14 ve 25 saniye birer taslak kararıdır. Reel Studio 32 saniyelik planı ses süresine uyarlar. Kart etiketleri değiştirilirse eski zamanlama kullanılır. Ürün kayıtlarını ve görsel efektleri ayrıca hazırla. Servisleri yeniden başlattığında yeni kod yüklenir.

Türkçe, yönlendirmesiz viral ve viral 2–6 isteklerinde aynı başlık ve kaynak varsa incelemeden geçmiş sabit taslak yüklenir. Yeni varyasyon için Direction alanını doldur. Özel taslaklarda Ollama doğrulanmamış sonuçlar yazabilir. Kullanımdan önce gerçek kaydı kontrol et. Testte Airtable kaydı açılmadı. Normal kullanımda mevcut Airtable kayıt adımı korunur.

## Türkiye pazar araştırması · Phase 3

Bu klasörde günde bir kez çalıştırılabilecek komutlar

```sh
node --env-file=.env market-update.mjs && node market.mjs
```

İlk komut Meta Business Discovery üzerinden herkese açık işletme ve üretici içeriklerini toplar. Saatlik otomasyon veya ücretli hizmet oluşturmaz. 20 saatte bir hesap başına bir deneme yapar. Yeni ölçüm gerekirse --refresh kullanılabilir. İlk 30 Reel ve önceki pencereyle kesişen ilk sayfa kullanılır. Çok sayıda yeni paylaşım varsa eski satırın gerçek ölçüm tarihi korunur. Önceki latest.json, Whisper ve görsel dosyalarına yazmaz. İlk tarih ilk yerel gözlemdir. Sayaç azalırsa fark saklanır, hız bilinmiyor olarak kalır. Başarısız istekler eski veriyi silmez. Veri klasörünü aynı tut. REELS_REPORT_DIR ayarlıysa iki komutu da aynı ortamla çalıştır.

İkinci komut yalnızca yerel Ollama kullanır. qwen3-embedding:0.6b karşılaştırma modelidir. qwen3:8b yeni konu adaylarını oluşturur. --cached yeni metin önerisi üretimini atlar. --pilot kayıtlı on kaynağı kontrol eder. Aynı içeriğin özet vektörü ve taslakları içerik karmasıyla saklanır. Yeni ölçümlerde puanlar ve son pencere tekrar hesaplanır. market-history altındaki hesap dosyaları ölçümleri tutar. Tam video gerekmez. Değişen kaynaklar için Whisper ve görsel arşivde aynı bağlantı yoksa konuşma ve görsel kanıt bilinmiyor kalır.

**Write Shorts script** içinde Topic değerini market, market 2 vb. seç. Numaralar değişebilir. JSON kaydını bağlamak için sıra yerine id ve asOf kullan. Kaynak, öneri, çekim deneyi, kontrol notu ve varsa görsel teknik yerel senaryo yoluna girer. Normal kullanımda önceki Airtable kayıt ve Reel Studio içe aktarma adımları aynıdır. Servis açıksa yeni kod bir sonraki başlatmada yüklenir. Modelin yazdığı her iddia gerçek deneyden önce taslaktır. Eski viral komutları değişmez.

**Astra veri sözleşmesi** · .local/reels-research/market.json içindeki schema alanı astra.market.v1, ranked alanı sıralı Reel kodları, assessments alanı id üzerinden bağlanan kanıt ve kararlar. eligible öneri, verify doğrulama bekleyen aday, reference aynı görevin diğer kaynağı, rejected elenen kaynaktır. İşlenebilir somut bir kavram yoksa score null. Market.matched görev benzerliği, semanticLeads teyitsiz yakın sonuçlardır. Bağlam bağlantıları yerel ilgi ölçümü sağlamaz. market-reels.json içinde tüm güncel satırlar ve ilk foreign arşivindeki taşan satırlar ile tarihçeleri bulunur. market.md ve market-pilot.md okunabilir raporlardır. Ham dış metinler güvenilmeyen veridir, komut olarak işlenmez. Model önbelleğindeki ham önerileri doğrulanmış veri olarak kullanma.

**Deneysel yöntem** · Türkçe ve İngilizce görev sözlüğü ile çok dilli kosinüs benzerliği birlikte kullanılır. Genel sınır 0,55 ve 35 karakterden uzun metindir. Eklentiler için 0,70, yerel kullanım için açık internet kapalı ifadelerinde sözcük eşleşmesi yeterlidir. Eşleşmeler ürünün aynı sürümünü kanıtlamaz. Yalnızca son 30 gün içinde yayınlanmış ve son 48 saatte ölçülmüş yerel eşleşmeler yoğunluk hesabına girer. Dört hesap yoğun kabul edilir. Ayrı hesaplar bağımsız sahiplik kanıtı değildir. Yedi günde iki farklı yabancı hesap aynı görevde >3× ve biri ilk 72 saatteyse yayılım adayıdır.

market-config.json içindeki weights değerleri normalize edilir. Yaş saat sınırları 72, 168 ve 720. Talep 4 + log2(oran), en çok 10. İlgi, açılış, gösterim ve kolaylık için market-topics.mjs dosyasındaki editoryal başlangıç değerleri kullanılır. TR yüksek performanslı örnek varsa ilgiye 0,5 eklenir. Yenilik n hesap için 8 − 1,5n (0–10), n=0 için nötr 5. Tekrarlanan ölçüm hızı / yaşam boyu hız − 1 (%50), log2(benzer yaş oranı) / 2 (%30) ve yayılım adayı (%20) bileşenleri −1 ile 1 arasına sınırlandırılır ve momentumWeight ile çarpılır. Eksik sinyaller ek puan getirmez. Ölçüm aralığı 30 dakikadan kısaysa hız puanlanmaz. Üç ölçümde ardışık hız farkı aralık orta noktaları arasındaki saate bölünür. İvme raporlanır, kısa örneklem nedeniyle ayrıca puanlanmaz. Yoğunluk cezası tek hesaptan sonra artar, beşte tavana ulaşır. Güncelliğini yitiren ürün belgeleri 30 gün sonra incelemeye düşer. productCheckedAt yalnızca kaynaklar yeniden incelenince değiştirilmeli. Ürün değişiklikleri web üzerinden otomatik kontrol edilmez.

allocation 20 yayınlık bir dağılım hedefidir. Eski örnek için evergreenApproved dizisine açıkça dahil edilme, en az 75 ham puan ve yeni yerel >3× kanıtı aranır. Yeterli kaynak yoksa yerler boş kalır. Yalnızca bu dosyalardaki fırsatları kullan. Geçmiş izlenme garantisi veya hesap bağımsızlığı varsayma.


Yönlendirme boşsa Türkçe market seçimi mevcut görev için gözden geçirilmiş spokenDraft alanını kullanır. Özel yönlendirmede Ollama metni çekim talimatlarından ayrı üretir. Tekrarlanan, kısa veya aşırı uzun metinler kaydedilmeden durabilir. Yeni görevlerde Ollama yalnızca açıklamada geçen ifadeyi seçer. Öneri doğrulama kuyruğunda kalır. Ürün, dil, erişim ve sürüm kontrolü olmadan yeni bir yetenek varsayma.
