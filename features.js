"use strict";
const featureStorage="camping-search-saved-v1";
let savedIds=new Set(),compareIds=new Set(),savedOnly=false,restoringState=false;
try {const saved=JSON.parse(localStorage.getItem(featureStorage)||"[]");if(Array.isArray(saved))savedIds=new Set(saved.filter(v=>typeof v==="string"));}catch{}
function notice(text){const node=document.querySelector("#app-notice");node.textContent=text;node.hidden=!text;}
function persistSaved(){try{localStorage.setItem(featureStorage,JSON.stringify([...savedIds]));}catch{notice("현재 브라우저에서는 찜을 영구 저장할 수 없습니다. 이 화면에서는 유지됩니다.");}}
function appendCardTools(block,item){
 const tools=document.createElement("div");tools.className="card-tools";
 const favorite=document.createElement("button");favorite.type="button";favorite.className="favorite-button";
 favorite.textContent=savedIds.has(item.rowKey)?"♥ 찜함":"♡ 찜";
 favorite.setAttribute("aria-label",item.name+(savedIds.has(item.rowKey)?" 찜 해제":" 찜 저장"));
 favorite.setAttribute("aria-pressed",String(savedIds.has(item.rowKey)));
 favorite.addEventListener("click",event=>{event.stopPropagation();if(savedIds.has(item.rowKey))savedIds.delete(item.rowKey);else savedIds.add(item.rowKey);persistSaved();render({immediate:true});});
 const compare=document.createElement("button");compare.type="button";compare.textContent=compareIds.has(item.rowKey)?"✓ 비교":"＋ 비교";
 compare.setAttribute("aria-label",item.name+" 비교 선택");compare.setAttribute("aria-pressed",String(compareIds.has(item.rowKey)));
 compare.addEventListener("click",event=>{event.stopPropagation();if(compareIds.has(item.rowKey))compareIds.delete(item.rowKey);else if(compareIds.size<4)compareIds.add(item.rowKey);else{notice("비교는 최대 4곳까지 선택할 수 있습니다.");return;}render({immediate:true});});
 tools.append(favorite,compare);block.append(tools);
}
function fillDistricts(){
 const select=document.querySelector("#district-select"),previous=select.value,sidos=checkedValues(sidoChoices);
 const regions=[...new Set(groups.filter(g=>!sidos.length||g.places.some(p=>sidos.includes(p.sido))).flatMap(g=>g.regions))].sort((a,b)=>a.localeCompare(b,"ko"));
 select.replaceChildren(new Option("시군구 전체",""));
 regions.forEach(r=>select.append(new Option(shortRegion(r),r)));
 if(regions.includes(previous))select.value=previous;
}
function renderFeatureStatus(){
 const saved=document.querySelector("#saved-only");saved.textContent="♡ 찜한 곳 "+savedIds.size;saved.setAttribute("aria-pressed",String(savedOnly));
 const compare=document.querySelector("#open-compare");compare.textContent="비교 "+compareIds.size+"/4";compare.disabled=compareIds.size<2;
 const status=document.querySelector("#travel-status"),retry=document.querySelector("#retry-travel");
 const missing=groups.filter(g=>!g.coords.some(Boolean)).length;
 if(origin){
  const progress=travelState==="loading"?" · 주행시간 계산 "+travelProgress.done+"/"+travelProgress.total+"곳":travelState==="partial"?" · 일부 시간 조회 실패":travelState==="ready"?" · 주행시간 계산 완료":"";
  const limit=Number(document.querySelector("#max-travel").value);
  status.textContent=(sortMode==="distance"?"직선거리 기준":"주행시간은 실시간 교통 미반영")+progress+" · 좌표 미확인 "+missing+"곳 제외"+(limit?" · "+limit+"분 이내, 계산된 장소만 표시":"");
  status.hidden=false;
 }else{status.hidden=true;}
 retry.hidden=travelState!=="partial";
 document.querySelector("#max-travel").disabled=!origin;
}
function showComparison(){
 const content=document.querySelector("#compare-content");content.replaceChildren();
 const items=[...compareIds].map(id=>groups.find(g=>g.rowKey===id)).filter(Boolean);
 const wrap=document.createElement("div");wrap.className="compare-scroll";
 const table=document.createElement("table");table.className="comparison-table";
 const caption=document.createElement("caption");caption.textContent=items.length+"곳 시설·거리·리뷰 비교";table.append(caption);
 const header=document.createElement("tr");header.append(document.createElement("th"));
 items.forEach(item=>{
  const cell=document.createElement("th");cell.scope="col";cell.textContent=item.name+" ";
  const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label",item.name+" 비교에서 제외");
  remove.addEventListener("click",()=>{compareIds.delete(item.rowKey);showComparison();render({immediate:true});});cell.append(remove);header.append(cell);
 });const thead=document.createElement("thead");thead.append(header);table.append(thead);
 const tbody=document.createElement("tbody");
 const definitions=[
  ["지역",i=>i.region],
  ["주소",i=>i.regionFacilities[0]?.addr1||"주소 미확인"],
  ["숙박 유형",i=>i.types.join(" · ")||"미확인"],
  ["화장실·샤워실",i=>(i.regionFacilities[0]?.toilet?.kinds||["unknown"]).map(k=>CampingCore.labels[k]).join(" · ")],
  ["시설 근거",i=>i.regionFacilities[0]?.toilet?.detail||"정보 미확인"],
  ["반려동물",i=>i.regionFacilities[0]?.animalCmgCl||"미확인"],
  ["이동 시간",i=>origin?(travelText({rowKey:i.rowKey})||"계산 전 / 경로 미확인"):"출발지를 설정하세요"],
  ["직선거리",i=>origin&&i.coords[0]?CampingCore.distanceKm(origin,i.coords[0]).toFixed(1)+"km":"미확인"],
  ["네이버 리뷰",i=>i.naverReview?numberFormat.format(i.reviewTotal)+"개":"미확인"],
  ["리뷰 수집일",i=>i.naverReview?.updatedAt||"미확인"],
 ];
 definitions.forEach(([label,value])=>{const tr=document.createElement("tr"),th=document.createElement("th");th.scope="row";th.textContent=label;tr.append(th);items.forEach(i=>{const td=document.createElement("td");td.textContent=value(i);tr.append(td);});tbody.append(tr);});
 const links=document.createElement("tr"),th=document.createElement("th");th.scope="row";th.textContent="상세 정보";links.append(th);
 items.forEach(i=>{const td=document.createElement("td"),cid=i.regionFacilities[0]?.contentId;if(cid){const a=document.createElement("a");a.href=CAMP_PAGE+encodeURIComponent(cid);a.target="_blank";a.rel="noopener noreferrer";a.textContent="고캠핑 ↗";td.append(a);}links.append(td);});tbody.append(links);
 table.append(tbody);wrap.append(table);content.append(wrap);
}
function writeSearchState(){
 if(restoringState)return;
 const params=new URLSearchParams();if(queryEl.value.trim())params.set("q",queryEl.value.trim());
 for(const input of form.querySelectorAll('input[type="checkbox"]:checked'))params.append(input.name,input.value);
 const district=document.querySelector("#district-select").value;if(district)params.set("district",district);
 if(sortMode!=="interest")params.set("sort",sortMode);
 const minutes=document.querySelector("#max-travel").value;if(minutes)params.set("max",minutes);
 if(origin){params.set("origin",origin.lat.toFixed(6)+","+origin.lng.toFixed(6));params.set("from",origin.label);}
 const hash=params.toString();const next=location.pathname+location.search+(hash?"#"+hash:"");
 if(next!==location.pathname+location.search+location.hash)history.replaceState(null,"",next);
}
function restoreSearchState(){
 restoringState=true;
 try{
 const params=new URLSearchParams(location.hash.slice(1));
 savedOnly=false;
 queryEl.value=(params.get("q")||"").slice(0,200);
 for(const input of form.querySelectorAll('input[type="checkbox"]'))input.checked=params.getAll(input.name).includes(input.value);
 // Old shared toilet values were estimates, never confirmation of common toilets.
 if(params.getAll("estimate").includes("yes"))form.querySelector('[name="estimate"][value="estimate"]').checked=true;
 fillDistricts();const district=params.get("district");if([...document.querySelector("#district-select").options].some(o=>o.value===district))document.querySelector("#district-select").value=district;
 const xy=(params.get("origin")||"").split(",");
 if(xy.length===2&&CampingCore.validCoord(xy[0],xy[1])){
  setOrigin(Number(xy[0]),Number(xy[1]));originToken+=1;origin.label=(params.get("from")||"선택한 지점").slice(0,150);updateOriginUi();
 }
 else if(origin){clearOrigin();}
 const mode=params.get("sort");sortMode=["interest","review","time","distance"].includes(mode)&&(!["time","distance"].includes(mode)||origin)?mode:"interest";
 const max=params.get("max");document.querySelector("#max-travel").value=["60","120","180"].includes(max)&&origin?max:"";
 }finally{restoringState=false;}
}
document.querySelector("#district-select").addEventListener("change",()=>{page=1;render({immediate:true});});
form.addEventListener("change",event=>{if(event.target.name==="sido"){fillDistricts();page=1;render({immediate:true});}});
document.querySelector("#saved-only").addEventListener("click",()=>{savedOnly=!savedOnly;page=1;render({immediate:true});});
document.querySelector("#open-compare").addEventListener("click",()=>{showComparison();document.querySelector("#compare-modal").showModal();});
document.querySelector("#clear-comparison").addEventListener("click",()=>{compareIds.clear();document.querySelector("#compare-modal").close();render({immediate:true});});
document.querySelector("#choose-origin").addEventListener("click",()=>document.querySelector("#origin-modal").showModal());
document.querySelector("#max-travel").addEventListener("change",()=>{page=1;render({immediate:true});});
document.querySelector("#retry-travel").addEventListener("click",()=>{travelSignature="";render({immediate:true});});
document.querySelectorAll("[data-close-dialog]").forEach(button=>button.addEventListener("click",()=>document.getElementById(button.dataset.closeDialog).close()));
document.querySelector("#share-search").addEventListener("click",async()=>{
 writeSearchState();
 try{await navigator.clipboard.writeText(location.href);notice("검색 조건 링크를 복사했습니다.");}
 catch{const input=document.querySelector("#share-url");input.value=location.href;document.querySelector("#share-modal").showModal();input.select();}
});
let geocodeRequest=0;
document.querySelector("#origin-form").addEventListener("submit",async event=>{
 event.preventDefault();const query=document.querySelector("#origin-address").value.trim();if(!query)return;
 const token=++geocodeRequest,status=document.querySelector("#origin-search-status"),list=document.querySelector("#origin-search-results"),button=event.submitter;
 status.textContent="주소를 찾는 중입니다.";list.replaceChildren();if(button)button.disabled=true;
 try{
  if(!await loadGeocoder()||typeof window.naver?.maps?.Service?.geocode!=="function")throw new Error("지도 주소 검색을 사용할 수 없습니다. 지도에서 출발지를 선택하세요.");
  const items=await new Promise((resolve,reject)=>{
   const timeout=window.setTimeout(()=>reject(new Error("주소 검색이 지연되고 있습니다. 잠시 후 다시 시도하세요.")),10000);
   window.naver.maps.Service.geocode({query},(code,response)=>{
    window.clearTimeout(timeout);
    if(code!==window.naver.maps.Service.Status.OK){reject(new Error("주소 검색에 실패했습니다. 도로명 또는 지번 주소로 다시 검색하세요."));return;}
    resolve(response?.v2?.addresses||[]);
   });
  });
  if(token!==geocodeRequest)return;
  const valid=items.filter(i=>CampingCore.validCoord(i.y,i.x));
  status.textContent=valid.length?"출발지로 사용할 주소를 선택하세요.":"일치하는 주소가 없습니다.";
  valid.slice(0,5).forEach(item=>{
   const li=document.createElement("li"),pick=document.createElement("button");pick.type="button";pick.textContent=item.roadAddress||item.jibunAddress;
   pick.addEventListener("click",()=>{setOrigin(Number(item.y),Number(item.x));originToken+=1;origin.label=item.roadAddress||item.jibunAddress;updateOriginUi();writeSearchState();document.querySelector("#origin-modal").close();render({immediate:true});});
   li.append(pick);list.append(li);
  });
 }catch(error){if(token===geocodeRequest)status.textContent=error.message;}
 finally{if(button)button.disabled=false;}
});
document.querySelector(".skip").addEventListener("click",event=>{event.preventDefault();queryEl.focus();});
window.addEventListener("hashchange",()=>{restoreSearchState();page=1;render({immediate:true});});
window.addEventListener("storage",event=>{if(event.key===featureStorage){try{const value=JSON.parse(event.newValue||"[]");savedIds=new Set(Array.isArray(value)?value:[]);render({immediate:true});}catch{}}});
if(typeof ResizeObserver==="function"){
 const headerObserver=new ResizeObserver(entries=>{document.documentElement.style.setProperty("--header-height",Math.ceil(entries[0].target.getBoundingClientRect().height)+"px");});
 headerObserver.observe(document.querySelector(".mast"));
}
init();
