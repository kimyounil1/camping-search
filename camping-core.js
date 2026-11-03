(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.CampingCore=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const compact=s=>String(s||"").toLowerCase().replace(/[\s·.,/()_-]+/gu,"");
const labels={tent:"텐트 개별화장실",glamping:"글램핑 내부화장실",caravan:"카라반 내부화장실",toilet:"개별화장실 문구",shower:"개별샤워실",estimate:"화장실 수 기준 추정",unknown:"화장실 미확인"};
function negated(text,at,len){
 const before=compact(text.slice(Math.max(0,at-15),at)),after=compact(text.slice(at+len,at+len+22));
 return /(?:공용|공동|관리동|남녀|남자|여자|어린이|아이들|유아)[^.!?]{0,6}$/u.test(before)||
 /^(?:은|는|이|가|을|를|의|도|시설|설치|이용|동반|출입|입장|할|수|가|하지|되지|제공|사용|다소|조금|매우|거의|일절|아예|전혀|많이)*?(?:없|불가|금지|부족|좁|적은|적어|않|미설치)/u.test(after);
}
function facilityInfo(f){
 const kinds=new Set(),evidence=[];
 if(f){
 for(const [kind,field] of [["glamping","glampInnerFclty"],["caravan","caravInnerFclty"]]){
  const tokens=String(f[field]||"").split(/[,·]/u).map(compact);
  if(tokens.includes("내부화장실")){kinds.add(kind);evidence.push({kind,text:"고캠핑 "+labels[kind],source:"category"});}
  if(tokens.includes("내부샤워실")){kinds.add("shower");evidence.push({kind:"shower",text:"고캠핑 "+(kind==="glamping"?"글램핑":"카라반")+" 내부샤워실",source:"category"});}
 }
 for(const text of ["lineIntro","featureNm","intro"].flatMap(k=>String(f[k]||"").split(/[.!?。\n]/u)).map(s=>s.trim()).filter(Boolean)){
  const c=compact(text);
  for(const m of c.matchAll(/(?:개별|개인|단독|전용|사이트마다|사이트별|각사이트)(?:적으로사용하는)?(?:화장실|욕실|샤워실|샤워장)/gu)){
   if(negated(c,m.index,m[0].length))continue;
   const room=/글램핑|카라반|객실|펜션|숙소|룸/u.test(c);
   const tent=!room&&/(?:오토캠핑|텐트|사이트마다|각사이트|전사이트|사이트별|사이트당|사이트옆|사이트에)/u.test(c);
   const kind=/샤워/u.test(m[0])?"shower":tent?"tent":room?(/카라반/u.test(c)?"caravan":/글램핑/u.test(c)?"glamping":"toilet"):"toilet";
   kinds.add(kind);evidence.push({kind,text,source:"text"});
  }
  for(const m of c.matchAll(/(?:카라반|글램핑|객실|숙소|텐트)(?:내부|실내|안)?(?:에는|마다|에)[^.!?]{0,70}화장실/gu)){
   if(/공용|공동|관리동|남녀|취사장|편의시설|수영장/u.test(m[0])||negated(c,m.index,m[0].length))continue;
   const kind=/카라반/u.test(m[0])?"caravan":/글램핑/u.test(m[0])?"glamping":"toilet";
   kinds.add(kind);evidence.push({kind,text,source:"text"});
  }
 }
 const toilet=[...kinds].some(k=>k!=="shower");
 if(!toilet&&Number(f.totalSites)>0&&Number(f.toiletCo)>=Number(f.totalSites)*0.8){
  kinds.add("estimate");evidence.push({kind:"estimate",text:"화장실 "+f.toiletCo+"개 / 사이트 "+f.totalSites+"면 (전용 여부 미확인)",source:"ratio"});
 }
 }
 if(![...kinds].some(k=>k!=="shower"))kinds.add("unknown");
 const list=[...kinds],main=list.find(k=>k!=="shower"&&k!=="unknown")||(list.includes("shower")?"shower":"unknown");
 return {kinds:list,evidence,label:labels[main],detail:[...new Set(evidence.map(e=>e.text))].join(" · "),basis:main==="estimate"?"ratio":evidence.some(e=>e.source==="category")?"category":main==="unknown"?"unknown":"text"};
}
function positiveExcerpt(f,phrases,chip){
 if(!f)return "";
 const allText=["lineIntro","featureNm","intro"].map(k=>compact(f[k])).join(".");
 if(chip==="그늘"&&/그늘.{0,8}(?:없|부족|적은|적어)/u.test(allText))return "";
 if(chip==="넓은간격"&&/간격.{0,8}(?:좁|협소)/u.test(allText))return "";
 if(chip==="애견동반"){
  const category=compact(f.animalCmgCl);
  if(/불가능|불가|금지/u.test(category))return "";
  if(category==="가능"||category.includes("소형견"))return "고캠핑 반려동물: "+f.animalCmgCl;
 }
 for(const key of ["lineIntro","featureNm","intro","sbrsCl","glampInnerFclty","caravInnerFclty"]){
 for(const text of String(f[key]||"").split(/[.!?。\n]/u)){
 const c=compact(text);
 for(const phrase of phrases){
 const p=compact(phrase);
 for(let at=c.indexOf(p);at>=0;at=c.indexOf(p,at+1)){
  const context=c.slice(at,at+38);
  if(negated(c,at,p.length))continue;
  if(chip==="애견동반"&&/불가|불가능|금지|않/u.test(context))continue;
  if(chip==="그늘"&&/그늘.{0,10}(?:없|부족|적은|적어)/u.test(context))continue;
  if(chip==="넓은간격"&&/간격.{0,10}(?:좁|협소)/u.test(c))continue;
  return text.trim().length>120?text.trim().slice(0,120)+"…":text.trim();
 }}}}
 return "";
}
function searchDocument(r){const f=r.facility||{};return compact([r.name,r.region,f.addr1,f.addr2,f.locationNote,(f.types||[]).join(" "),"캠핑 야영장",f.lineIntro,f.glampInnerFclty,f.caravInnerFclty,f.sbrsCl].filter(Boolean).join(" "));}
function matchesQuery(doc,q){const aliases={강원도:"강원",전라북도:"전북",충남:"충청남",충북:"충청북",경남:"경상남",경북:"경상북"};return String(q||"").trim().split(/\s+/u).filter(Boolean).every(t=>doc.includes(compact(aliases[t]||t)));}
function distanceKm(a,b){const r=Math.PI/180,dy=(a.lat-b.lat)*r,dx=(a.lng-b.lng)*r,h=Math.sin(dy/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dx/2)**2;return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));}
function validCoord(lat,lng){return lat!==null&&lng!==null&&lat!==""&&lng!==""&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lng))&&Number(lat)>=32&&Number(lat)<=39.5&&Number(lng)>=124&&Number(lng)<=132.5;}
function rowId(r){const id=r.facility&&r.facility.contentId;return id?"gc:"+id+":"+compact(r.region):"name:"+compact(r.name)+":"+compact(r.region);}
return {compact,labels,facilityInfo,positiveExcerpt,searchDocument,matchesQuery,distanceKm,validCoord,rowId};
});
