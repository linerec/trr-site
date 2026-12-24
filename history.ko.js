"use strict";
(() => {
  const {releases, logs, journal, drafts} = window.TRR_HISTORY;
  const find = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const link = (label, url, cls) => {
    const a = el("a", label, cls);
    a.href = url;
    return a;
  };
  const count = n => n.toLocaleString("ko-KR");
  const format = s => s.replaceAll("-",".");
  const names = {next:"미배포"};
  const views = Array.from(document.querySelectorAll("[data-view]"));
  const pageSize = 25;
  const byDate = (a,b) => a.date.localeCompare(b.date);
  const sortedLogs = [...logs].sort((a,b) => byDate(b,a) || b.time-a.time);
  const terms = {
    그래픽:"graphics|render|shader|screen|lighting", 조명:"light|shadow", 날씨:"weather|sky|rain|snow|cloud",
    지도:"map|minimap", 카메라:"camera|field of view|fov", 움직임:"movement|motion|animation",
    차량:"vehicle|car|taxi|drive|driver|driving|traffic|motorbike", 자동차:"vehicle|car|taxi|driving",
    오토바이:"motorbike|motorcycle", 자전거:"bicycle|bike", 버스:"bus", 라디오:"radio|wireless",
    전투:"combat|fight|hit|shot|aim", 주민:"people|resident|citizen|crowd|pedestrian|npc",
    대화:"dialogue|talk|conversation|speech", 소리:"audio|sound|foley|footstep", 음악:"music",
    저택:"manor|house|home", 도시:"city|town|kingsmere", 킹스미어:"kingsmere",
    전화:"telephone|phone|call", 연출:"film|cinematic|cutscene|scene", 무기:"weapon|gun|pistol",
    최적화:"performance|optimi|faster|fps", 저장:"save|load", 설치:"install|setup", 조준:"aim|crosshair",
    조명탄:"flare", 물리:"physics|collision", 바다:"sea|ocean", 만리장성:"great wall"
  };
  const searchable = s => s.toLowerCase().replace(/\s+/g," ");
  const idx = new Map();
  for(const row of logs)idx.set(row,searchable([names[row.group],row.group,row.id,row.date,row.title,row.body].join(" ")));
  for(const row of releases)idx.set(row,searchable([row.version,row.date,row.title,row.summary,row.commit,...row.changes,...(row.labels||[])].join(" ")));
  const totalChanges = releases.reduce((n,v)=>n+v.changes.length,0);
  find("intro").textContent = releases.at(-1).version + "부터 " + releases[0].version + "까지  ·  배포 " + releases.length + "회  ·  변경 사항 " + totalChanges + "건";
  views[0].querySelector("span").textContent = releases.length;
  views[1].querySelector("span").textContent = count(logs.length);
  let view, page, q, version, order;
  const hash = (dest, params={}) => {
    const tail = new URLSearchParams(Object.entries(params).filter(([,v]) => v && v !== "new")).toString();
    return "#" + dest + (tail ? "&"+tail : "");
  };
  function changeList(row, expand) {
    const details = el("details", null, "changes");
    details.open = expand;
    const heading = el("summary","변경 사항 " + row.changes.length + "건");
    details.append(heading);
    const list = el("ol");
    row.changes.forEach((change,i) => {
      const entry = el("li");
      const original = el("p",change);
      original.lang = "en";
      if(row.labels?.[i]){
        const translated = el("details");
        translated.open = !!q && searchable(change).includes(q.toLowerCase());
        translated.append(el("summary",row.labels[i]), original);
        entry.append(translated);
      } else entry.append(original);
      list.append(entry);
    });
    details.append(list);
    return details;
  }
  function releaseRow(v) {
    const row = el("article",null,"release");
    const meta = el("div", null, "meta");
    meta.append(link(v.version,hash("releases",{version:v.version})));
    if(v.date) meta.append(el("span",format(v.date)+" 배포"));
    else meta.append(el("span",v.sourceDay ? format(v.sourceDay)+" 소스 기준" : "첫 공개판"));
    if(v.commit)meta.append(el("code",v.commit.slice(0,8)));
    const main = el("div");
    main.append(el("h2",v.title),el("p",v.summary));
    const info = el("div",null,"detailbar");
    if(v.count)info.append(link("작업 로그 "+v.count+"건 →",hash("logs",{version:v.version})));
    for(const note of journal.filter(n=>n.version===v.version))main.append(el("h3",note.title),el("p",note.text));
    main.append(info,changeList(v,Boolean(version||q)));
    row.append(meta,main);
    return row;
  }
  function logRow(v) {
    const row = el("details",null,"log");
    const summary = el("summary");
    summary.append(el("span",format(v.date)),el("small",names[v.group] || v.group),el("strong",v.title),el("code",v.id.slice(0,8)));
    const body = el("div");
    if(v.body)body.append(el("p",v.body));
    body.append(link(v.id.slice(0,12),hash("logs",{q:v.id})));
    if(!names[v.group])body.append(link("배포 기록 →",hash("releases",{version:v.group})));
    if(v.public)body.append(link("GitHub ↗","https://github.com/linerec/tr1-remastered-remastered/commit/"+v.id));
    row.append(summary,body);
    if(q && v.id.startsWith(q.toLowerCase()))row.open = true;
    return row;
  }
  function development(rows) {
    const onlyDrafts = journal.filter(n=>!n.version);
    find("total").textContent = "배포 전 작업입니다. 실제 배포판의 내용은 달라질 수 있습니다.";
    find("switch").href = hash("logs",{version:"next"});
    find("switch").textContent = "미배포 로그 →";
    for(const note of onlyDrafts){
      const row = el("article",null,"release");
      const meta = el("div",null,"meta");
      meta.append(el("small",note.tag),el("span",format(note.date)));
      const main = el("div");
      main.append(el("h2",note.title),el("p",note.text));
      if(note.feature)main.append(link("게임 장면 보기 →","features.ko.html#"+note.feature,"trail"));
      row.append(meta,main);
      rows.append(row);
    }
    for(const draft of drafts){
      const row = el("article",null,"release");
      const meta = el("div",null,"meta");
      meta.append(el("small","개발판"),el("span",draft.version));
      const main = el("div");
      main.append(el("h2","다음 버전의 변경 기록"),changeList(draft,false));
      row.append(meta,main);
      rows.append(row);
    }
    if(!rows.children.length)rows.append(el("p","새 작업 노트를 준비하고 있습니다."));
  }
  function paint() {
    const isLog = view==="logs", isDraft=view==="development";
    const rows = find("rows"), pager = find("pager"), other = find("switch");
    rows.replaceChildren();
    pager.replaceChildren();
    document.querySelector(".filters").hidden = isDraft;
    if(isDraft)return development(rows);
    const phrases = q.toLowerCase().split(/\s+/).filter(Boolean).map(t=>[t,...(Object.hasOwn(terms,t)?terms[t].split("|"):[])]);
    const matches = row => phrases.every(group => group.some(t=>idx.get(row).includes(t)));
    const filtered = (isLog?sortedLogs:releases).filter(row => (!version||(isLog?row.group:row.version)===version) && matches(row));
    if(order==="old") filtered.reverse();
    const pages = isLog ? Math.ceil(filtered.length/pageSize) : 1;
    page = Math.max(1,Math.min(page,pages));
    const start = (page-1)*pageSize;
    find("total").textContent = (isLog?"작업 로그 ":"배포 버전 ")+count(filtered.length)+(isLog?"건":"개") +
      (pages>1 ? "  ·  "+page+" / "+pages+" 페이지" : "");
    other.href = hash(isLog?"releases":"logs",{q,version:names[version]?"":version,order});
    other.textContent = isLog ? "배포 이력에서 보기 →" : "작업 로그에서 보기 →";
    const part = isLog?filtered.slice(start,start+pageSize):filtered;
    for(const row of part)rows.append(isLog ? logRow(row) : releaseRow(row));
    if(!part.length)rows.append(el("p","결과가 없습니다. 검색어나 버전 범위를 바꿔 보세요.","empty"));
    if(pages>1){
      const button = (i,label) => {
        const a=link(label || String(i),hash("logs",{version,q,order,page:i}));
        a.setAttribute("aria-label",i+"페이지");
        if(i===page)a.setAttribute("aria-current","page");
        pager.append(a);
      };
      if(page>1)button(page-1,"←");
      for(let i=1;i<=pages;i++){
        if(i===1 || i===pages || Math.abs(page-i)<=1)button(i);
        else if(Math.abs(page-i)===2)pager.append(el("span","…"));
      }
      if(page<pages)button(page+1,"→");
    }
  }
  function readLocation() {
    const [from,...rest] = location.hash.slice(1).split("&");
    const params = new URLSearchParams(rest.join("&"));
    view = views.some(a=>a.dataset.view===from)?from:"releases";
    for(const a of views) {
      if(a.dataset.view===view)a.setAttribute("aria-current","page");
      else a.removeAttribute("aria-current");
    }
    const selector=find("version");
    selector.replaceChildren(new Option("전체 버전",""));
    if(view==="logs")for(const [key,label] of Object.entries(names))selector.add(new Option(label,key));
    for(const v of releases)if(view!=="logs" || v.count)selector.add(new Option(v.version,v.version));
    selector.value=params.get("version") || "";
    if(selector.selectedIndex===-1)selector.selectedIndex=0;
    version=selector.value;
    order=find("order").value=params.get("order")==="old"?"old":"new";
    q=find("query").value=(params.get("q")||"").slice(0,120);
    page=parseInt(params.get("page"),10)||1;
    paint();
  }
  function filter() {
    q=find("query").value.trim();
    version=find("version").value;
    order=find("order").value;
    page=1;
    history.replaceState(null,"",hash(view,{q,version,order}));
    paint();
  }
  const form = document.querySelector(".filters");
  form.onsubmit=e=>{e.preventDefault();filter()};
  form.onreset=e=>{
    e.preventDefault();
    find("version").value=find("query").value="";
    find("order").value="new";
    filter();
  };
  find("query").oninput=filter;
  find("order").onchange=filter;
  find("version").onchange=filter;
  window.addEventListener("hashchange",()=>{
    readLocation();
    if(location.hash==="#top" || location.hash==="#content")return;
    if(window.scrollY>document.querySelector(".mast").offsetHeight)document.querySelector(".sections").scrollIntoView();
  });
  readLocation();
})();
