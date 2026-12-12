export function cards(){
  const path=location.pathname;
  const host=location.hostname.replace(/^(www\.|m\.)/,'');
  const records=new Map();
  function count(label,bare){
    let text=(label||'').trim();
    const unit='(?:тыс\\.?|млн\\.?|млрд\\.?|[kmb])';
    const number='(\\d+(?:[.,\\s\\u00a0\\u202f]\\d+)*)\\s*('+unit+')?';
    const pattern=bare?'^'+number+'$':number+'\\s*(?:views?\\b|просмотр[а-яё]*|plays?\\b)';
    const match=text.match(new RegExp(pattern,'i'));
    if(!match) return null;
    let digits=match[1].replace(/\s/g,'');
    const suffix=(match[2]||'').toLowerCase().replace('.','');
    const scale=({k:1e3,'тыс':1e3,m:1e6,'млн':1e6,b:1e9,'млрд':1e9})[suffix]||1;
    if(!suffix && /[.,]/.test(digits) && !/^\d{1,3}([.,]\d{3})+$/.test(digits)) return null;
    const value=Number(suffix?digits.replace(',','.'):digits.replace(/[.,]/g,''))*scale;
    return Number.isSafeInteger(Math.round(value))?Math.round(value):null;
  }

  for(const link of document.querySelectorAll('a[href]')){
      const url=new URL(link.href,location.href);
      if(url.origin!==location.origin) continue;
      let card,labels=[],id;
      if(host==='youtube.com'){
        if(path.includes('/shorts')?!/^\/shorts\/[\w-]+$/.test(url.pathname):url.pathname!=='/watch') continue;
        id=url.searchParams.get('v')||url.pathname.split('/')[2];
        if(!id) continue;
        card=link.closest('ytd-rich-item-renderer,ytd-grid-video-renderer,ytm-shorts-lockup-view-model');
        if(!card) continue;
        labels=[...card.querySelectorAll('#metadata-line span,.shortsLockupViewModelHostOutsideMetadataSubhead,[class*="etadataSubhead"]')].map(node=>node.textContent);
        labels.push(link.getAttribute('aria-label'));
      }else if(host==='tiktok.com'){
        if(!url.pathname.toLowerCase().startsWith(path.replace(/\/$/,'').toLowerCase()+'/video/')) continue;
        card=link.closest('[data-e2e="user-post-item"]')||link;
        const node=card.querySelector('[data-e2e="video-views"]');
        labels=[node?.textContent];
        id=url.pathname;
      }else{
        if(!/^\/(?:[\w.]+\/)?reel\/[\w-]+\/?$/.test(url.pathname)) continue;
        labels=[link.innerText,...Array.from(link.querySelectorAll('[aria-label]'),n=>n.getAttribute('aria-label'))];
        id=url.pathname;
      }
      for(const label of labels){
        const views=count(label,host==='tiktok.com');
        if(views===null) continue;
        records.set(id,{views,format:host==='youtube.com'?(path.includes('/shorts')?'Shorts':'Видео'):host==='tiktok.com'?'TikTok':'Reels',title:(link.getAttribute('title')||card?.querySelector('#video-title')?.textContent||link.querySelector('img')?.alt||'').trim().slice(0,200),url:host==='youtube.com'&&url.pathname==='/watch'?url.origin+'/watch?v='+encodeURIComponent(id):url.origin+url.pathname});
        break;
      }
    }

  return [...records.values()];
}
