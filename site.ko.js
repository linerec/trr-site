'use strict';
const find = id => document.getElementById(id);
const shots = [
  ["gates","저택 정문","석양 아래 열린 저택 정문 앞의 라라"],
  ["market","시장 광장","사람들로 붐비는 킹스미어의 시장"],
  ["country","교외의 길","가로수 길을 지나는 자동차"],
  ["crossing","해가 진 거리","벽돌 건물에 불빛이 비치는 저녁 거리"]
];
let selected = 0;
function advance(offset) {
  selected = (selected + offset + shots.length) % shots.length;
  const [file, place, alt] = shots[selected];
  find("heroPhoto").src = "images/" + file + ".webp";
  find("heroPhoto").alt = alt;
  find("caption").textContent = place;
  find("current").textContent = String(selected+1).padStart(2,"0");
}
find("prev").onclick = () => advance(-1);
find("next").onclick = () => advance(1);
const choices = document.querySelectorAll(".choice button");
choices.forEach(btn => btn.onclick = () => {
  for (const b of choices) b.setAttribute("aria-pressed", String(b === btn));
  find("manor").src = "images/" + btn.dataset.scene + ".webp";
  find("manor").alt = "크로프트 저택의 현관 · " + btn.textContent;
});
for (const item of notes) {
  const row = document.createElement("details");
  const sum = document.createElement("summary");
  for (const [tag, text] of [["time",item.date.replaceAll("-",".")],["small",item.tag],["strong",item.title]]){
    const el = document.createElement(tag);
    if (tag === "time") el.dateTime = item.date;
    el.textContent = text;
    sum.append(el);
  }
  const p = document.createElement("p");
  p.textContent = item.text;
  row.append(sum,p);
  if(item.feature){
    const link = document.createElement("a");
    link.href = "features.ko.html#" + item.feature;
    link.className = "more";
    link.textContent = "장면 보기 →";
    p.append(" ",link);
  }
  find("entries").append(row);
}
find("entries").firstElementChild?.setAttribute("open","");
find("allVersions").textContent = "배포 버전 " + latest.versions + "개 모두 보기 →";
find("allLogs").textContent = "작업 로그 " + latest.records.toLocaleString("ko-KR") + "건 →";
find("latest").href = "history.ko.html#releases&version=" + latest.version;
for(const [el,text] of [["small","최근 배포  ·  " + latest.version],["h3",latest.title],["p",latest.summary],["strong","변경 내역 보기 →"]]){
  const child = document.createElement(el);
  child.textContent = text;
  find("latest").append(child);
}
