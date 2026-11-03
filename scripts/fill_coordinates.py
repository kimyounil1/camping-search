#!/usr/bin/env python3
"""Fill missing coordinates from each campsite's exact GoCamping ID page."""
import argparse,concurrent.futures,datetime,json,os,pathlib,re,urllib.request
BASE=pathlib.Path(__file__).resolve().parents[1]
def extract_coordinates(html):
    points=[]
    lat=re.search(r'var\s+lat\s*=\s*[\"\x27]([0-9.]+)',html)
    lng=re.search(r'var\s+lng\s*=\s*[\"\x27]([0-9.]+)',html)
    if lat and lng:
        lat,lng=float(lat[1]),float(lng[1])
        if 32<=lat<=39.5 and 124<=lng<=132.5:return lat,lng
    for pattern in [r'(?:naver|kakao|daum)\.maps\.LatLng\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\)',r'new\s+LatLng\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\)']:
        for lat,lng in re.findall(pattern,html,re.I):
            lat,lng=float(lat),float(lng)
            if 32<=lat<=39.5 and 124<=lng<=132.5:points.append((lat,lng))
    return points[-1] if points else None
def fetch_one(cid,cache):
    try:
        path=cache/(cid+".html")
        if path.exists():html=path.read_text(encoding="utf-8")
        else:
            req=urllib.request.Request("https://www.gocamping.or.kr/bsite/camp/info/read.do?c_no="+cid,headers={"User-Agent":"Mozilla/5.0 CampingSearch coordinate updater"})
            with urllib.request.urlopen(req,timeout=12) as r:html=r.read().decode("utf-8","replace")
            path.write_text(html,encoding="utf-8")
        return cid,extract_coordinates(html),None
    except Exception as e:return cid,None,type(e).__name__
def main():
    p=argparse.ArgumentParser();p.add_argument("--file",default=str(BASE/"camping-search-rank-all.json"));p.add_argument("--workers",type=int,default=3);p.add_argument("--limit",type=int,default=0);p.add_argument("--cache",default="/tmp/camping-search-coordinate-cache");args=p.parse_args()
    rows=json.load(open(args.file,encoding="utf-8"));tasks=sorted({str((r.get("facility") or {}).get("contentId")) for r in rows if (r.get("lat") is None or r.get("lng") is None) and str((r.get("facility") or {}).get("contentId") or "").isdigit()})
    if args.limit:tasks=tasks[:args.limit]
    cache=pathlib.Path(args.cache);cache.mkdir(parents=True,exist_ok=True);results={};failures={}
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1,min(4,args.workers))) as pool:
        for cid,point,error in pool.map(lambda cid:fetch_one(cid,cache),tasks):
            if point:results[cid]=point
            else:failures[cid]=error or "coordinates_not_published"
            if (len(results)+len(failures))%50==0:print("Checked",len(results)+len(failures),"/",len(tasks),"located",len(results),flush=True)
    count=0
    for row in rows:
        cid=str((row.get("facility") or {}).get("contentId"))
        if cid in results and (row.get("lat") is None or row.get("lng") is None):
            row["lat"],row["lng"]=results[cid];row["coordinateSource"]="gocamping:"+cid;row["coordinateUpdatedAt"]=datetime.date.today().isoformat();count+=1
    tmp=args.file+".tmp"
    with open(tmp,"w",encoding="utf-8") as f:json.dump(rows,f,ensure_ascii=False,indent=2);f.write("\n")
    os.replace(tmp,args.file)
    (BASE/"coordinate-update-report.json").write_text(json.dumps({"checked":len(tasks),"filledRows":count,"unresolved":failures},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"checked":len(tasks),"filledRows":count,"unresolved":len(failures)}),flush=True)
if __name__=="__main__":main()
