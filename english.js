// Editorial translations are keyed by version. The English change lists
// and the original public commit messages come directly from the archive.
(() => {
  const versions = {
    '5.0.0':['Kingsmere, a city to play in','A seafront with real waves and tides, six underground stations, Beacon Hill and a cable car. Climb the roofs, swim the sea, walk through four seasons, with the camera closer to Lara.'],
    '4.2.1':['Lara’s Home is built again','On a newly installed copy Lara’s Home and Kingsmere were never built. Now they are built from your own games the first time you start.'],
    '4.2.0':['One button, no account','What you write with F2 goes out with one button and no account. Only the maker of TRR reads it, and neither your name nor your network address is kept.'],
    '4.1.1':['It waits until you are back','After F2 the game stands still while you send the page from your browser, and goes on when you return to its window.'],
    '4.1.0':['Always up to date, and listening','At every start TRR looks for a new version, fetches only what has changed and starts again. Press F2 in the game to send a problem or an idea on the spot.'],
    '4.0.0':['Kingsmere, a harbour city of 1997','The road from the manor now crosses the ridge to Kingsmere, where nine thousand residents live their own days and remember what Lara does.'],
    '3.0.0':['Building Lara’s Home on your PC','The expanded Home is assembled from your installed trilogy at first launch. Open the garage, take a taxi fare and meet the drivers on the road.'],
    '2.11.0-beta':['A changing sky and sea','Time and weather change the view from the coast. Press F11 to open the TRR menu.'],
    '2.10.0-beta':['The call that starts it all','A phone call in Lara’s room leads to a meeting at the inn, with English voices and subtitles in English and Korean.'],
    '2.9.0-beta':['The first streets of Westborough','Drive the streets of a new town to the west of the estate.'],
    '2.8.0-beta':['A motorbike outside the gates','Ride to the church and the beach. Listen for the bells as the sounds of the countryside change around you.'],
    '2.7.0-beta':['Through the pass to the Great Wall','The mountain tunnel opens onto the Great Wall valley. New climbing moves and longer views follow.'],
    '2.6.2-beta':['Where the sea meets the sky','The seabed extends past the shallows. Distant water and coastline fade into the horizon.'],
    '2.6.1-beta':['A progress display for shaders','See progress and estimated time remaining on every graphics card. Removes a square artefact around Lara.'],
    '2.6.0-beta':['Outside the gates','The optional Home expansion introduces a church and bell tower, a beach, a village and a snowy mountain pass.'],
    '2.5.1-beta':['A fix at the water’s edge','A hotfix for frozen frames and smearing when looking at water with graphics effects enabled.'],
    '2.5.0-beta':['Rock, snow and light','Cliffs gain depth, snow settles on surfaces and light slips through gaps. Includes new world and graphics settings.'],
    '2.4.0-beta':['Choose how to play','Start in Classic or TRR and adjust individual features and cheats in separate menus.'],
    '2.3.0-beta':['A map of where you’ve been','A minimap and a larger map on M reveal the places Lara has explored.'],
    '2.2.0-beta':['Time to choose your weapon','Hold the middle mouse button to pause the action. Point at a weapon or medipack and release to select it.'],
    '2.1.0-beta':['A flare in the dark','Press F to strike a flare, then again to drop it. It keeps burning on the floor.'],
    '2.0.0-beta':['The start of TRR','Manual aiming changes how enemies attack from outside the frame. Hit effects and headshots get a second pass.'],
    '1.0.1':['The source goes public','New names and settings for the Plasma Cannon retain previous settings and ammunition counts.'],
    '1.0.0':['Eighteen ways to play','The first release includes shoulder aiming, automatic grabs, a dash and a double jump. Press Home to choose your options.']
  };
  const entries = {
    "어깨 너머로 조준하기":["Camera", "Closer over the shoulder", "TRR starts with Modern Camera on for fresh installs and the recommended preset. Draw a weapon and the camera shifts to Lara’s shoulder. Existing preferences stay in place."],
    "비디오 두 개가 아직 돌아오지 않았다":["Special event", "Two tapes are overdue", "Victory Video has a recording of the night of 30 March 1997. Two customers never came back. Whoever wants it can turn that night into an outbreak, with a police response and a race from the Infirmary to Radio Kingsmere."],

    '잎은 스치고, 줄기 앞에서는 멈추도록':['World','Through the leaves, around the trunk','Trees, fences, beach huts and dock fittings now stop a direct run while gates stay open. A driver caught between lanes yields before taking a different turn from the car alongside.'],
    '책상 앞에서 멈추고, 모서리에서는 비켜 걷기':['Physics','Around the corner of a desk','The study desk, hall telephone table, boot bench and coats now have solid outlines. The hall table is visible in Classic view too.'],
    '책이 닫히고 전화벨이 울리는 사이':['Cinema','A book closes as the telephone rings','The covers and five groups of pages fold at different speeds. The shot follows Lara as she swings her feet off the sofa, gets up and takes the call.'],
    '현관과 서재의 문소리를 따로 듣다':['Sound','Two rooms, two different doors','We used field recordings for doors, car doors, the telephone bell and the receiver. We also checked how footsteps change across stone, timber and grass.'],
    '라디오가 켜지면 배경음악은 잠깐 쉬어 갑니다':['Radio','Make room for the radio','The score fades out in 0.12 seconds when the radio comes on. Turn it off or get out of the car and the score returns over 0.45 seconds. Voices and street sounds stay audible.'],
    '역의 출발 안내와 우산 한 자루':['Residents','Train departures and a shared umbrella','The departure board, trains and announcements at Kingsmere Central now follow one timetable. Two people trying to share an umbrella no longer stop too far apart.'],
    '실내 조명이 장면 속 소품까지 닿도록':['Graphics','The same light on the same props','Manor lights now reach props used in real-time scenes so the study keeps its lighting when the camera takes over.']
  };
  const data = window.TRR_HISTORY;
  for(const row of data ? data.releases : [latest]) {
    if(versions[row.version]) [row.title,row.summary] = versions[row.version];
  }
  for(const note of data ? data.journal : notes) {
    if(entries[note.title]) [note.tag,note.title,note.text] = entries[note.title];
  }
})();
