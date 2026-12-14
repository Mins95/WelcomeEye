/* Real DOM and images, synthetic HA only. Every HTTP request is intercepted. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {before,after,test}=require('node:test');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.resolve(__dirname,'../../custom_components/welcomeeye_local/frontend/welcomeeye-card.js'),'utf8');
const channel=process.env.WELCOMEEYE_BROWSER_CHANNELS?.split(',')[0];
let browser;
before(async()=>{browser=await chromium.launch({headless:true,...(channel?{channel}:{})});});
after(async()=>{await browser?.close();});

async function fixture(t,config={}) {
  const context=await browser.newContext({viewport:{width:460,height:980},hasTouch:true}),page=await context.newPage(),errors=[],requests=[];
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url());requests.push(url.pathname);
    if(url.origin!=='https://ha.test') throw new Error('Unexpected destination');
    if(url.pathname==='/') return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="fr"><style>body{margin:16px;background:#e5e9ed;--primary-text-color:#202b34;--secondary-text-color:#54616e;--card-background-color:#fff;--secondary-background-color:#f3f5f8;--divider-color:#d6dde5;--primary-color:#177c77}#mount{max-width:430px;margin:auto}</style><div id="mount"></div></html>'});
    if(url.pathname.startsWith('/media/')) return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#426e78"/><rect y="280" width="640" height="200" fill="#28474e"/><path d="M120 290V170L270 80L420 170V290" fill="#a3b9b3"/><rect x="240" y="190" width="65" height="100" fill="#355762"/><path d="M0 340H640M40 310V440M100 310V440M160 310V440M220 310V440M280 310V440M340 310V440M400 310V440M460 310V440M520 310V440M580 310V440" stroke="#dce8dc" stroke-width="5"/><text x="320" y="465" text-anchor="middle" fill="white" font-family="sans-serif" font-size="18">Image de démonstration</text></svg>'});
    throw new Error('No camera or external network request is permitted: '+url.pathname);
  });
  page.on('pageerror',error=>errors.push(error.message));
  t.after(async()=>{await context.close();assert.deepEqual(errors,[]);assert.ok(requests.every(p=>p==='/'||p.startsWith('/media/')));});
  await page.goto('https://ha.test/');await page.addScriptTag({content:source});
  await page.evaluate(config=>{
    window.calls=[];
    const caps={camera:true,live_media:true,downstream_audio:true,talkback:true,manual_snapshot:true,strike:true,gate:true};
    window.settings={photo_history_supported:true,images:{ring:'image.last_ring'},configuration:{},microphone_allowed:true,
      channels:[{entity_id:'camera.front',channel:1},{entity_id:'camera.side',channel:2}],
      outputs:{strike_1:{entity_id:'button.strike_1',channel:1,output:1},gate_1:{entity_id:'button.gate_1',channel:1,output:2},
        strike_2:{entity_id:'button.strike_2',channel:2,output:1},gate_2:{entity_id:'button.gate_2',channel:2,output:2}}};
    window.hass={language:'fr',user:{is_admin:true},states:{
      'camera.front':{state:'idle',attributes:{welcomeeye_player:true,welcomeeye_channel:1,welcomeeye_multichannel_available:true,welcomeeye_capabilities:caps}},
      'camera.side':{state:'idle',attributes:{welcomeeye_player:true,welcomeeye_channel:2,welcomeeye_multichannel_available:true,welcomeeye_capabilities:caps}},
      'image.last_ring':{state:'2026-01-01T12:00:00Z',attributes:{captured_at:'2026-01-01T12:00:00Z'}}},
      hassUrl:p=>'https://ha.test'+p,connection:Object.assign(new EventTarget(),{connected:true}),
      callService:async(...args)=>{calls.push({service:args});},
      callWS:async message=>{
        calls.push(message);
        if(message.type==='welcomeeye_local/player_config')return settings;
        if(message.type==='welcomeeye_local/player_photos') {
          const channel=message.entity_id==='camera.side'?2:1;
          return {photos:Array.from({length:3},(_,i)=>({id:String(i),name:`2026-01-01_12-00-0${i}_ring_1.jpg`,day:'2026-01-01',channel,
            media_content_id:`media-source://welcomeeye_local/local/WelcomeEye/${channel}/${i}.jpg`}))};
        }
        if(message.type==='media_source/resolve_media')return {url:'/media/local/WelcomeEye/photo.jpg?authSig=demo'};
        throw new Error('Unexpected action');
      }};
    window.card=document.createElement('welcomeeye-card');card.hass=hass;
    card.setConfig({entity:'camera.front',name:'WelcomeEye',channel_1_name:'Rue',channel_2_name:'Jardin',
      strike_1_name:'Portillon rue',gate_1_name:'Portail rue',strike_2_name:'Portillon jardin',gate_2_name:'Portail jardin',...config});
    document.querySelector('#mount').append(card);
  },config);
  await page.waitForFunction(()=>card._settingsEntity==='camera.front');
  return page;
}

test('saved poster and inline history never acquire media; all fixed outputs stay under both sources',async t=>{
  const page=await fixture(t);await page.waitForFunction(()=>!!card._posterUrl);
  assert.equal(await page.locator('welcomeeye-card .poster').isVisible(),true);
  assert.equal(await page.locator('welcomeeye-card video').getAttribute('aria-hidden'),'true');
  assert.match(await page.locator('welcomeeye-card .poster-label').textContent(),/Rue/);
  await page.locator('welcomeeye-card .history').click();
  await page.waitForFunction(()=>!card._photoBusy && card.shadowRoot.querySelectorAll('.history-photo').length===3);
  await page.locator('welcomeeye-card .history-photo').first().click();
  assert.equal(await page.getByRole('dialog').isVisible(),true);
  await page.keyboard.press('Escape');
  await page.locator('welcomeeye-card .channel-2').click();
  await page.waitForFunction(()=>card._entity()==='camera.side' && !!card._posterUrl);
  assert.match(await page.locator('welcomeeye-card .poster-label').textContent(),/Jardin/);
  assert.equal(await page.locator('welcomeeye-card .output-tools button:visible').count(),4);
  assert.equal(await page.evaluate(()=>calls.some(c=>c.service||c.type.includes('offer')||c.type==='call_service')),false);
  await page.locator('welcomeeye-card .gate').click();
  assert.deepEqual(await page.evaluate(()=>calls.filter(c=>c.service).map(c=>c.service)),[['button','press',{entity_id:'button.gate_1'}]]);
});

test('native graphical editor persists presentation options, independent toggles and custom labels',async t=>{
  const page=await fixture(t);
  await page.evaluate(()=>{
    window.editor=document.createElement('welcomeeye-card-editor');editor.hass=hass;
    editor.setConfig({...card._config});editor.addEventListener('config-changed',e=>{window.edited=e.detail.config;editor.setConfig(edited);});
    document.querySelector('#mount').replaceChildren(editor);
  });
  await page.locator('welcomeeye-card-editor .option-layout').selectOption('compact');
  await page.locator('welcomeeye-card-editor .option-appearance').selectOption('theme');
  await page.locator('welcomeeye-card-editor .option-auto_close').selectOption('60');
  await page.locator('welcomeeye-card-editor .option-autoplay').check();
  await page.locator('welcomeeye-card-editor .option-show_last_photo').uncheck();
  await page.locator('welcomeeye-card-editor .option-echo_cancellation').uncheck();
  await page.locator('welcomeeye-card-editor .option-noise_suppression').uncheck();
  await page.locator('welcomeeye-card-editor .option-auto_gain_control').uncheck();
  await page.locator('welcomeeye-card-editor .option-show_stream_stats').check();
  const feedback=page.locator('welcomeeye-card-editor .option-haptic_feedback');
  assert.equal(await feedback.isChecked(),false);
  await feedback.check();
  await page.locator('welcomeeye-card-editor .gate-2-name').fill('Garage');
  const edited=await page.evaluate(()=>edited);
  assert.equal(edited.layout,'compact');assert.equal(edited.appearance,'theme');assert.equal(edited.auto_close,60);
  assert.equal(edited.autoplay,true);assert.equal(edited.show_last_photo,false);assert.equal(edited.gate_2_name,'Garage');
  assert.equal(edited.echo_cancellation,false);assert.equal(edited.noise_suppression,false);assert.equal(edited.auto_gain_control,false);assert.equal(edited.show_stream_stats,true);assert.equal(edited.haptic_feedback,true);
  assert.match(await page.locator('welcomeeye-card-editor .independent-audio').textContent(),/indépendants/);
  assert.match(await page.locator('welcomeeye-card-editor .autoplay-warning').textContent(),/interrompre/);
  assert.equal(await page.evaluate(()=>calls.some(c=>c.service||c.type.includes('offer'))),false);
});

test('photo viewer navigates with keys, restores focus and reuses authenticated saved media',async t=>{
  const page=await fixture(t);await page.locator('welcomeeye-card .history').click();
  await page.waitForFunction(()=>!card._photoBusy&&card.shadowRoot.querySelectorAll('.history-photo').length===3);
  const opener=page.locator('welcomeeye-card .history-photo').first();await opener.click();
  const viewer=page.locator('welcomeeye-photo-viewer');await page.waitForFunction(()=>!card._photoViewer._image.hidden);
  const before=await page.evaluate(()=>calls.length);
  assert.equal(await viewer.locator('.position').textContent(),'1 / 3');
  assert.equal(await page.getByRole('button',{name:'Photo précédente',exact:true}).isDisabled(),true);
  await page.keyboard.press('ArrowRight');assert.equal(await viewer.locator('.position').textContent(),'2 / 3');
  await page.getByRole('button',{name:'Photo suivante',exact:true}).click();assert.equal(await viewer.locator('.position').textContent(),'3 / 3');
  assert.equal(await page.getByRole('button',{name:'Photo suivante',exact:true}).isDisabled(),true);
  assert.equal(await page.getByRole('button',{name:'Photo précédente',exact:true}).evaluate(el=>el.getRootNode().activeElement===el),true);
  await page.keyboard.press('ArrowLeft');assert.equal(await viewer.locator('.position').textContent(),'2 / 3');await page.keyboard.press('+');
  assert.equal(await viewer.locator('.reset').textContent(),'150%');
  await page.keyboard.press('0');assert.equal(await viewer.locator('.reset').textContent(),'100%');
  await page.keyboard.press('Escape');assert.equal(await viewer.count(),0);
  assert.equal(await opener.evaluate(el=>el.getRootNode().activeElement===el),true);
  assert.equal(await page.evaluate(()=>calls.length),before,'navigation reuses resolved saved photos');
  assert.equal(await page.evaluate(()=>calls.some(c=>c.service||c.type.includes('offer'))),false);
});

test('photo viewer supports pinch, mouse pan, Ctrl+wheel and stays within the mobile viewport',async t=>{
  const page=await fixture(t);await page.setViewportSize({width:390,height:844});await page.locator('welcomeeye-card .history').click();
  await page.waitForFunction(()=>!card._photoBusy&&card.shadowRoot.querySelectorAll('.history-photo').length===3);
  await page.locator('welcomeeye-card .history-photo').first().click();await page.waitForFunction(()=>!card._photoViewer._image.hidden);
  const surface=page.locator('welcomeeye-photo-viewer .surface'),box=await surface.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-25,y},{x:x+25,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-65,y},{x:x+65,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(await page.evaluate(()=>card._photoViewer._scale)>2);
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+40,y+30);await page.mouse.up();
  assert.ok(await page.evaluate(()=>card._photoViewer._x)>0);
  const scale=await page.evaluate(()=>card._photoViewer._scale);
  await page.keyboard.down('Control');await page.mouse.wheel(0,-100);await page.keyboard.up('Control');
  await page.waitForFunction(scale=>card._photoViewer._scale>scale,scale);
  const dialog=await page.getByRole('dialog').boundingBox();assert.ok(dialog.x>=0&&dialog.x+dialog.width<=390);
  if(process.env.WELCOMEEYE_SCREENSHOT_DIR){fs.mkdirSync(process.env.WELCOMEEYE_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.WELCOMEEYE_SCREENSHOT_DIR,'photo-viewer-mobile.png')});}
  await page.getByRole('button',{name:'Réinitialiser le zoom',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>[card._photoViewer._scale,card._photoViewer._x,card._photoViewer._y]),[1,0,0]);
});

test('photo navigation ignores stale resolution and closing a channel invalidates its viewer',async t=>{
  const page=await fixture(t);await page.locator('welcomeeye-card .history').click();
  await page.waitForFunction(()=>!card._photoBusy&&card.shadowRoot.querySelectorAll('.history-photo').length===3);
  await page.evaluate(()=>{const original=card._photoUrl.bind(card);card._photoUrl=photo=>photo===card._photos[1]?new Promise(resolve=>window.finishPhoto=resolve):original(photo);});
  await page.locator('welcomeeye-card .history-photo').first().click();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');
  await page.evaluate(()=>finishPhoto('https://ha.test/media/stale.jpg'));await page.waitForFunction(()=>!card._photoViewer._image.hidden);
  assert.equal(await page.locator('welcomeeye-photo-viewer .position').textContent(),'3 / 3');
  assert.doesNotMatch(await page.locator('welcomeeye-photo-viewer img').getAttribute('src'),/stale/);
  await page.evaluate(()=>card._selectChannel(2));assert.equal(await page.locator('welcomeeye-photo-viewer').count(),0);
});

test('quality panel renders safe numeric data and translated microphone editor defaults',async t=>{
  const page=await fixture(t,{show_stream_stats:true});await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{
    window.statsCalls=0;card._pc={connectionState:'connected',close(){},getStats:async()=>{statsCalls++;return new Map([
      ['v',{id:'v',type:'inbound-rtp',kind:'video',bytesReceived:2000*statsCalls,timestamp:1000*statsCalls,framesPerSecond:25,framesDecoded:500,packetsLost:2,jitter:.006,transportId:'private-transport'}],
      ['private-transport',{type:'transport',selectedCandidatePairId:'private-pair'}],['private-pair',{type:'candidate-pair',state:'succeeded',currentRoundTripTime:.04,address:'192.0.2.1',sdp:'private-sdp'}]
    ]);}};card._connected=true;card._message('Vidéo Rue en direct · micro coupé');
  });
  assert.equal(await page.evaluate(()=>statsCalls),0);await page.locator('.stream-quality summary').click();
  await page.waitForFunction(()=>card._statsData?.frames_per_second===25);
  assert.equal(await page.locator('.metric-jitter_ms').textContent(),'6 ms');assert.equal(await page.locator('.metric-round_trip_time_ms').textContent(),'40 ms');
  assert.doesNotMatch(await page.locator('.stream-quality').textContent(),/192\.0|private/);
  await page.waitForFunction(()=>card._statsData?.bitrate_kbps!==null);
  if(process.env.WELCOMEEYE_SCREENSHOT_DIR){fs.mkdirSync(process.env.WELCOMEEYE_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.WELCOMEEYE_SCREENSHOT_DIR,'stream-quality-mobile.png'),fullPage:true});}
  await page.locator('.stream-quality summary').click();await page.evaluate(()=>card._close());
  assert.equal(await page.locator('.metric-jitter_ms').textContent(),'Indisponible');
  await page.evaluate(()=>{window.editor=document.createElement('welcomeeye-card-editor');editor.setConfig({entity:'camera.front'});editor.hass={...hass,language:'es'};document.querySelector('#mount').replaceChildren(editor);});
  assert.equal(await page.locator('.option-echo_cancellation').isChecked(),true);assert.equal(await page.locator('.option-noise_suppression').isChecked(),true);assert.equal(await page.locator('.option-auto_gain_control').isChecked(),true);assert.equal(await page.locator('.option-show_stream_stats').isChecked(),false);
  assert.match(await page.locator('.option-echo_cancellation-row').textContent(),/Cancelación de eco/);
  if(process.env.WELCOMEEYE_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.WELCOMEEYE_SCREENSHOT_DIR,'microphone-editor-mobile.png'),fullPage:true});
});

test('native video keeps the saved poster until a decoded current-session frame and ignores old frame events',async t=>{
  const page=await fixture(t);await page.waitForFunction(()=>!!card._posterUrl);
  const video=page.locator('welcomeeye-card video');
  assert.equal(await video.isVisible(),false);
  assert.equal(await video.evaluate(v=>getComputedStyle(v).display),'none');
  assert.equal(await page.locator('welcomeeye-card .poster').isVisible(),true);
  await page.evaluate(async()=>{
    window.peers=[];window.microphoneRequests=0;
    navigator.mediaDevices.getUserMedia=async()=>{microphoneRequests++;throw new Error('No microphone requested');};
    window.RTCPeerConnection=class extends EventTarget {
      constructor(){super();this.connectionState='new';this.iceGatheringState='complete';peers.push(this);}
      addTransceiver(){return {sender:{replaceTrack:async()=>{}}};}
      createDataChannel(){return {readyState:'open',send(){throw new Error('No microphone message expected');}};}
      async createOffer(){return {type:'offer',sdp:'synthetic'};}
      async setLocalDescription(value){this.localDescription=value;}
      close(){this.connectionState='closed';}
      connect(){this.connectionState='connected';this.onconnectionstatechange?.();}
    };
    hass.connection.subscribeMessage=async(callback,offer)=>{calls.push(offer);return ()=>{};};
    window.deliverFrame=()=>{
      const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;
      const context=canvas.getContext('2d');context.fillStyle='#287c77';context.fillRect(0,0,640,480);
      const stream=canvas.captureStream(0),track=stream.getVideoTracks()[0];
      card._pc.ontrack({track});track.requestFrame();
      // Keep the synthetic producer alive until its remote track is stopped.
      window.frameCanvas=canvas;
    };
    await card._open();
  });
  assert.equal(await video.isVisible(),false);
  assert.equal(await page.locator('welcomeeye-card .poster').isVisible(),true);
  await page.evaluate(()=>peers[0].connect());
  assert.equal(await video.isVisible(),false,'connected peer still has no decoded frame');
  assert.equal(await page.locator('welcomeeye-card .poster').isVisible(),true);
  assert.equal(await page.locator('welcomeeye-card .connecting').isVisible(),true);
  await page.evaluate(()=>{window.oldVideo=card._video;window.lateFrame=oldVideo.onloadeddata;deliverFrame();});
  await page.waitForFunction(()=>card._video.readyState>=2 && !card._video.hidden);
  assert.equal(await video.isVisible(),true);
  assert.equal(await video.getAttribute('aria-hidden'),'false');
  assert.equal(await page.locator('welcomeeye-card .poster').isVisible(),false);
  await page.evaluate(()=>card._close());
  assert.equal(await video.isVisible(),false);
  assert.equal(await page.locator('welcomeeye-card .poster').isVisible(),true);
  await page.evaluate(async()=>{await card._selectChannel(2);await card._open();peers[1].connect();lateFrame?.();oldVideo.dispatchEvent(new Event('loadeddata'));});
  await page.waitForFunction(()=>!!card._posterUrl);
  assert.equal(await video.isVisible(),false,'previous channel cannot reveal the replacement video');
  assert.equal(await page.locator('welcomeeye-card .poster').isVisible(),true);
  assert.match(await page.locator('welcomeeye-card .poster-label').textContent(),/Jardin/);
  await page.evaluate(()=>deliverFrame());await page.waitForFunction(()=>!card._video.hidden);
  await page.evaluate(()=>{window.detachedVideo=card._video;card.remove();detachedVideo.dispatchEvent(new Event('resize'));document.querySelector('#mount').append(card);});
  assert.equal(await video.isVisible(),false,'remount cannot inherit the previous decoded frame');
  assert.deepEqual(await page.evaluate(()=>({peers:peers.length,offers:calls.filter(c=>c.type==='welcomeeye_local/player_offer').length,microphoneRequests})),{peers:2,offers:2,microphoneRequests:0});
  await page.evaluate(()=>{card.setConfig({...card._config,show_last_photo:false});});
  assert.equal(await video.isVisible(),false);
  assert.equal(await page.locator('welcomeeye-card .open').isVisible(),true);
});

test('first viewer decodes browser loopback video, controls sound and microphone independently and reopens after release',async t=>{
  const page=await fixture(t,{show_stream_stats:true,show_last_photo:false,show_history:false});
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(async()=>{
    settings.stop_supported=true;
    settings.trickle_ice=true;
    settings.configuration={iceServers:[]};
    window.sessions=[];
    window.microphones=[];
    const picture=new Image();
    picture.src='/media/local/WelcomeEye/fixture.svg';
    await picture.decode();
    const audio=new AudioContext();
    navigator.mediaDevices.getUserMedia=async()=>{
      const stream=audio.createMediaStreamDestination().stream;
      microphones.push(stream.getAudioTracks()[0]);
      return stream;
    };
    const originalCall=hass.callWS;
    hass.connection.sendMessagePromise=async message=>{
      if(message.type!=='welcomeeye_local/player_candidate')throw new Error('Unexpected peer message');
      const session=sessions.find(item=>item.token===message.session_id);
      if(!session || message.entity_id!=='camera.front')throw new Error('Unexpected viewer');
      await session.peer.addIceCandidate(message.candidate);
      if(message.candidate===null)session.ended=true;
      else session.candidateCount++;
    };
    hass.callWS=async message=>{
      if(message.type!=='welcomeeye_local/player_stop')return originalCall(message);
      const session=sessions.find(item=>item.token===message.session_id);
      session.stops++;
      clearInterval(session.draw);
      session.track.stop();
      session.audioTrack.stop();
      session.peer.close();
      return {stopped:true};
    };
    hass.connection.subscribeMessage=async(callback,offer)=>{
      const peer=new RTCPeerConnection({iceServers:[]});
      const session={peer,token:(sessions.length+1).toString(16).padStart(32,'0'),commands:[],stops:0,unsubscribes:0,
        offerHadCandidates:offer.offer.includes('a=candidate:'),candidateCount:0,ended:false};
      sessions.push(session);
      callback({type:'session',session_id:session.token});
      peer.ondatachannel=({channel})=>{
        channel.onmessage=({data})=>{
          const command=JSON.parse(data);
          if(command.type==='microphone'){
            session.commands.push(command.enabled);
            if(command.enabled)channel.send(data);
          }
        };
      };
      await peer.setRemoteDescription({type:'offer',sdp:offer.offer});
      const canvas=document.createElement('canvas');
      canvas.width=160;canvas.height=120;
      const ctx=canvas.getContext('2d');
      let alternate=false;
      session.draw=setInterval(()=>{
        ctx.fillStyle=alternate?'#225577':'#337755';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(picture,0,0,canvas.width,canvas.height);
        ctx.fillRect(alternate?35:42,83,10,5);
        alternate=!alternate;
      },100);
      session.track=canvas.captureStream(10).getVideoTracks()[0];
      peer.addTrack(session.track);
      session.audioTrack=audio.createMediaStreamDestination().stream.getAudioTracks()[0];
      peer.addTrack(session.audioTrack);
      await peer.setLocalDescription(await peer.createAnswer());
      if(peer.iceGatheringState!=='complete')await new Promise(resolve=>{
        peer.onicegatheringstatechange=()=>{if(peer.iceGatheringState==='complete')resolve();};
      });
      callback({type:'answer',answer:peer.localDescription.sdp});
      return ()=>{session.unsubscribes++;};
    };
  });
  const card=page.locator('welcomeeye-card');
  const sound=card.locator('button.sound'),mic=card.locator('button.mic');
  await card.locator('button.open').click();
  await page.waitForFunction(()=>card._videoReady && !card._video.hidden && card._channel?.readyState==='open');
  await page.waitForFunction(()=>sessions[0].ended);
  assert.deepEqual(await page.evaluate(()=>[sessions[0].offerHadCandidates,sessions[0].candidateCount>0]),[false,true]);
  assert.equal(await card.locator('video').evaluate(v=>v.playsInline && v.muted && v.videoWidth>0 && v.videoHeight>0),true);
  assert.equal(await card.locator('video').evaluate(v=>v.srcObject.getAudioTracks().length),1);
  assert.deepEqual(await page.evaluate(()=>[sessions.length,microphones.length]),[1,0]);
  await card.locator('.zoom-in').click();
  assert.match(await card.locator('video').evaluate(v=>v.style.transform),/scale\(1\.5\)/);
  if(process.env.WELCOMEEYE_PREVIEW_OUTPUT) {
    fs.mkdirSync(process.env.WELCOMEEYE_PREVIEW_OUTPUT,{recursive:true});
    await card.screenshot({path:path.join(process.env.WELCOMEEYE_PREVIEW_OUTPUT,'live-zoom.png')});
  }
  await card.locator('.zoom-reset').click();
  await card.locator('.stream-quality summary').click();
  await page.waitForFunction(()=>card._statsData?.frames_decoded>0);
  for(const key of ['packets_received','frames_received','frames_decoded']){
    assert.ok(Number(await card.locator('.metric-'+key).textContent())>0,key);
  }
  await sound.click();
  assert.deepEqual(await page.evaluate(()=>[card._video.muted,microphones.length]),[false,0]);
  await sound.click();
  await mic.click();
  await page.waitForFunction(()=>card._mic && microphones[0].enabled);
  assert.equal(await card.locator('video').evaluate(v=>v.muted),true);
  await mic.click();
  await page.waitForFunction(()=>sessions[0].commands.includes(false));
  assert.deepEqual(await page.evaluate(()=>[sessions[0].commands,microphones[0].readyState,card._video.muted]),[[true,false],'ended',true]);
  await card.locator('button.close').click();
  await page.waitForFunction(()=>sessions[0].unsubscribes===1);
  assert.deepEqual(await page.evaluate(()=>[sessions[0].stops,sessions[0].peer.connectionState,card._video.srcObject]),[1,'closed',null]);
  await card.locator('button.open').click();
  await page.waitForFunction(()=>card._videoReady && !card._video.hidden && sessions.length===2);
  assert.deepEqual(await page.evaluate(()=>[card._video.muted,Boolean(card._mic),microphones.length,sessions[1].commands]),[true,false,1,[]]);
  await card.locator('button.close').click();
  await page.waitForFunction(()=>sessions[1].unsubscribes===1);
  assert.deepEqual(await page.evaluate(()=>sessions.map(session=>session.stops)),[1,1]);
});

test('touch zoom, haptics and fullscreen are local to the live picture',async t=>{
  const page=await fixture(t,{layout:'compact'});
  await page.setViewportSize({width:360,height:800});
  const card=page.locator('welcomeeye-card'),surface=card.locator('.live-surface');
  assert.equal(await surface.isVisible(),false);
  await page.evaluate(()=>{
    window.pulses=[];
    window.addEventListener('haptic',event=>pulses.push(event.detail));
    // Inject a connected local player without an offer or a camera request.
    card._pc={close(){},getStats:async()=>new Map()};
    card._connected=card._videoReady=true;
    card._render();
  });
  await card.locator('.zoom-in').tap();
  assert.deepEqual(await page.evaluate(()=>[card._zoom,pulses]),[1.5,[]]);
  await page.evaluate(()=>card.setConfig({...card._config,haptic_feedback:true}));
  await card.locator('.zoom-reset').tap();
  assert.deepEqual(await page.evaluate(()=>[card._zoom,pulses]),[1,['light']]);
  const box=await surface.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  const session=await page.context().newCDPSession(page);
  const touch=(type,distance)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:distance?
    [{x:x-distance,y,id:1},{x:x+distance,y,id:2}]:[]});
  await touch('touchStart',20);await touch('touchMove',45);await touch('touchEnd',0);
  assert.ok(await page.evaluate(()=>card._zoom>2 && card._zoom<=4));
  assert.equal(await page.evaluate(()=>pulses.length),1);
  await page.touchscreen.tap(x,y);await page.touchscreen.tap(x,y);
  await page.waitForFunction(()=>document.fullscreenElement===card &&
    card.shadowRoot.querySelector('.full').getAttribute('aria-label')==='Quitter le plein écran',null,{timeout:3500});
  await card.locator('.full').tap();
  await page.waitForFunction(()=>!document.fullscreenElement);
  assert.deepEqual(await page.evaluate(()=>[card._zoom,card._video.muted,!!card._mic,pulses.length,
    calls.some(c=>c.service||c.type.includes('offer'))]),[1,true,false,3,false]);
  await page.setViewportSize({width:800,height:390});
  await surface.dblclick();
  await page.waitForFunction(()=>document.fullscreenElement===card);
  const image=await surface.boundingBox(),sound=await card.locator('.sound').boundingBox();
  assert.ok(image.x+image.width<=sound.x && sound.y+sound.height<=390);
  await card.locator('.full').click();
  await page.waitForFunction(()=>!document.fullscreenElement);
  await card.locator('.zoom-in').tap();
  await card.locator('.close').tap();
  assert.equal(await page.evaluate(()=>card._zoom),1);
  assert.equal(await surface.isVisible(),false);
});

test('real intersection observer never autoplays in preview or after manual close',async t=>{
  const page=await fixture(t,{autoplay:false});
  await page.evaluate(()=>{
    window.opens=0;card._open=()=>{opens++;card._autoplayAttempted=true;};
    card.preview=true;card.setConfig({...card._config,autoplay:true});
  });
  await page.waitForFunction(()=>card._inView===true);
  assert.equal(await page.evaluate(()=>opens),0);
  await page.evaluate(()=>{card.preview=false;card._maybeAutoplay();});
  assert.equal(await page.evaluate(()=>opens),1);
  await page.evaluate(()=>{card._close();card._maybeAutoplay();card.hass=hass;});
  assert.equal(await page.evaluate(()=>opens),1);
});

test('mobile layouts stay inside the card, render safe names and produce optional local previews',async t=>{
  const page=await fixture(t);await page.waitForFunction(()=>!!card._posterUrl);
  const output=process.env.WELCOMEEYE_PREVIEW_OUTPUT;
  if(output)fs.mkdirSync(output,{recursive:true});
  for(const layout of ['full','compact']) {
    await page.evaluate(layout=>card.setConfig({...card._config,layout,appearance:layout==='compact'?'theme':'welcomeeye'}),layout);
    await page.setViewportSize({width:390,height:980});
    const fits=await page.evaluate(()=>{
      const cardBox=card.getBoundingClientRect();
      return [...card.shadowRoot.querySelectorAll('.toolbar button')].filter(b=>!b.hidden).every(b=>b.getBoundingClientRect().right<=cardBox.right);
    });
    assert.equal(fits,true);
    if(output)await page.locator('welcomeeye-card').screenshot({path:path.join(output,`card-${layout}.png`)});
  }
  await page.evaluate(()=>card.setConfig({...card._config,gate_1_name:'<img src=x onerror=alert(1)>'}));
  assert.match(await page.locator('welcomeeye-card .gate span').textContent(),/<img/);
  assert.equal(await page.locator('welcomeeye-card .gate img').count(),0);
});
