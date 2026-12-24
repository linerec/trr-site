// Each edition uses the same scene ids and anchors. The key survives a language switch.
(() => {
  const ko = document.documentElement.lang === "ko";
  const entries = [
    ["people","crowd","town",false,
      ["People","What did the neighbours see?","Shoppers crossing Market Square",
       "Every resident has a home and a timetable. Come back after work to find a different crowd.",
       "A witness can recognise Lara. Someone a street away may only have heard the shot.",
       "News travels through acquaintances. Meet someone at the docks who already knows your name."],
      ["주민","옆집 사람은 뭘 봤을까?","시장 광장에서 오가는 주민들",
       "주민마다 집과 일정이 있습니다. 퇴근 무렵 같은 골목으로 돌아가 보세요. 얼굴들이 달라집니다.",
       "직접 본 사람은 라라를 알아봅니다. 한 블록 너머의 사람은 총성만 들었을 수도 있죠.",
       "아는 사람을 거쳐 소문이 돕니다. 처음 만난 부두 사람이 이미 라라의 이름을 알고 있을 수도 있습니다."]],
    ["motoring","garage","driving",true,
      ["Motoring","The keys are in the garage","Lara in the garage beside a classic car",
       "Slide behind the wheel of a 1935 Eldermere Six and take the long way to the coast.",
       "Prefer two wheels? Take the motorbike down to the church and the beach.",
       "Pick up a taxi fare and let a passenger choose your next destination."],
      ["차량","차고에 열쇠가 있습니다","차고의 클래식 자동차와 라라",
       "1935년식 엘더미어 식스를 타고 해안까지 돌아가는 길을 골라 보세요.",
       "두 바퀴가 좋다면 오토바이로 교회를 거쳐 해변까지 달려 보세요.",
       "택시로 손님을 태우면 이번에는 승객이 다음 목적지를 정합니다."]],
    ["cinema","book","telephone",false,
      ["Cinema","Before the first word","An open book resting on Lara’s face in the study",
       "A ringing telephone interrupts a nap. Watch the entire walk from the sofa to the receiver.",
       "The book has two covers and five groups of pages. They fold under their own weight.",
       "The same study lights fall on Lara and on the props she handles as the camera moves."],
      ["시네마틱","첫마디를 하기 전까지","서재에서 얼굴 위에 펼친 책을 얹은 모습",
       "낮잠을 깨우는 전화벨. 소파에서 일어나 수화기를 들 때까지 걸음을 따라가 보세요.",
       "책의 두 표지와 다섯 묶음의 종이가 각자의 무게로 접힙니다.",
       "카메라가 움직일 때 서재의 조명이 라라와 손에 쥔 소품에 함께 닿습니다."]],
    ["transit","bus","driving",false,
      ["Public transport","The view from upstairs","A red double-decker approaches on a country road",
       "Wait by the estate for the number 9. The bus runs to Kingsmere Central.",
       "Choose a seat upstairs and look down on the roads you normally drive.",
       "At the station, the departure board and the announcements follow the trains’ timetable."],
      ["대중교통","이층에서 내려다보는 길","시골길을 달려오는 이층 버스",
       "저택 앞에서 9번을 기다리세요. 킹스미어 중앙역까지 갑니다.",
       "위층에 자리를 잡으면 늘 운전하던 길이 발아래 펼쳐집니다.",
       "정거장에선 전광판과 안내 방송이 실제 열차 시간표에 맞춰 움직입니다."]],
    ["weather","rain","seasons",false,
      ["Light & weather","Just after the rain","Rain at the manor entrance",
       "Headlights catch on wet tarmac. Follow the red glow of the tail lights into town.",
       "Watch the same stone steps change from evening gold to snow white.",
       "Step under a roof and hear the rain retreat while the street stays wet."],
      ["빛과 날씨","비가 갠 직후","비 내리는 저택 현관",
       "젖은 아스팔트 위로 전조등이 번집니다. 붉은 후미등을 따라 도심으로 가 보세요.",
       "저녁빛에 물든 같은 돌계단 위로 하얀 눈이 내려앉습니다.",
       "처마 밑에 서면 거리엔 여전히 비가 내려도 귓가의 빗소리는 작아집니다."]],
    ["sound","radio","driving",false,
      ["Sound","Leave the radio on","The radio on a drive through Kingsmere",
       "Turn on the car radio and the background score fades. Step out and it returns.",
       "Stone, timber and loose gravel each have their own recorded footfalls.",
       "Listen for the latch, the bell and the receiver. The manor has a vocabulary of small sounds."],
      ["사운드","라디오를 그냥 켜 둬요","차량 라디오가 있는 게임 장면",
       "라디오를 켜면 배경음악이 잦아듭니다. 차에서 내리면 다시 이어집니다.",
       "돌바닥과 나무, 자갈을 밟을 때마다 실제 녹음한 발소리가 달라집니다.",
       "빗장과 전화벨, 수화기를 내려놓는 소리까지 저택 안의 작은 소리도 들어 보세요."]],
    ["controls","mountain","release",true,
      ["Controls","Take the shot yourself","Lara facing the carved mountain gate",
       "Switch to Modern Camera and draw a weapon. The view moves over Lara’s shoulder for manual aim.",
       "Hold the middle mouse button to pause and choose a weapon or medipack from the wheel.",
       "Strike a flare with F. Press again to drop it and leave a pool of light behind."],
      ["조작과 전투","내 손으로 겨누는 조준점","산길 끝의 문을 마주한 라라",
       "모던 카메라에서 무기를 꺼내면 시점이 어깨 너머로 옮겨갑니다. 조준점을 직접 움직여 보세요.",
       "마우스 가운데 버튼을 누르고 있으면 시간이 멈춥니다. 원형 메뉴에서 무기와 구급약을 고르세요.",
       "F를 눌러 조명탄을 켜고 한 번 더 눌러 바닥에 내려놓으세요. 지나온 길에 빛이 남습니다."]],
    ["exploration","ridge","pass",false,
      ["Exploration","One more bend in the path","Looking down into the snow-covered pass",
       "Go beyond the front gates. Follow the country road past a watermill, farms and a church.",
       "Press M to retrace your steps on the map as it fills in with explored terrain.",
       "Finish TR1 and enable the link to walk from the estate into TR2’s Great Wall valley."],
      ["탐험","모퉁이를 하나만 더 돌면","눈 덮인 고갯길 아래로 펼쳐지는 계곡",
       "정문 너머 시골길을 따라가면 물레방앗간과 농장, 교회가 나옵니다.",
       "새로운 곳에 갈 때마다 지도가 채워집니다. M을 눌러 지나온 길을 되짚어 보세요.",
       "TR1을 마치고 연결 옵션을 켜면 저택에서 TR2 만리장성의 첫 계곡까지 걸어갈 수 있습니다."]]
  ];
  const box = document.getElementById('guide');
  const element = (type, cls, value) => {
    const el = document.createElement(type);
    if(cls) el.className = cls;
    if(value) el.textContent = value;
    return el;
  };
  const head = element('div','kicker','FIELD GUIDE     /     08   ×   03');
  const title = element('h2','',ko?'라라의 하루를 바꾸는 것들':'A different day at the manor');
  const grid = element('div','field');
  const options = element('div','categories');
  options.setAttribute('role','group');
  options.setAttribute('aria-label',ko?'기능 분류':'Feature categories');
  const panel = element('div','plate');
  const zoom = element('button','zoom');
  zoom.dataset.photo = 'field-image';
  zoom.setAttribute('aria-label',ko?'게임 화면 확대':'Enlarge gameplay image');
  const image = element('img');
  image.id = zoom.dataset.photo;
  image.loading = 'lazy';
  zoom.append(image);
  const caption = element('div','field-caption');
  const tag = element('span','edition');
  const name = element('h3');
  const facts = element('ul');
  const link = element('a','trail');
  caption.setAttribute('aria-live','polite');
  caption.append(tag,name,facts,link);
  panel.append(zoom,caption);
  grid.append(options,panel);
  box.append(head,title,grid);
  const choices = entries.map((record,i) => {
    const btn = element('button');
    btn.dataset.feature=record[0];
    btn.append(element('small','',String(i+1).padStart(2,'0')),element('span','',record[ko?5:4][0]));
    btn.onclick = () => {
      history.replaceState(null,'','#guide-'+record[0]);
      draw(i);
    };
    options.append(btn);
    return btn;
  });
  function draw(i) {
    const row = entries[i];
    choices.forEach((btn,j) => btn.setAttribute('aria-pressed',String(i===j)));
    const [,heading,alt,...list] = row[ko?5:4];
    image.src='images/'+row[1]+'.webp';
    image.alt=alt;
    name.textContent=heading;
    tag.textContent = row[3] ? (ko?'3.0.0에서 플레이 가능':'Playable in 3.0.0') : (ko?'개발판 미리 보기':'Development preview');
    facts.replaceChildren(...list.map(text=>element('li','',text)));
    link.href=row[2]==='release'?(ko?'history.ko.html':'history.html')+'#releases':'#'+row[2];
    link.textContent=row[2]==='release'?(ko?'기능별 변경 내역 →':'See the release notes →'):(ko?'장면 보기 ↓':'See the scene ↓');
  }
  function fromHash(){
    const i = entries.findIndex(r=>'#guide-'+r[0]===location.hash);
    draw(Math.max(i,0));
    if(i>=0) box.scrollIntoView();
  }
  fromHash();
  addEventListener('hashchange',()=>{if(location.hash.startsWith('#guide-'))fromHash();});
})();
