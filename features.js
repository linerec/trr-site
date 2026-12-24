"use strict";
(() => {
  const rides = {
    country:["A car on the tree-lined road out of the estate","The road into town passes a church, farms and a watermill. Press M to check the route."],
    garage:["Lara with a vintage car in the garage","Your 1935 Eldermere Six is waiting in the garage. Take it out for an open-top drive through the countryside."],
    bus:["The number 9 double-decker approaching Lara","The number 9 runs between the estate and the station. Head upstairs for a different view of a familiar drive."]
  };
  const choices = document.querySelectorAll("[data-ride]");
  const image = document.getElementById("drivePic");
  const initial = document.getElementById("rideText").cloneNode(true);
  for(const b of choices)b.onclick = () => {
    for(const other of choices)other.setAttribute("aria-pressed",String(b===other));
    const name = b.dataset.ride;
    image.src = "images/"+name+".webp";
    image.alt = rides[name][0];
    const caption = document.getElementById("rideText");
    if(name==="country")caption.replaceChildren(...initial.cloneNode(true).childNodes);
    else caption.textContent = rides[name][1];
  };
  const reveal = document.getElementById("reveal");
  reveal.oninput = () => {
    reveal.parentElement.style.setProperty("--split",reveal.value+"%");
    reveal.setAttribute("aria-valuetext","Evening "+reveal.value+"%, snow "+(100-reveal.value)+"%");
  };
  reveal.oninput();
  const viewer = document.getElementById("viewer");
  for(const btn of document.querySelectorAll("[data-photo]"))btn.onclick = () => {
    const img = document.getElementById(btn.dataset.photo);
    viewer.querySelector("img").src = img.src;
    viewer.querySelector("img").alt = viewer.querySelector("p").textContent = img.alt;
    viewer.showModal();
  };
  viewer.onclick = event => { if(event.target===viewer)viewer.close() };
})();
