import { coursePrices, start, end } from '@/lib/course-prices'
import { headers } from 'next/headers'

import { ACADEMY_PAGE_AR, ACADEMY_PAGE_EN, ACADEMY_PAGE_ZH } from '@/academy/academy-page'
import { issueFormToken } from '@/lib/form-guard'
import { fallbackOgImage } from '@/lib/seo'
import { absoluteUrl } from '@/lib/url'

/**
 * /academy, /en/academy and /academy?lang=zh — the sales page for the
 * recorded course «International Trade from A to Z». The site itself has no
 * Chinese locale yet, so Chinese rides on the Arabic route, as on /offices.
 *
 * Like /offices it is a standalone page with its own dark design, header and
 * language switch, so it is served as-is rather than inside the site layout.
 * Its one inline script gets the request's CSP nonce, its fonts come from the
 * site (the CSP refuses Google's), and its join form gets a fresh signed
 * token on every request, the same bot check the site's own forms use.
 */
export const dynamic = 'force-dynamic'

const FONT = '/offers/academy/fonts'

const ARABIC =
  'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC'
const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'

type Face = { family: string; file: string; weight: string; style?: string; range: string }

const FACES: Face[] = [
  ...['300', '400', '500', '600', '700'].flatMap((weight) => [
    {
      family: 'IBM Plex Sans Arabic',
      file: `ibm-plex-sans-arabic-arabic-${weight}-normal`,
      weight,
      range: ARABIC,
    },
    {
      family: 'IBM Plex Sans Arabic',
      file: `ibm-plex-sans-arabic-latin-${weight}-normal`,
      weight,
      range: LATIN,
    },
  ]),
  ...(['400', '700'] as const).flatMap((weight) => [
    { family: 'Amiri', file: `amiri-arabic-${weight}-normal`, weight, range: ARABIC },
    { family: 'Amiri', file: `amiri-latin-${weight}-normal`, weight, range: LATIN },
  ]),
  {
    family: 'Amiri',
    file: 'amiri-arabic-400-italic',
    weight: '400',
    style: 'italic',
    range: ARABIC,
  },
  { family: 'Amiri', file: 'amiri-latin-400-italic', weight: '400', style: 'italic', range: LATIN },
  { family: 'Reem Kufi', file: 'reem-kufi-arabic-wght-normal', weight: '400 700', range: ARABIC },
  { family: 'Reem Kufi', file: 'reem-kufi-latin-wght-normal', weight: '400 700', range: LATIN },
  { family: 'Bodoni Moda', file: 'bodoni-moda-latin-opsz-normal', weight: '400 900', range: LATIN },
  {
    family: 'Bodoni Moda',
    file: 'bodoni-moda-latin-opsz-italic',
    weight: '400 900',
    style: 'italic',
    range: LATIN,
  },
  { family: 'IBM Plex Mono', file: 'ibm-plex-mono-latin-400-normal', weight: '400', range: LATIN },
  { family: 'IBM Plex Mono', file: 'ibm-plex-mono-latin-500-normal', weight: '500', range: LATIN },
]

const FONT_FACES = FACES.map(
  (face) =>
    `@font-face{font-family:"${face.family}";font-style:${face.style ?? 'normal'};font-weight:${face.weight};font-display:swap;src:url(${FONT}/${face.file}.woff2) format("woff2");unicode-range:${face.range}}`,
).join('')

const META = {
  ar: {
    title: 'التجارة الدولية من الألف إلى الياء | HiGreenPanda',
    description:
      'برنامج مسجّل مكتوب من جهة المصدّر الصيني نفسه: كيف يسعّر، وماذا يخشى، وكيف يقرأ من يجلس أمامه. ستّ مراحل و44 درساً، للمستورد والمصدّر.',
    ogLocale: 'ar_AR',
    siteName: 'هاي جرين باندا',
  },
  en: {
    title: 'International Trade from A to Z | HiGreenPanda',
    description:
      "A recorded programme written from the Chinese exporter's own side: how he prices, what he fears, and how he reads the person across the table. Six stages, 44 lessons, for importers and exporters.",
    ogLocale: 'en_GB',
    siteName: 'HiGreenPanda',
  },
  zh: {
    title: '国际贸易从A到Z | HiGreenPanda',
    description:
      '从中国出口商自己的角度写成的录播课程：他如何定价、担心什么、如何解读坐在对面的人。六个阶段、44节课，适合进口商和出口商。',
    ogLocale: 'zh_CN',
    siteName: 'HiGreenPanda',
  },
} as const

const offerStyles = `
#cd {max-width:780px;padding:clamp(14px,3vw,30px);background:radial-gradient(ellipse at top,#154832,#061f16 75%);border-color:#b699535e}
#cd .cd-t {font-size:clamp(21px,3vw,27px);line-height:1.55;margin-bottom:6px}
.offer-date {font-size:16px;color:var(--gold2);margin:0 0 20px}
.offer-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-bottom:24px}
.offer-plan {--accent:#97edc7;--wash:#17503d;border:1px solid #ffffff24;border-radius:14px;padding:16px;background:linear-gradient(125deg,var(--wash),#071e18);text-align:start}
.offer-plan:last-child {--accent:#ffda80;--wash:#59421b}
.offer-top,.offer-amounts {display:flex;align-items:center;justify-content:space-between;gap:8px}
.offer-top strong {font:600 21px var(--fh)}
.offer-top span {font-size:14px;color:var(--accent);font-weight:600}
.offer-amounts {margin-top:15px}
.offer-amounts s {font:500 21px Arial,sans-serif;color:#d0d7cf;position:relative;text-decoration:none}
.offer-amounts i {color:var(--accent);font:26px Arial,sans-serif}
.offer-amounts b {display:inline-flex;align-items:baseline;gap:6px;padding:8px 14px;border-radius:9px;background:#073426;color:#74ffac;border:1px solid #49c889;font:700 clamp(30px,4vw,38px)/1.1 Arial,sans-serif;font-variant-numeric:tabular-nums}
.offer-amounts s::after {content:"";position:absolute;inset:48% -5% auto;height:3px;background:#ff5252;border-radius:4px;transform-origin:right}
.offer-plan.waiting s::after {transform:scaleX(0)}
.offer-plan.waiting b {opacity:0}
.offer-plan.play s::after {transition:transform .7s ease}
.offer-plan.play b {transition:opacity .2s ease .75s}
.offer-amounts small {font:600 14px var(--fb)}
@media(max-width:720px){.offer-grid{grid-template-columns:1fr;gap:10px}.offer-plan{padding:13px}.offer-amounts{margin-top:9px}.offer-amounts b{padding:8px 10px}}
@media(prefers-reduced-motion:no-preference){
  .offer-plan.play i {animation:offerSlide 2s ease-in-out .45s}
  .offer-plan.play b {animation:offerGlow 2s ease-in-out .8s}
  [dir=rtl] .offer-amounts {--shift:-5px}
  @keyframes offerSlide {0%,55%,100%{transform:translateX(0)}30%{transform:translateX(var(--shift,5px))}}
  @keyframes offerGlow {0%,60%,100%{box-shadow:none}38%{box-shadow:0 0 18px color-mix(in srgb,var(--accent) 30%,transparent)}}
}
`

function offerBanner(lang: keyof typeof PAGES, upcoming: boolean) {
  const [heading, date, master, premium, currency, save] = {
    ar: [upcoming ? 'أسعار الإطلاق تبدأ قريبًا' : 'عرض الإطلاق متاح الآن', upcoming ? 'يبدأ في 24 ديسمبر 2026 بتوقيت الصين' : 'ينتهي مع بداية 24 يناير 2027 بتوقيت الصين', 'ماستر', 'بريميوم', 'يوان', 'وفّر'],
    en: [upcoming ? 'Launch prices start soon' : 'Launch offer now live', upcoming ? 'Starts 24 December 2026 (China time)' : 'Ends at 00:00 on 24 January 2027 (China time)', 'Master', 'Premium', 'RMB', 'Save'],
    zh: [upcoming ? '首发优惠即将开启' : '首发优惠进行中', upcoming ? '北京时间 2026 年 12 月 24 日开始' : '北京时间 2027 年 1 月 24 日零时结束', '大师版', '尊享版', '元', '立省'],
  }[lang] as [string, string, string, string, string, string]
  function plan(title: string, normal: number, offer: number) {
    return `<div class="offer-plan">
      <div class="offer-top"><strong>${title}</strong><span>${save} ${(normal-offer).toLocaleString('en-US')} ${currency}</span></div>
      <div class="offer-amounts"><s dir="ltr">${normal.toLocaleString('en-US')}</s>
        <i aria-hidden="true">${lang === 'ar' ? '←' : '→'}</i>
        <b dir="ltr"><span data-to="${offer}">${offer.toLocaleString('en-US')}</span> <small>${currency}</small></b>
      </div></div>`
  }
  return `<p class="cd-t">${heading}</p><p class="offer-date">${date}</p>
    <div class="offer-grid">${plan(master, 1500, 699)}${plan(premium, 2900, 1555)}</div>`
}

const offerMotion = `
  if (!rm) document.querySelectorAll('.offer-plan').forEach(function(card) {
    card.classList.add('waiting');
    card.querySelector('[data-to]').textContent = '0';
    once(card, function() {
      requestAnimationFrame(function() {
        card.classList.add('play');
        card.classList.remove('waiting');
        setTimeout(function() { run(card.querySelector('[data-to]'), 1400); }, 750);
      });
    }, 0.45);
  });
`

const PAGES = { ar: ACADEMY_PAGE_AR, en: ACADEMY_PAGE_EN, zh: ACADEMY_PAGE_ZH }

function attr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

export async function GET(request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const nonce = (await headers()).get('x-nonce') ?? ''
  const lang =
    locale === 'en' || locale === 'zh'
      ? locale
      : new URL(request.url).searchParams.get('lang') === 'zh'
        ? 'zh'
        : 'ar'
  const meta = META[lang]
  const zhUrl = `${absoluteUrl('ar', '/academy')}?lang=zh`
  const canonical = lang === 'zh' ? zhUrl : absoluteUrl(lang, '/academy')
  const image = fallbackOgImage(lang === 'ar' ? 'ar' : 'en')

  const prices = coursePrices()
  let page = PAGES[lang]
  if (!prices.active) {
    page = page
      .replace(/<div class="was">.*?<\/div>/g, '')
      .replaceAll('data-to="699">699', 'data-to="1500">1,500')
      .replaceAll('data-to="1555">1,555', 'data-to="2900">2,900')
      .replaceAll('· 699 ', '· 1,500 ')
      .replaceAll('· 1,555 ', '· 2,900 ')
    if (prices.upcoming) {
      page = page.replace(`data-start="${start}" data-end="${end}"`, `data-start="2026-12-22T00:00:00+08:00" data-end="${start}"`)
    } else {
      page = page.replace(/<p class="cd-t">.*?<\/p>/, '')
    }
  }
  if (prices.active || prices.upcoming) {
    page = page.replace('</style>', offerStyles + '</style>')
      .replace('/* scroll reveal', offerMotion + '/* scroll reveal')
      .replace(/<p class="cd-t">.*?<\/p>/, offerBanner(lang, prices.upcoming))
    if (prices.active) page = page.replace('</style>', '.tier .amt .pcount{color:#74ffac}</style>')
    const boundary = prices.upcoming ? start : end
    page = page.replace('function tickCd(){', `function tickCd(){
      if (${Date.now()} + performance.now() >= Date.parse('${boundary}') && !document.getElementById('jf').classList.contains('sent')) {
        location.reload()
        return false
      }`)
  }
  const filmTitle = {
    ar: 'شاهد إعلان الكورس',
    en: 'Watch the course trailer in Arabic',
    zh: '观看课程预告片（阿拉伯语）',
  }[lang]
  const film = `<section aria-labelledby="course-film-title" style="padding:clamp(34px,6vw,78px) 5%;background:var(--bg2)">
    <div style="max-width:960px;margin:auto">
      <h2 id="course-film-title" style="font:600 clamp(22px,3vw,34px) var(--fh);color:var(--iv);margin-bottom:20px;text-align:center">${filmTitle}</h2>
      <div style="position:relative">
      <video id="course-film" controls playsinline preload="none" width="1280" height="720" aria-label="${filmTitle}"
        style="display:block;width:100%;height:auto;aspect-ratio:16/9;background:#03180f;border:1px solid var(--hair);border-radius:12px"
        poster="/offers/academy/main04.jpg">
        <a href="/offers/academy/main04-lite.mp4">${filmTitle}</a>
      </video>
      <button type="button" id="film-sound" class="btn btn-gold" style="display:none;position:absolute;top:5%;right:4%;padding:9px 15px">${{ar:'تفعيل الصوت',en:'Enable sound',zh:'开启声音'}[lang]}</button>
      <a id="film-book" class="btn btn-gold" href="#join" style="display:none;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)">${{ar:'احجز مقعدك',en:'Book your seat',zh:'预订席位'}[lang]}</a>
      </div>
    </div>
  </section><script nonce="${attr(nonce)}">
(() => {
  const video = document.getElementById('course-film');
  const sound = document.getElementById('film-sound');
  const book = document.getElementById('film-book');
  if (!video) return;
  if (!('IntersectionObserver' in window)) { video.src = '/offers/academy/main04-lite.mp4'; return; }
  const playlist = '/offers/academy/trade-v2.m3u8';
  let prepared = false;
  function fallback() {
    const position = video.currentTime;
    video.src = '/offers/academy/main04-lite.mp4';
    if (position) video.currentTime = position;
    video.preload = 'auto';
    update();
  }
  function prepare() {
    if (prepared) return;
    prepared = true;
    if (!window.MediaSource && video.canPlayType('application/vnd.apple.mpegurl')) {
      video.preload = 'auto';
      video.addEventListener('error', fallback, { once: true });
      video.src = playlist;
      return;
    }
    const script = document.createElement('script');
    script.src = '/offers/academy/hls.light.min.js';
    script.onerror = fallback;
    script.onload = () => {
      if (!window.Hls || !Hls.isSupported()) return fallback();
      const player = new Hls({startLevel:0, maxBufferLength:18, maxMaxBufferLength:30, enableWorker:false});
      player.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) { player.destroy(); fallback(); }
      });
      player.on(Hls.Events.MANIFEST_PARSED, update);
      player.loadSource(playlist);
      player.attachMedia(video);
    };
    document.head.appendChild(script);
  }
  const warmup = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    warmup.disconnect();
    prepare();
  }, { rootMargin: '1100px 0px' });
  warmup.observe(video);
  let visible = false;
  let resume = true;
  function showSound(show) { sound.style.display = show ? 'inline-flex' : 'none'; }
  async function play() {
    if (!video.src || !visible || document.hidden || video.ended || !resume) return;
    try { await video.play(); }
    catch (error) {
      if (error.name !== 'NotAllowedError' || !visible || document.hidden) return;
      video.muted = true;
      showSound(true);
      try { await video.play(); } catch { showSound(true); }
    }
  }
  function update() {
    if (visible && !document.hidden) play();
    else video.pause();
  }
  sound.onclick = () => {
    video.muted = false;
    if (!video.volume) video.volume = 1;
    video.play().catch(() => showSound(true));
  };
  video.onvolumechange = () => showSound(video.muted && !video.ended);
  video.onplaying = () => {
    resume = true;
    book.style.display = 'none';
    showSound(video.muted);
  };
  video.onpause = () => { if (visible && !document.hidden && !video.ended) resume = false; };
  video.onended = () => { showSound(false); book.style.display = 'inline-flex'; };
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= (visible ? 0.12 : 0.5);
    if (visible) prepare();
    update();
  }, { threshold: [0, 0.12, 0.5] }).observe(video);
  document.addEventListener('visibilitychange', update);
})();
</script>`
  const body = page
    .replace('<!-- LOSSES -->', film)
    .replace('<script>', `<script nonce="${attr(nonce)}">`)
    .replace('%%FORM_TOKEN%%', issueFormToken())

  const html = `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${attr(meta.title)}</title>
<meta name="description" content="${attr(meta.description)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#062414">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="ar" href="${absoluteUrl('ar', '/academy')}">
<link rel="alternate" hreflang="en" href="${absoluteUrl('en', '/academy')}">
<link rel="alternate" hreflang="zh" href="${zhUrl}">
<link rel="alternate" hreflang="x-default" href="${absoluteUrl('ar', '/academy')}">
<link rel="icon" href="/favicon.ico">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${attr(meta.siteName)}">
<meta property="og:locale" content="${meta.ogLocale}">
<meta property="og:title" content="${attr(meta.title)}">
<meta property="og:description" content="${attr(meta.description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<style>${FONT_FACES}</style>
${body}
</html>`

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // The page carries a fresh form token, so no shared cache may keep it.
      'Cache-Control': 'private, no-store',
    },
  })
}
