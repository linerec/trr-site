"use strict";
(() => {
  const rides = {
    country:["저택을 나와 햇빛이 내리는 가로수 길을 달리는 자동차","정문을 지나 교회와 농장, 물레방앗간을 거쳐 도시로 향합니다. M을 눌러 경로를 확인하세요."],
    garage:["저택 차고의 클래식 자동차와 라라","차고에는 1935년식 엘더미어 식스가 기다립니다. 지붕이 열린 차를 타고 시골길로 나가 보세요."],
    bus:["시골길에서 라라 옆으로 다가오는 9번 이층 버스","저택과 역을 오가는 9번 버스입니다. 위층에 올라가면 늘 운전하던 길도 다른 높이에서 보입니다."]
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
    reveal.setAttribute("aria-valuetext","저녁 "+reveal.value+"%, 눈 "+(100-reveal.value)+"%");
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
