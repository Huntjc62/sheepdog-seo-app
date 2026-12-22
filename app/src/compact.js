/* compacts OpenSEO audit + site map payloads into one snapshot doc */
function compactAudit(st,iss,pg,lh,siteMap){
  const path=u=>{try{const x=new URL(u);return x.pathname}catch(e){return u}};
  const S=st?.status||{};
  const fix={},ttl={};
  (iss?.issues||[]).forEach(i=>{fix[i.issueType]=i.howToFix||'';ttl[i.issueType]=i.title||i.issueType});
  return{
    id:'a_audit',at:Date.now(),auditId:S.id||iss?.meta?.auditId||'',done:S.completedAt||'',crawled:S.pagesCrawled??null,stop:S.crawlStop||'',
    link:iss?.meta?.url||st?.meta?.url||'',
    sum:(iss?.summary||[]).map(s=>({t:s.issueType,ti:s.title,s:s.severity,n:s.count})),
    fix,ttl,
    iss:(iss?.issues||[]).map(i=>({t:i.issueType,s:i.severity,u:path(i.url),d:i.details||null})),
    pages:(pg?.pages||[]).map(p=>({u:path(p.url),st:p.statusCode,t:p.title||'',md:p.metaDescription||'',h1:p.h1Count,w:p.wordCount,img:p.imagesTotal,alt:p.imagesMissingAlt,ms:p.responseTimeMs,idx:p.isIndexable,sm:p.inSitemap,lk:p.internalLinkCount})),
    lh:(lh?.results||[]).filter(r=>!r.error).map(r=>({u:path(r.url),dv:r.device,p:r.performanceScore,a:r.accessibilityScore,bp:r.bestPracticesScore,s:r.seoScore,lcp:r.lcpMs==null?null:Math.round(r.lcpMs),cls:r.cls==null?null:Math.round(r.cls*1000)/1000,ttfb:r.ttfbMs})),
    map:siteMap?(siteMap.urls||[]).map(u=>({u:path(u.url).replace(/([^/])$/,'$1/'),t:u.title||''})):undefined,
  };
}
if(typeof module!=='undefined')module.exports=compactAudit;
