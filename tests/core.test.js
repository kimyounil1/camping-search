const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const core=require("../camping-core.js");
test("shower only does not establish private toilets",()=>{
 const info=core.facilityInfo({glampInnerFclty:"침대,내부샤워실",totalSites:10,toiletCo:2});
 assert.deepEqual(info.kinds,["shower","unknown"]);
});
test("accommodation facilities do not imply tent site toilets",()=>{
 const info=core.facilityInfo({glampInnerFclty:"내부화장실",types:["자동차야영장","글램핑"]});
 assert(info.kinds.includes("glamping"));assert(!info.kinds.includes("tent"));
});
test("explicit tent site wording is distinguished",()=>{
 assert(core.facilityInfo({intro:"각 사이트마다 개별화장실을 제공합니다."}).kinds.includes("tent"));
});
test("shared and absent toilet wording is not confirmed",()=>{
 for(const intro of ["공용 개별화장실이 있습니다.","개별화장실은 없습니다.","관리동 남녀 화장실을 사용합니다.","사이트 간격이 넓어 프라이빗합니다."])
 assert.deepEqual(core.facilityInfo({intro}).kinds,["unknown"],intro);
});
test("toilet ratio stays an estimate",()=>assert.deepEqual(core.facilityInfo({toiletCo:8,totalSites:10}).kinds,["estimate"]));
test("official animal prohibition wins over wording",()=>{
 assert.equal(core.positiveExcerpt({animalCmgCl:"불가능",intro:"애견 동반 캠핑장입니다."},["애견","반려견"],"애견동반"),"");
});
test("negative animal wording is excluded without a category",()=>{
 assert.equal(core.positiveExcerpt({intro:"반려견은 동반 입장이 불가능하다."},["반려견"],"애견동반"),"");
 assert.equal(core.positiveExcerpt({intro:"반려동물 출입금지입니다."},["반려동물"],"애견동반"),"");
});
test("positive small dog category is kept",()=>assert.match(core.positiveExcerpt({animalCmgCl:"가능(소형견)"},["반려견"],"애견동반"),/소형견/));
test("shade shortage and narrow sites do not match positive chips",()=>{
 assert.equal(core.positiveExcerpt({intro:"그늘이 다소 부족한 점이 아쉽다."},["그늘"],"그늘"),"");
 assert.equal(core.positiveExcerpt({intro:"사이트 간격이 좁다."},["사이트간격"],"넓은간격"),"");
});
const rows=JSON.parse(fs.readFileSync(require.resolve("../camping-search-rank-all.json"),"utf8"));
test("multi-word and regional alias searches find real campsites",()=>{
 for(const query of ["가평 캠핑","강원 평창","충북 캠핑"]){
  assert(rows.some(r=>core.matchesQuery(core.searchDocument(r),query)),query);
 }
});
test("real explicit pet prohibition cannot appear as pet friendly",()=>{
 const row=rows.find(r=>r.name==="봉좌마을 캠핑장");
 assert.equal(core.positiveExcerpt(row.facility,["반려견","애견","반려동물"],"애견동반"),"");
});
test("coordinates and stable IDs are validated",()=>{
 assert(!core.validCoord(null,127));assert(!core.validCoord(0,0));assert(core.validCoord(37.5,127));
 assert.equal(core.rowId(rows[0]),core.rowId(JSON.parse(JSON.stringify(rows[0]))));
});
test("coordinate enrichment has provenance",()=>{
 const enriched=rows.filter(r=>r.coordinateSource);
 assert(enriched.length>=1100);
 assert(enriched.every(r=>core.validCoord(r.lat,r.lng)&&r.coordinateSource==="gocamping:"+r.facility.contentId));
});

test("negative intro overrides positive shade tagline",()=>{assert.equal(core.positiveExcerpt({lineIntro:"나무 그늘 가득",intro:"그늘이 부족해서 타프가 필요하다."},["그늘"],"그늘"),"");});
