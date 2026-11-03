const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {JSDOM}=require("jsdom"),root=path.resolve(__dirname,"..");
const realRows=JSON.parse(fs.readFileSync(path.join(root,"camping-search-rank-all.json"),"utf8"));
async function openApp({rows=realRows,hash="",stored="[]",mobile=false,tableFailure=false}={}){
 const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
 const dom=new JSDOM(html,{url:"https://kimyounil1.github.io/camping-search/"+hash,runScripts:"outside-only",pretendToBeVisual:true});
 const w=dom.window,errors=[],calls=[];
 w.addEventListener("error",e=>errors.push(e.error));
 w.matchMedia=()=>({matches:mobile,addEventListener(){},removeEventListener(){}});
 w.HTMLElement.prototype.scrollIntoView=function(){};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 w.AbortController=AbortController;
 w.localStorage.setItem("camping-search-saved-v1",stored);
 w.fetch=async(url,options)=>{
  const text=String(url);
  if(text.includes("camping-search-rank-all.json"))return {ok:true,json:async()=>JSON.parse(JSON.stringify(rows))};
  if(text.includes("/table/v1/")){
   calls.push(text);
   if(tableFailure&&calls.length===1)return {ok:false};
   const coords=text.split("/driving/")[1].split("?")[0].split(";");
   return {ok:true,json:async()=>({code:"Ok",durations:[coords.map((_,i)=>i===0?0:1800+i)],distances:[coords.map((_,i)=>i*1000)]})};
  }
  throw new Error("Unexpected network: "+text);
 };
 const timer=w.setTimeout.bind(w);
 w.setTimeout=(fn,ms,...args)=>timer(fn,ms===350||ms===150?0:ms,...args);
 for(const file of ["camping-core.js","app.js","features.js"])require("node:vm").runInContext(fs.readFileSync(path.join(root,file),"utf8"),dom.getInternalVMContext());
 for(let i=0;i<100&&w.document.querySelector("#count").textContent.includes("목록을");i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(errors.length,0,errors.map(String).join("\n"));
 assert(!w.document.querySelector("#count").textContent.includes("못했습니다"),w.document.querySelector("#count").textContent);
 return {dom,w,d:w.document,calls,errors};
}
test("loads full data, token search and district filtering",{timeout:20000},async()=>{
 const {dom,w,d}=await openApp();try{
 assert.match(d.querySelector("#count").textContent,/3,780/);
 const q=d.querySelector("#q");q.value="가평 캠핑";q.dispatchEvent(new w.Event("input"));
 assert(!d.querySelector("#count").textContent.includes("0곳"));
 assert.match(w.location.hash,/q=/);
 q.value="";q.dispatchEvent(new w.Event("input"));
 const district=d.querySelector("#district-select");district.value="경기도 가평군";district.dispatchEvent(new w.Event("change"));
 assert.match(d.querySelector("#count").textContent,/271/);
 }finally{dom.window.close();}
});
test("save, restore favorites and compare up to four camps",{timeout:20000},async()=>{
 const app=await openApp();let stored;
 try{
 app.d.querySelector(".favorite-button").click();
 stored=app.w.localStorage.getItem("camping-search-saved-v1");assert.equal(JSON.parse(stored).length,1);
 for(let i=0;i<5;i++)app.d.querySelectorAll(".card-tools")[i].querySelectorAll("button")[1].click();
 assert.match(app.d.querySelector("#open-compare").textContent,/4\/4/);
 app.d.querySelector("#open-compare").click();
 assert.equal(app.d.querySelector("#compare-modal").open,true);
 assert.equal(app.d.querySelectorAll(".comparison-table thead th").length,5);
 app.d.querySelector("#saved-only").click();assert.match(app.d.querySelector("#count").textContent,/1곳/);
 }finally{app.dom.window.close();}
 const second=await openApp({stored});assert.match(second.d.querySelector("#saved-only").textContent,/1/);second.dom.window.close();
});
test("shared hash restores query, toilet filter, district and origin",{timeout:20000},async()=>{
 const params=new URLSearchParams({q:"가평 캠핑",estimate:"glamping",district:"경기도 가평군",origin:"37.5665,126.978",from:"서울",sort:"distance"});
 const {dom,d,w}=await openApp({hash:"#"+params.toString()});try{
 assert.equal(d.querySelector("#q").value,"가평 캠핑");
 assert(d.querySelector('[name="estimate"][value="glamping"]').checked);
 assert.equal(d.querySelector("#district-select").value,"경기도 가평군");
 assert.match(d.querySelector("#origin-label").textContent,/서울/);
 assert.equal(w.eval("sortMode"),"distance");
 }finally{dom.window.close();}
});
test("time calculation includes camps beyond popularity top 100",{timeout:20000},async()=>{
 const rows=Array.from({length:181},(_,i)=>({rank:i+1,name:"캠프"+i,region:"경기도 가평군",interest:1,lat:37.5+i*.001,lng:127,facility:{contentId:String(100000+i),types:["자동차야영장"],intro:""}}));
 const {dom,w,calls}=await openApp({rows,hash:"#origin=37.5%2C127&sort=time&max=60"});try{
 for(let i=0;i<200&&w.eval("travelState")!=="ready";i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(w.eval("travelState"),"ready");
 assert.equal(w.eval("travelTimes.size"),181);
 assert.equal(calls.length,3);
 assert(calls.every(u=>u.split("/driving/")[1].split("?")[0].split(";").length<=81));
 }finally{dom.window.close();}
});
test("mobile initializes and address search accepts an explicit result",{timeout:20000},async()=>{
 const {dom,w,d}=await openApp({mobile:true});try{
 w.naver={maps:{Service:{Status:{OK:"OK"},reverseGeocode(){},geocode(options,callback){callback("OK",{v2:{addresses:[{roadAddress:"서울 중구 세종대로 110",x:"126.978",y:"37.5665"}]}});}}}};
 d.querySelector("#origin-address").value="세종대로 110";
 d.querySelector("#origin-form").dispatchEvent(new w.Event("submit",{cancelable:true}));
 await new Promise(r=>setTimeout(r,80));
 assert.equal(d.querySelectorAll("#origin-search-results button").length,1);
 d.querySelector("#origin-search-results button").click();
 assert.match(d.querySelector("#origin-label").textContent,/세종대로/);
 }finally{dom.window.close();}
});

test("failed time batch retries without losing completed batches",{timeout:20000},async()=>{
 const rows=Array.from({length:121},(_,i)=>({rank:i+1,name:"캠프"+i,region:"경기도 가평군",interest:1,lat:37.5+i*.001,lng:127,facility:{contentId:String(100000+i),types:[]}}));
 const {dom,w,d,calls}=await openApp({rows,tableFailure:true,hash:"#origin=37.5%2C127&sort=time"});
 try{
 for(let i=0;i<300&&w.eval("travelState")!=="partial";i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(w.eval("travelState"),"partial");assert.equal(w.eval("travelTimes.size"),41);
 d.querySelector("#retry-travel").click();
 for(let i=0;i<200&&w.eval("travelState")!=="ready";i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(w.eval("travelTimes.size"),121);assert.equal(calls.length,3);
 }finally{dom.window.close();}
});
test("clearing shared state removes origin and skip link retains filters",{timeout:20000},async()=>{
 const {dom,w,d}=await openApp({hash:"#q=가평&origin=37.5%2C127&sort=distance"});
 try{
 const hash=w.location.hash;d.querySelector(".skip").click();assert.equal(w.location.hash,hash);
 w.history.replaceState(null,"",w.location.pathname);w.eval("restoreSearchState();render({immediate:true});");
 assert.equal(w.eval("origin"),null);assert.equal(d.querySelector("#q").value,"");
 }finally{dom.window.close();}
});
