export function profile(raw) {
  let url;
  try { url = new URL(raw); } catch { throw Error('Нужна полная ссылка на профиль: '+raw); }
  const host=url.hostname.toLowerCase().replace(/^(www|m)\./,'');
  const path=decodeURIComponent(url.pathname).replace(/\/+$/,'');
  if(url.protocol!=='https:' || url.username || url.password || url.port) throw Error('Нужен публичный HTTPS-адрес.');
  if(host==='youtube.com'){
    const match=path.match(/^\/(@[\p{L}\p{M}\d._-]+|channel\/UC[\w-]{22})(?:\/(videos|shorts|featured))?$/u);
    if(match) return 'https://www.youtube.com/'+match[1]+(match[2]==='shorts'?'/shorts':'/videos');
  }
  if(host==='tiktok.com' && /^\/@[\w.-]+$/.test(path)) return 'https://www.tiktok.com'+path.toLowerCase();
  if(host==='instagram.com'){
    const match=path.match(/^\/([\w.]+)(?:\/reels)?$/);
    if(match && !/^(accounts|explore|stories|direct|reels?|p|about)$/i.test(match[1])) return 'https://www.instagram.com/'+match[1].toLowerCase()+'/reels/';
  }
  throw Error('Проверьте ссылку на профиль: '+raw);
}
export function rank(videos,previous,at){
  const median=values=>{
    const sorted=values.sort((a,b)=>a-b);
    const mid=Math.floor(sorted.length/2);
    return sorted.length%2 ? sorted[mid] : (sorted[mid]+sorted[mid-1])/2;
  };
  const observations={...previous};
  const hits=[];
  for(const video of videos){
    observations[video.url]={...video,firstSeen:previous[video.url]?.firstSeen||at,lastSeen:at};
  }
  for(const video of videos){
    const peers=Object.values(observations).filter(v=>v.url!==video.url && v.format===video.format && Date.parse(at)-Date.parse(v.lastSeen)<=30*86400000);
    if(peers.length<5) continue;
    const base=median(peers.map(v=>v.views));
    if(base>0 && video.views>=5*base) hits.push({...observations[video.url],base,ratio:video.views/base,peers:peers.length});
  }
  return {observations,hits:hits.sort((a,b)=>b.views-a.views)};
}
