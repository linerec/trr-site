'use strict';
const find = id => document.getElementById(id);
const shots = [
  ["gates","Manor gates","Lara at the open gates in the evening sun"],
  ["market","Market Square","Shoppers at Kingsmere market"],
  ["country","Country road","Driving along a tree-lined lane"],
  ["crossing","After sunset","Lights on a brick terrace at dusk"]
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
  find("manor").alt = "Croft Manor entrance · " + btn.textContent;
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
    link.href = "features.html#" + item.feature;
    link.className = "more";
    link.textContent = "See the scene →";
    p.append(" ",link);
  }
  find("entries").append(row);
}
find("entries").firstElementChild?.setAttribute("open","");
find("allVersions").textContent = "All " + latest.versions + " releases →";
find("allLogs").textContent = latest.records.toLocaleString("en-GB") + " public commits →";
find("latest").href = "history.html#releases&version=" + latest.version;
for(const [el,text] of [["small","Latest release  ·  " + latest.version],["h3",latest.title],["p",latest.summary],["strong","Release notes →"]]){
  const child = document.createElement(el);
  child.textContent = text;
  find("latest").append(child);
}
