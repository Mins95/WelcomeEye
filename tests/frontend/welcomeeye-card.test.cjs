/* Dependency-free card tests. All peers, media, services and timers are mocks. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../custom_components/welcomeeye_local/frontend/welcomeeye-card.js'), 'utf8');
const photosSource = fs.readFileSync(path.join(__dirname, '../../custom_components/welcomeeye_local/frontend/welcomeeye-photos.js'), 'utf8');
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve=yes; reject=no; });
  return {promise, resolve, reject};
};
const tick = async () => { for (let i=0; i<8; ++i) await Promise.resolve(); };

class Events {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(listener);
  }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener); }
  dispatch(type, event={}) {
    for (const listener of this.listeners.get(type) || []) listener(event);
    this['on'+type]?.(event);
  }
  dispatchEvent(event) {this.dispatch(event.type,event);return true;}
}
class Element extends Events {
  constructor() {
    super(); this.isConnected=true; this.muted=true;
    this.attrs={}; this.children=[];
    const classes=new Set();
    this.classList={toggle(name,force) {const enabled=force ?? !classes.has(name);if(enabled)classes.add(name);else classes.delete(name);return enabled;}};
  }
  attachShadow() { this.shadowRoot=new Shadow(); }
  setAttribute(key, value) { this.attrs[key]=value; }
  removeAttribute(key) {delete this.attrs[key];}
  append(...elements) {this.children.push(...elements);}
  replaceChildren(...elements) {this.children=elements;}
  focus() {this.focused=true;}
  play() { return Promise.resolve(); }
  prepend(element) { this.children.unshift(element); }
  replaceWith(element) {
    if (this.shadowOwner) {
      element.shadowOwner=this.shadowOwner;element.shadowSelector=this.shadowSelector;
      this.shadowOwner.nodes.set(this.shadowSelector,element);
    }
    this.remove();
  }
  remove() { this.removed=true; }
}
class Shadow {
  constructor() { this.nodes=new Map(); }
  set innerHTML(value) {this.html=value;this.nodes.clear();}
  get innerHTML() {return this.html;}
  querySelector(selector) {
    if (!this.nodes.has(selector)) {
      const element=new Element();element.shadowOwner=this;element.shadowSelector=selector;
      this.nodes.set(selector,element);
    }
    return this.nodes.get(selector);
  }
}
class Stream {
  constructor(tracks=[]) { this.tracks=tracks; }
  addTrack(track) { this.tracks.push(track); }
  getTracks() { return this.tracks; }
  getAudioTracks() { return this.tracks; }
}
const track = () => ({enabled:true, stopped:false, stop() {this.stopped=true;}});

function harness({webrtc=true, hls=true}={}) {
  const timers=new Map(), registered=new Map(), peers=[], observers=[];
  let timerId=0, unsubscribeCount=0;
  const settings={configuration:{},microphone_allowed:true,buttons:{strike:'button.strike',gate:'button.gate'}};
  class Peer extends Events {
    constructor() {
      super(); this.connectionState='new'; this.iceGatheringState='complete';
      this.sender={track:null, replaceTrack: async value => {this.sender.track=value;}};
      peers.push(this);
    }
    addTransceiver() { return {sender:this.sender}; }
    createDataChannel() {
      this.channel={readyState:'open',sent:[],send(value) {this.sent.push(JSON.parse(value));}};
      return this.channel;
    }
    async createOffer() { return {type:'offer',sdp:'mock'}; }
    async setLocalDescription(description) { this.localDescription=description; }
    async setRemoteDescription(description) { this.remoteDescription=description; }
    close() { this.closed=true; this.connectionState='closed'; }
    state(value) { this.connectionState=value; this.dispatch('connectionstatechange'); }
  }
  const document = Object.assign(new Events(), {hidden:false,createElement:()=>new Element()});
  const window = Object.assign(new Events(), {isSecureContext:true});
  const navigator={mediaDevices:{getUserMedia:async()=>new Stream([track()])}};
  if (hls) registered.set('ha-hls-player', Element);
  const customElements={
    get:name=>registered.get(name),
    define(name, value) { if (registered.has(name)) throw new Error('Duplicate element'); registered.set(name,value); },
    whenDefined:name=>registered.has(name) ? Promise.resolve() : new Promise(()=>{})
  };
  const context=vm.createContext({
    HTMLElement:Element,document,window,navigator,customElements,MediaStream:Stream,URL,
    IntersectionObserver:class {constructor(callback){this.callback=callback;observers.push(this);}observe(){}disconnect(){this.stopped=true;}},
    CustomEvent:class {constructor(type,options={}) {this.type=type;Object.assign(this,options);}},
    ...(webrtc ? {RTCPeerConnection:Peer} : {}),
    setTimeout:(callback,ms)=>{timers.set(++timerId,{callback,ms});return timerId;},
    clearTimeout:id=>timers.delete(id),
    setInterval:(callback,ms)=>{timers.set(++timerId,{callback,ms,interval:true});return timerId;},
    clearInterval:id=>timers.delete(id)
  });
  vm.runInContext(source,context);
  const Card=registered.get('welcomeeye-card');
  const card=new Card();
  const calls=[];
  const hass={
    states:{
      'camera.front':{state:'idle',attributes:{welcomeeye_player:true,ring_image_capture_entity_id:'switch.ring_photo'}},
      'switch.ring_photo':{state:'off',attributes:{}}
    },
    callWS:async message=>{calls.push(message);return settings;},
    callService:async (...args)=>{calls.push(args);},
    connection:Object.assign(new Events(),{connected:true,subscribeMessage:async callback=>{
      hass.offerCallback=callback;
      return ()=>{unsubscribeCount++;};
    }})
  };
  card.hass=hass;
  card.setConfig({entity:'camera.front'});
  card.connectedCallback();
  return {card,hass,calls,settings,timers,peers,context,document,window,navigator,registered,observers,
    q:selector=>card.shadowRoot.querySelector(selector),
    get unsubscribeCount() {return unsubscribeCount;},
    async live() {await card._open();peers[0].state('connected');return peers[0];},
    fire(ms) {
      for (const [id,timer] of [...timers]) if (timer.ms===ms) {
        if (!timer.interval) timers.delete(id);
        timer.callback();
      }
    }
  };
}

test('standalone resources share exactly one identical viewer in either load order and tolerate reloads',()=>{
  const shared=s=>s.slice(s.indexOf('// Shared photo viewer:'),s.indexOf('// End shared photo viewer.'));
  assert.equal(shared(source),shared(photosSource));
  for(const scripts of [[source,photosSource],[photosSource,source]]){
    const h=harness();h.registered.clear();
    vm.runInContext(scripts[0],h.context);const Viewer=h.registered.get('welcomeeye-photo-viewer');
    for(const script of [...scripts,scripts[0],scripts[1]])vm.runInContext(script,h.context);
    assert.equal(h.registered.get('welcomeeye-photo-viewer'),Viewer);
    for(const tag of ['welcomeeye-card','welcomeeye-photos','welcomeeye-card-editor'])assert.ok(h.registered.has(tag));
  }
});

test('microphone processing is validated and only applied on an explicit microphone click',async()=>{
  const h=harness(),peer=await h.live(),constraints=[];
  h.navigator.mediaDevices.getUserMedia=async options=>{constraints.push(JSON.parse(JSON.stringify(options)));return new Stream([track()]);};
  for(const key of ['echo_cancellation','noise_suppression','auto_gain_control','show_stream_stats']){
    for(const value of ['true',0,null])assert.throws(()=>h.card.setConfig({entity:'camera.front',[key]:value}),/Option invalide/);
  }
  h.q('.sound').onclick();h.card.setConfig({entity:'camera.front',show_stream_stats:true});
  assert.equal(constraints.length,0);assert.equal(peer.channel.sent.length,0);
  await h.card._toggleMicrophone();
  assert.deepEqual(constraints[0],{audio:{echoCancellation:{ideal:true},noiseSuppression:{ideal:true},autoGainControl:{ideal:true},channelCount:{ideal:1}},video:false});
  h.card.setConfig({entity:'camera.front',echo_cancellation:false,noise_suppression:false,auto_gain_control:false});
  assert.equal(constraints.length,1,'editing preferences never opens or restarts the microphone');
  await h.card._toggleMicrophone();await h.card._toggleMicrophone();
  assert.deepEqual(constraints[1],{audio:{echoCancellation:{ideal:false},noiseSuppression:{ideal:false},autoGainControl:{ideal:false},channelCount:{ideal:1}},video:false});
});

function statsReport(overrides={}) {
  return new Map([
    ['video',{id:'video-private',type:'inbound-rtp',kind:'video',bytesReceived:1000,timestamp:1000,framesPerSecond:25,packetsReceived:120,framesReceived:42,framesDecoded:40,packetsLost:2,jitter:.005,transportId:'transport-private',...overrides}],
    ['transport-private',{type:'transport',selectedCandidatePairId:'pair-private'}],
    ['pair-private',{type:'candidate-pair',state:'succeeded',currentRoundTripTime:.03,localCandidateId:'secret-id',address:'192.0.2.1',sdp:'private-sdp'}]
  ]);
}
test('quality is opt-in, samples active expanded WebRTC only, and keeps numeric fields only',async()=>{
  const h=harness(),peer=await h.live();let samples=0;
  peer.getStats=async()=>{samples++;return statsReport({timestamp:1000*samples,bytesReceived:1000+500*(samples-1)});};
  h.card._render();await tick();assert.equal(samples,0);
  h.card.setConfig({entity:'camera.front',show_stream_stats:true});await tick();assert.equal(samples,0);
  h.q('.stream-quality').open=true;h.q('.stream-quality').ontoggle();await tick();assert.equal(samples,1);
  assert.equal(h.q('.metric-bitrate_kbps').textContent,'Indisponible');
  h.fire(2000);await tick();assert.equal(samples,2);
  assert.deepEqual(JSON.parse(JSON.stringify(h.card._statsData)),{bitrate_kbps:4,frames_per_second:25,packets_received:120,frames_received:42,frames_decoded:40,packets_lost:2,jitter_ms:5,round_trip_time_ms:30});
  assert.match(h.q('.stream-quality p').textContent,/ne mesure pas le délai complet/);
  assert.doesNotMatch(JSON.stringify(h.card._statsData),/private|192\.0|sdp|transport/);
  assert.equal(h.calls.some(c=>c.type?.includes('snapshot')||Array.isArray(c)),false);
  h.q('.stream-quality').open=false;h.q('.stream-quality').ontoggle();h.fire(2000);await tick();
  assert.equal(samples,2);assert.equal(h.card._statsData,null);assert.equal(h.q('.metric-jitter_ms').textContent,'Indisponible');
});

test('quality rejects missing, nonnumeric, nonfinite, reset and ambiguous counters',()=>{
  const h=harness();h.card._measureStats(statsReport());
  let data=h.card._measureStats(statsReport({bytesReceived:500,timestamp:2000,framesPerSecond:'25',packetsReceived:'10',framesReceived:undefined,framesDecoded:Infinity,packetsLost:-1,jitter:NaN}));
  for(const key of ['bitrate_kbps','frames_per_second','packets_received','frames_received','frames_decoded','packets_lost','jitter_ms'])assert.equal(data[key],null);
  data=h.card._measureStats(statsReport({packetsReceived:0,framesReceived:0,framesDecoded:0}));
  for(const key of ['packets_received','frames_received','frames_decoded'])assert.equal(data[key],0);
  const multiple=statsReport();multiple.set('other',{type:'inbound-rtp',mediaType:'video'});
  data=h.card._measureStats(multiple);assert.ok(Object.values(data).every(v=>v===null));
  data=h.card._measureStats(new Map());assert.ok(Object.values(data).every(v=>v===null));
  const noPair=statsReport();noPair.delete('pair-private');data=h.card._measureStats(noPair);assert.equal(data.round_trip_time_ms,null);
});

test('quality never overlaps polls, bounds a hung getStats and discards its late result',async()=>{
  const h=harness(),peer=await h.live(),pending=deferred();let samples=0;
  peer.getStats=()=>{samples++;return samples===1?pending.promise:Promise.resolve(statsReport());};
  h.q('.stream-quality').open=true;h.card.setConfig({entity:'camera.front',show_stream_stats:true});await tick();
  h.card._render();h.fire(2000);await tick();assert.equal(samples,1);
  h.fire(4000);await tick();assert.equal(h.card._statsData,null);
  h.fire(2000);h.card._render();await tick();assert.equal(samples,1,'timeout suspends polling instead of accumulating unresolved calls');
  h.q('.stream-quality').open=false;h.q('.stream-quality').ontoggle();h.q('.stream-quality').open=true;h.q('.stream-quality').ontoggle();await tick();
  assert.equal(samples,2);assert.equal(h.card._statsData.frames_per_second,25);
  pending.resolve(statsReport({framesPerSecond:999}));await tick();assert.equal(h.card._statsData.frames_per_second,25);
});

test('quality close, disconnect and replacement peer invalidate pending samples and clear timers',async()=>{
  const h=harness(),peer=await h.live(),pending=deferred();let samples=0;
  peer.getStats=()=>{samples++;return pending.promise;};
  h.q('.stream-quality').open=true;h.card.setConfig({entity:'camera.front',show_stream_stats:true});await tick();
  peer.state('disconnected');assert.equal(h.card._statsData,null);
  peer.state('connected');await tick();assert.equal(samples,2);
  await h.card._close();await h.card._open();const replacement=h.peers[1];replacement.getStats=async()=>statsReport({framesPerSecond:17});replacement.state('connected');await tick();
  pending.resolve(statsReport({framesPerSecond:999}));await tick();assert.equal(h.card._statsData.frames_per_second,17);
  await h.card._close();h.fire(2000);await tick();assert.equal(h.card._statsData,null);
  assert.equal([...h.timers.values()].some(t=>[2000,4000].includes(t.ms)),false);
});

test('config validation and duplicate resource loading preserve element registration',()=>{
  const h=harness();
  for (const config of [null, {}, {entity:7}, {entity:'light.front'}, {entity:'camera.'}]) {
    assert.throws(()=>h.card.setConfig(config),/caméra WelcomeEye/);
  }
  const original=h.registered.get('welcomeeye-card');
  vm.runInContext(source,h.context);
  assert.equal(h.registered.get('welcomeeye-card'),original);
  assert.equal(h.window.customCards.length,1);
});

test('missing, unknown and unavailable cameras disable open and snapshot actions',async()=>{
  const h=harness();
  for (const state of ['unknown','unavailable',null]) {
    if (state) h.hass.states['camera.front'].state=state;
    else delete h.hass.states['camera.front'];
    h.card.hass=h.hass;
    assert.equal(h.q('.open').disabled,true);
    assert.equal(h.q('.snapshot').disabled,true);
    await h.card._open(); await h.card._snapshot();
  }
  assert.equal(h.calls.length,0);
});

test('snapshot targets the backend once and preserves live media, audio and microphone',async()=>{
  const h=harness(), peer=await h.live(), wait=deferred();
  const local=new Stream([track()]);
  h.card._local=local;h.card._mic=true;h.card._video.muted=false;
  h.hass.callWS=message=>{h.calls.push(message);return wait.promise;};
  const capturing=h.card._snapshot();
  await h.card._snapshot();
  assert.equal(h.q('.snapshot').disabled,true);
  const call=h.calls.at(-1);
  assert.equal(call.type,'call_service');
  assert.equal(call.service,'capture_snapshot');
  assert.equal(call.target.entity_id,'camera.front');
  assert.equal(call.service_data.save_to_media,true);
  assert.equal(call.return_response,true);
  assert.equal(h.calls.filter(c=>c.service==='capture_snapshot').length,1);
  wait.resolve({response:{'camera.front':{saved:true,media_content_id:'media-source://test'}}});
  await capturing;
  assert.equal(h.card._status,'Photo enregistrée');
  assert.equal(h.card._pc,peer);
  assert.equal(peer.closed,undefined);
  assert.equal(h.card._mic,true);
  assert.equal(h.card._local,local);
  assert.equal(h.card._video.muted,false);
  h.card._close();
});

test('closed viewer snapshot reports partial disk failure and authorization errors precisely',async()=>{
  const h=harness();
  h.hass.callWS=async()=>({response:{'camera.front':{saved:false,save_error:'PermissionError'}}});
  await h.card._snapshot();
  assert.match(h.card._status,/Photo capturée.*Médias impossible.*PermissionError/);
  assert.equal(h.card._error,true);
  assert.equal(h.peers.length,0);
  h.hass.callWS=async()=>{throw {code:'unauthorized'};};
  await h.card._snapshot();
  assert.match(h.card._status,/autorisation Home Assistant insuffisante/);
  assert.equal(h.card._snapshotBusy,false);
});

test('snapshot never claims a saved image without a saved response',async()=>{
  const h=harness();
  h.hass.callWS=async()=>({});
  await h.card._snapshot();
  assert.match(h.card._status,/non confirmée/);
  const wait=deferred();
  h.hass.callWS=()=>wait.promise;
  const saving=h.card._snapshot();
  h.card.setConfig({entity:'camera.other'});
  const message=h.card._status;
  wait.resolve({response:{'camera.front':{saved:true}}});
  await saving;
  assert.equal(h.card._status,message);
});

test('automatic capture remains outside the card while manual Photo stays available',()=>{
  const h=harness();
  assert.doesNotMatch(h.card.shadowRoot.innerHTML,/auto-photo|Auto photo/);
  assert.match(h.card.shadowRoot.innerHTML,/action snapshot/);
  h.hass.states['switch.ring_photo'].state='on';h.card.hass=h.hass;
  assert.equal(h.calls.length,0);
  assert.equal(h.q('.snapshot').disabled,false);
});

test('pending open is single flight and close prevents a late viewer from being created',async()=>{
  const h=harness(), wait=deferred();let calls=0;
  h.hass.callWS=()=>{calls++;return wait.promise;};
  const opening=h.card._open();await h.card._open();
  assert.equal(calls,1);assert.equal(h.q('.open').hidden,true);
  h.card._close();wait.resolve(h.settings);await opening;
  assert.equal(h.peers.length,0);assert.equal(h.card._opening,false);
});

test('a hung open settings request expires and a late result cannot replace a new viewer',async()=>{
  const h=harness(), pending=deferred(), fresh={...h.settings,microphone_allowed:false};
  h.hass.callWS=()=>pending.promise;
  const opening=h.card._open();
  h.fire(5000);await opening;
  assert.equal(h.card._opening,false);assert.equal(h.peers.length,0);
  assert.equal(h.q('.retry').hidden,false);assert.match(h.card._status,/Réglages de la carte indisponibles/);
  assert.equal(h.timers.size,0);assert.equal(h.card._openSettingsRequest,null);
  h.hass.callWS=async()=>fresh;
  const peer=await h.live();
  pending.resolve(h.settings);await tick();
  assert.equal(h.card._settings,fresh);assert.equal(h.card._pc,peer);
  assert.equal(h.peers.length,1);assert.equal(h.card._connected,true);
  await h.card._close();
});

test('close or hidden page settles an open settings wait before the backend responds',async()=>{
  for (const hidden of [false,true]) {
    const h=harness(), pending=deferred();let finished=false;
    h.hass.callWS=()=>pending.promise;
    const opening=h.card._open().then(()=>{finished=true;});
    if (hidden) {h.document.hidden=true;h.document.dispatch('visibilitychange');}
    else h.card._close();
    await tick();
    assert.equal(finished,true);assert.equal(h.card._opening,false);
    assert.equal(h.timers.size,0);assert.equal(h.peers.length,0);
    const status=h.card._status;
    pending.reject(new Error('late metadata failure'));await opening;await tick();
    assert.equal(h.card._status,status);assert.equal(h.card._openSettingsRequest,null);
  }
});

test('pending ICE wait and listener are released immediately on close',async()=>{
  const h=harness(), listening=deferred();
  h.context.RTCPeerConnection.prototype.createOffer=async function() {
    this.iceGatheringState='gathering';return {type:'offer',sdp:'mock'};
  };
  h.context.RTCPeerConnection.prototype.addEventListener=function(type,listener) {
    Events.prototype.addEventListener.call(this,type,listener);
    if (type==='icegatheringstatechange') listening.resolve(this);
  };
  const opening=h.card._open();
  const peer=await listening.promise;
  assert.equal(peer.listeners.get('icegatheringstatechange').size,1);
  h.card._close();await opening;
  assert.equal(h.timers.size,0);
  assert.equal(peer.listeners.get('icegatheringstatechange').size,0);
  assert.equal(peer.closed,true);
  assert.equal(h.hass.offerCallback,undefined);
});

function trickleHarness() {
  const h=harness();
  h.settings.trickle_ice=true;
  h.offers=[];
  h.candidates=[];
  h.hass.connection.subscribeMessage=async (callback,message,options)=>{
    h.offers.push({callback,message,options});
    return ()=>{};
  };
  h.hass.connection.sendMessagePromise=async message=>{h.candidates.push(message);};
  return h;
}

const iceCandidate=(line,index=0)=>({candidate:line,sdpMid:String(index),sdpMLineIndex:index});
const iceSession={type:'session',session_id:'a'.repeat(32)};
const iceAnswer={type:'answer',answer:'server-sdp'};

test('trickle sends the original offer during gathering and drains candidates in order after the token and installed answer',async()=>{
  for (const tokenFirst of [true,false]) {
    const h=trickleHarness(), answerInstalled=deferred(), firstAck=deferred();
    const host=iceCandidate('candidate:host'), relay=iceCandidate('candidate:relay',1);
    h.context.RTCPeerConnection.prototype.setLocalDescription=async function(offer) {
      this.iceGatheringState='gathering';
      this.localDescription={...offer,sdp:'SDP already containing the host candidate'};
      this.dispatch('icecandidate',{candidate:{...host,address:'omit-other-fields'}});
    };
    h.context.RTCPeerConnection.prototype.setRemoteDescription=()=>answerInstalled.promise;
    h.hass.connection.sendMessagePromise=async message=>{
      h.candidates.push(message);
      if (h.candidates.length===1) await firstAck.promise;
    };
    await h.card._open();
    assert.equal(h.offers.length,1);
    const {callback,message,options}=h.offers[0], peer=h.peers[0];
    assert.equal(message.offer,'mock');
    assert.equal(options.resubscribe,false);
    assert.equal(peer.iceGatheringState,'gathering');
    assert.equal([...h.timers.values()].some(t=>t.ms===8000),false);
    if (tokenFirst) callback(iceSession);
    callback(iceAnswer);
    peer.dispatch('icecandidate',{candidate:iceCandidate('')});
    await tick();
    assert.equal(h.candidates.length,0);
    peer.dispatch('icecandidate',{candidate:relay});
    peer.dispatch('icecandidate',{candidate:null});
    peer.dispatch('icecandidate',{candidate:null});
    answerInstalled.resolve();await tick();
    if (!tokenFirst) {assert.equal(h.candidates.length,0);callback(iceSession);}
    assert.equal(h.candidates.length,1);
    firstAck.resolve();await tick();
    assert.deepEqual(JSON.parse(JSON.stringify(h.candidates)),[host,relay,null].map(candidate=>({
      type:'welcomeeye_local/player_candidate',entity_id:'camera.front',session_id:iceSession.session_id,candidate
    })));
    assert.equal(peer.onicecandidate,null);
    await h.card._close();
  }
});

test('trickle clears pending and late candidates on close, WebSocket loss or replacement',async()=>{
  for (const action of ['close','disconnect','replace']) {
    const h=trickleHarness(), firstAck=deferred();
    h.hass.connection.sendMessagePromise=message=>{
      h.candidates.push(message);return firstAck.promise;
    };
    await h.card._open();
    const {callback}=h.offers[0], peer=h.peers[0], late=peer.onicecandidate;
    callback(iceSession);callback(iceAnswer);await tick();
    late({candidate:iceCandidate('candidate:first')});
    late({candidate:iceCandidate('candidate:queued')});
    assert.equal(h.candidates.length,1);
    if (action==='close') {
      await h.card._close();await h.card._open();
    } else if (action==='disconnect') {
      h.hass.connection.connected=false;h.hass.connection.dispatch('disconnected');
      h.hass.connection.connected=true;h.hass.connection.dispatch('ready');
    } else {
      h.hass.connection=Object.assign(new Events(),{...h.hass.connection});
      h.card.hass=h.hass;
    }
    late({candidate:null});callback(iceSession);callback(iceAnswer);
    firstAck.resolve();await tick();
    assert.equal(h.candidates.length,1);
    assert.equal(h.offers.length,action==='close' ? 2 : 1);
    assert.equal(peer.onicecandidate,null);
    await h.card._close();
  }
});

test('a WebSocket change during configuration or gathering cannot submit the offer on its replacement',async()=>{
  for (const stage of ['config','gathering']) {
    const h=trickleHarness(), entered=deferred(), resume=deferred();
    if (stage==='config') h.hass.callWS=()=>{entered.resolve();return resume.promise;};
    else h.context.RTCPeerConnection.prototype.setLocalDescription=async function(offer) {
      this.localDescription=offer;entered.resolve();await resume.promise;
    };
    const opening=h.card._open();await entered.promise;
    if (stage==='config') {
      h.hass.connection=Object.assign(new Events(),{...h.hass.connection});
      h.card.hass=h.hass;
    } else {
      h.hass.connection.dispatch('disconnected');h.hass.connection.dispatch('ready');
    }
    resume.resolve(h.settings);await opening;
    assert.equal(h.offers.length,0);
    assert.equal(h.candidates.length,0);
    assert.equal(h.card._pc,null);
  }
});

test('trickle keeps queued candidates bounded and preserves a late relay and the final null',async()=>{
  const h=trickleHarness();await h.card._open();
  const peer=h.peers[0],{callback}=h.offers[0];
  for (let i=0;i<200;i++) peer.dispatch('icecandidate',{candidate:iceCandidate('candidate:'+i)});
  peer.dispatch('icecandidate',{candidate:iceCandidate('candidate:relay')});
  peer.dispatch('icecandidate',{candidate:null});
  callback(iceSession);callback(iceAnswer);await new Promise(setImmediate);
  assert.equal(h.candidates.length,129);
  assert.equal(h.candidates[0].candidate.candidate,'candidate:73');
  assert.equal(h.candidates.at(-2).candidate.candidate,'candidate:relay');
  assert.equal(h.candidates.at(-1).candidate,null);
  await h.card._close();
});

test('one invalid ICE candidate leaves the peer available for a late relay but loss of permission stops signaling',async()=>{
  for (const code of ['invalid_candidate','unauthorized']) {
    const h=trickleHarness();await h.card._open();
    const peer=h.peers[0],{callback}=h.offers[0],late=peer.onicecandidate;
    h.hass.connection.sendMessagePromise=async message=>{
      h.candidates.push(message);
      if (h.candidates.length===1) throw {code};
    };
    callback(iceSession);callback(iceAnswer);await tick();
    late({candidate:iceCandidate('candidate:rejected-host')});await tick();
    late({candidate:iceCandidate('candidate:relay')});
    late({candidate:null});await tick();
    assert.equal(h.candidates.length,code==='invalid_candidate' ? 3 : 1);
    assert.equal(h.card._pc===peer,code==='invalid_candidate');
    await h.card._close();
  }
});

test('the server candidate limit still allows a single final end-of-candidates',async()=>{
  const h=trickleHarness();await h.card._open();
  const peer=h.peers[0],{callback}=h.offers[0];
  h.hass.connection.sendMessagePromise=async message=>{
    h.candidates.push(message);
    if (message.candidate!==null) throw {code:'candidate_limit'};
  };
  callback(iceSession);callback(iceAnswer);await tick();
  peer.dispatch('icecandidate',{candidate:iceCandidate('candidate:over-limit')});
  peer.dispatch('icecandidate',{candidate:iceCandidate('candidate:queued')});await tick();
  peer.dispatch('icecandidate',{candidate:iceCandidate('candidate:late')});
  peer.dispatch('icecandidate',{candidate:null});await tick();
  assert.equal(h.candidates.length,2);
  assert.equal(h.candidates.at(-1).candidate,null);
  assert.equal(h.card._pc,peer);
  await h.card._close();
});

test('an older server receives the gathered SDP on completion or timeout and no candidate messages',async()=>{
  for (const completed of [true,false]) {
    const h=trickleHarness();delete h.settings.trickle_ice;
    h.context.RTCPeerConnection.prototype.setLocalDescription=async function(offer) {
      this.iceGatheringState='gathering';
      this.localDescription={...offer,sdp:'partial SDP with candidates'};
    };
    const opening=h.card._open();await new Promise(setImmediate);
    const peer=h.peers[0];
    assert.equal(h.offers.length,0);
    assert.equal(peer.listeners.get('icegatheringstatechange')?.size,1);
    if (completed) {
      peer.localDescription.sdp='full SDP with candidates';peer.iceGatheringState='complete';
      peer.dispatch('icegatheringstatechange');
    } else h.fire(8000);
    await opening;
    assert.equal(h.offers[0].message.offer,peer.localDescription.sdp);
    h.offers[0].callback(iceSession);h.offers[0].callback(iceAnswer);await tick();
    peer.dispatch('icecandidate',{candidate:null});
    assert.deepEqual(h.candidates,[]);
    await h.card._close();
  }
});

test('late subscription cleanup is handled even when unsubscribe rejects',async()=>{
  const h=harness(), wait=deferred(), entered=deferred();let unsubscribed=0;
  h.hass.connection.subscribeMessage=()=>{entered.resolve();return wait.promise;};
  const opening=h.card._open();await entered.promise;h.card._close();
  wait.resolve(()=>{unsubscribed++;return Promise.reject(new Error('connection already gone'));});
  await opening;await tick();
  assert.equal(unsubscribed,1);assert.equal(h.card._pc,null);
});

test('microphone permission refusal releases pending state and sends no enable command',async()=>{
  const h=harness(), peer=await h.live();
  h.navigator.mediaDevices.getUserMedia=async()=>{throw {name:'NotAllowedError'};};
  await h.card._toggleMicrophone();
  assert.match(h.card._status,/Autorisez le microphone/);
  assert.equal(h.card._micPending,false);
  assert.equal(peer.channel.sent.some(value=>value.enabled===true),false);
  h.card._close();
});

test('microphone honors HA permissions and secure-context requirements',async()=>{
  const h=harness();await h.live();let calls=0;
  h.navigator.mediaDevices.getUserMedia=async()=>{calls++;return new Stream([track()]);};
  h.settings.microphone_allowed=false;await h.card._toggleMicrophone();
  assert.equal(calls,0);
  h.settings.microphone_allowed=true;h.window.isSecureContext=false;
  await h.card._toggleMicrophone();assert.equal(calls,0);assert.match(h.card._status,/HTTPS/);
  h.card._close();
});

test('microphone acquired after closing is stopped and never installed',async()=>{
  const h=harness(), peer=await h.live(), wait=deferred(), input=track();
  h.navigator.mediaDevices.getUserMedia=()=>wait.promise;
  const enabling=h.card._toggleMicrophone();h.card._close();
  wait.resolve(new Stream([input]));await enabling;
  assert.equal(input.stopped,true);
  assert.equal(peer.sender.track,null);
  assert.equal(peer.channel.sent.some(value=>value.enabled===true),false);
});

test('data channel acknowledgement gates microphone and channel failure cannot break cleanup',async()=>{
  const h=harness(), peer=await h.live();
  await h.card._toggleMicrophone();
  const input=h.card._local.getTracks()[0];
  assert.equal(input.enabled,false);assert.equal(h.card._micPending,true);
  peer.channel.onmessage({data:'null'});peer.channel.onmessage({data:'invalid'});
  peer.channel.onmessage({data:JSON.stringify({type:'microphone',enabled:true,id:h.card._micId})});
  assert.equal(input.enabled,true);assert.equal(h.card._mic,true);
  peer.channel.send=()=>{throw new Error('closed while sending');};
  h.card._close();await tick();
  assert.equal(input.stopped,true);assert.equal(peer.closed,true);
  assert.equal(h.timers.size,0);assert.equal(h.unsubscribeCount,1);
});

test('canceling a pending microphone attachment serializes detach before the next attachment',async()=>{
  const h=harness(), peer=await h.live(), wait=deferred(), entered=deferred(), replacements=[];
  peer.sender.replaceTrack=value=>{
    replacements.push(value);
    if (replacements.length===1) {entered.resolve();return wait.promise.then(()=>{peer.sender.track=value;});}
    peer.sender.track=value;return Promise.resolve();
  };
  const first=h.card._toggleMicrophone();await entered.promise;
  const firstTrack=h.card._local.getTracks()[0];
  await h.card._toggleMicrophone();
  const second=h.card._toggleMicrophone();await tick();
  assert.equal(firstTrack.stopped,true);
  assert.equal(replacements.length,1);
  wait.resolve();await first;await second;
  assert.equal(replacements[1],null);
  assert.equal(replacements[2],h.card._local.getTracks()[0]);
  assert.equal(peer.sender.track,replacements[2]);
  assert.equal(peer.channel.sent.filter(message=>message.enabled===true).length,1);
  h.card._close();await tick();
});

test('WebRTC disconnect disables controls, reconnect leaves microphone off, and never replays output',async()=>{
  const h=harness(), peer=await h.live(), wait=deferred();
  h.hass.callService=(...args)=>{h.calls.push(args);return wait.promise;};
  const output=h.card._output('strike');await h.card._output('strike');
  peer.state('disconnected');
  assert.equal(h.card._connected,false);assert.equal(h.q('.strike').disabled,true);
  peer.state('disconnected');
  assert.equal([...h.timers.values()].filter(timer=>timer.ms===3000).length,1);
  peer.state('connected');
  assert.equal(h.card._mic,false);
  wait.reject(new Error('Confirmation inconnue'));await output;
  assert.equal(h.calls.filter(Array.isArray).length,1);
  assert.equal([...h.timers.values()].filter(timer=>timer.ms===3000).length,0);
  h.card._close();
});

test('output completion from a closed viewer does not overwrite current status',async()=>{
  const h=harness();await h.live();const wait=deferred();
  h.hass.callService=()=>wait.promise;
  const output=h.card._output('gate');h.card._close();
  const status=h.card._status;wait.resolve();await output;
  assert.equal(h.card._status,status);
  assert.equal(h.card._outputBusy,null);
});

test('confirmation is independent per target and cancellation or a stale target sends no command',async()=>{
  const h=harness();await h.live();
  h.card.setConfig({entity:'camera.front',confirm_gate_1:true,gate_1_name:'Garage'});
  const presses=()=>h.calls.filter(call=>Array.isArray(call)&&call[0]==='button').length;
  let dialogs=0;
  h.window.confirm=text=>{dialogs++;assert.match(text,/Garage/);return false;};
  await h.card._output('gate');assert.equal(presses(),0);
  await h.card._output('strike');assert.equal(presses(),1);assert.equal(dialogs,1);
  h.window.confirm=()=>{h.card._actionGeneration++;return true;};
  await h.card._output('gate');assert.equal(presses(),1);
  h.window.confirm=()=>true;
  await h.card._output('gate');assert.equal(presses(),2);
});

test('hidden page and detached card close peers, remove listeners, and do not reopen automatically',async()=>{
  const h=harness();await h.live();
  h.document.hidden=true;h.document.dispatch('visibilitychange');await tick();
  assert.equal(h.peers[0].closed,true);assert.equal(h.unsubscribeCount,1);
  await h.card._open();assert.equal(h.peers.length,1);
  h.document.hidden=false;h.document.dispatch('visibilitychange');assert.equal(h.peers.length,1);
  h.card.disconnectedCallback();h.card.connectedCallback();
  assert.equal(h.document.listeners.get('visibilitychange').size,1);
  assert.equal(h.window.listeners.get('pagehide').size,1);
  await h.card._open();assert.equal(h.peers.length,2);
  h.window.dispatch('pagehide');assert.equal(h.peers[1].closed,true);
  h.card.disconnectedCallback();
  assert.equal(h.document.listeners.get('visibilitychange').size,0);
  assert.equal(h.window.listeners.get('pagehide').size,0);
});

test('HA reconnect does not replay the SDP belonging to an existing peer',async()=>{
  const h=harness(), subscriptions=[], offers=[];
  h.hass.connection.subscribeMessage=async(callback,message,options)=>{
    subscriptions.push({callback,message,options});offers.push(message);
    return ()=>{};
  };
  await h.live();
  // HA normally replays subscriptions, including custom player_offer messages.
  for (const subscription of subscriptions) {
    if (subscription.options?.resubscribe!==false) offers.push(subscription.message);
  }
  h.hass.connection.dispatch('ready');await tick();
  assert.equal(offers.length,1);assert.equal(h.peers.length,1);
  h.document.hidden=true;h.document.dispatch('visibilitychange');await tick();
  assert.equal(h.card._pc,null);assert.equal(h.card._hls,null);
  assert.equal(h.calls.some(call=>Array.isArray(call) || call.type==='call_service'),false);
});

test('WebRTC failure closes its peer before HLS and close removes the HLS player',async()=>{
  const h=harness(), peer=await h.live();
  peer.state('failed');await h.card._closePromise;await tick();
  assert.equal(peer.closed,true);assert.equal(h.unsubscribeCount,1);
  const player=h.card._hls;assert.ok(player);
  player.dispatch('load');assert.equal(h.card._connected,true);
  assert.equal(h.q('.mic').disabled,true);
  h.card._close();assert.equal(player.removed,true);
  player.dispatch('load');assert.equal(h.card._connected,false);
  assert.equal(h.timers.size,0);
});

test('browser without WebRTC can use HLS and canceled HLS loading cannot open later',async()=>{
  const h=harness({webrtc:false});await h.card._open();
  assert.ok(h.card._hls);h.card._close();
  const pending=harness({webrtc:false,hls:false});
  const opening=pending.card._open();await tick();
  assert.equal(pending.card._fallbackPending,true);
  pending.card._close();await opening;
  assert.equal(pending.card._hls,null);assert.equal(pending.timers.size,0);
});

test('fullscreen unavailable, denied, and exit errors are handled without unhandled rejection',async()=>{
  const h=harness();await h.card._fullscreen();assert.match(h.card._status,/Plein écran indisponible/);
  h.card.requestFullscreen=()=>Promise.reject(new Error('denied'));
  await h.card._fullscreen();assert.equal(h.card._error,true);
  h.document.fullscreenElement=h.card;h.document.exitFullscreen=()=>Promise.reject(new Error('denied'));
  await h.card._fullscreen();assert.equal(h.card._error,true);
  let exited=false;h.document.exitFullscreen=()=>{exited=true;};await h.card._fullscreen();assert.equal(exited,true);
});

test('late HLS helpers cannot create a camera card after the viewer was closed',async()=>{
  const h=harness({webrtc:false,hls:false}), wait=deferred();let created=0;
  h.window.loadCardHelpers=()=>wait.promise;
  const opening=h.card._open();await tick();h.card._close();await opening;
  wait.resolve({createCardElement(){created++;}});await tick();
  assert.equal(created,0);assert.equal(h.timers.size,0);
});


test('capabilities hide unsupported controls and block direct handlers', async () => {
  const h=harness();
  h.hass.states['camera.front'].attributes.welcomeeye_capabilities={camera:true,live_media:true,downstream_audio:true,talkback:false,strike:false,gate:false,manual_snapshot:false};
  h.card.hass=h.hass;
  for (const control of ['mic','strike','gate','snapshot']) assert.equal(h.q('.'+control).hidden,true);
  assert.equal(h.q('.sound').hidden,false);
  await h.card._toggleMicrophone(); await h.card._output('strike'); await h.card._output('gate'); await h.card._snapshot();
  assert.equal(h.calls.length,0);
});

test('R001 and V1 retain all supported card controls', () => {
  const h=harness();
  h.hass.states['camera.front'].attributes.welcomeeye_capabilities={camera:true,live_media:true,downstream_audio:true,talkback:true,strike:true,gate:true,manual_snapshot:true,local_ring:false};
  h.card.hass=h.hass;
  for (const control of ['sound','mic','strike','gate','snapshot']) assert.equal(h.q('.'+control).hidden,false);
});

test('unsupported camera capability cannot open live media', async () => {
  const h=harness();
  h.hass.states['camera.front'].attributes.welcomeeye_capabilities={camera:false};
  h.card.hass=h.hass;
  await h.card._open();
  assert.equal(h.calls.length,0);
});

test('device language translates controls and preserves custom names and physical routes',async()=>{
  const h=harness();
  h.hass.language='fr';
  h.hass.states['camera.front'].attributes.welcomeeye_language='es';
  h.card.setConfig({entity:'camera.front',channel_1_name:'Rue',strike_1_name:'Maison'});
  await tick();
  assert.equal(h.q('.sound span').textContent,'Sonido desactivado');
  assert.equal(h.q('.snapshot span').textContent,'Foto');
  assert.equal(h.card._channelName(1),'Rue');
  assert.equal(h.card._outputName('strike_1'),'Maison');
  assert.equal(h.calls.some(c=>Array.isArray(c)),false);
  h.hass.states['camera.front'].attributes.welcomeeye_language='en';
  h.card.hass=h.hass;
  await tick();
  assert.equal(h.q('.sound span').textContent,'Sound off');
  assert.equal(h.card._outputName('strike_1'),'Maison');
  h.card.disconnectedCallback();
});

test('automatic card language follows HA while another device can select Spanish',async()=>{
  const h=harness();
  h.hass.language='en';
  h.card.hass=h.hass; await tick();
  assert.equal(h.q('.mic span').textContent,'Microphone off');
  h.hass.states['camera.front'].attributes.welcomeeye_language='es';
  h.card.hass=h.hass; await tick();
  assert.equal(h.q('.mic span').textContent,'Micrófono desactivado');
  assert.equal(h.card._t('Caméra inaccessible'),'Cámara no disponible');
  h.card.disconnectedCallback();
});

function multichannel() {
  const h=harness(), channels=[{channel:1,entity_id:'camera.front',label:'Entrée 1',confirmed:true},
    {channel:2,entity_id:'camera.renamed_secondary',label:'Entrée 2',confirmed:true}];
  h.hass.states['camera.front'].attributes.welcomeeye_capabilities={camera:true,live_media:true,downstream_audio:true,talkback:true,strike:true,gate:true};
  h.hass.states['camera.front'].attributes.welcomeeye_channel=1;
  h.hass.states['camera.renamed_secondary']={state:'idle',attributes:{welcomeeye_player:true,welcomeeye_channel:2,
    welcomeeye_capabilities:{camera:true,live_media:true,downstream_audio:true,talkback:false,strike:false,gate:false}}};
  h.stop=async()=>({stopped:true});h.subscriptions=[];
  h.hass.callWS=async message=>{
    h.calls.push(message);
    if (message.type==='welcomeeye_local/player_stop') return h.stop(message);
    return {...h.settings,channels,primary_entity_id:'camera.front',buttons_channel:1,stop_supported:true,
      microphone_allowed:message.entity_id==='camera.front'};
  };
  h.hass.connection.subscribeMessage=async (callback,message)=>{
    const subscription={callback,message,unsubscribed:false,token:String(h.subscriptions.length+1).padStart(32,'0')};
    h.subscriptions.push(subscription);
    callback({type:'session',session_id:subscription.token});
    return ()=>{subscription.unsubscribed=true;};
  };
  h.card.hass=h.hass;
  return h;
}

test('metadata discovers renamed secondary without media I/O and names stay editable',async()=>{
  const h=multichannel();await tick();
  assert.equal(h.peers.length,0);
  assert.equal(h.subscriptions.length,0);
  assert.equal(h.q('.channels').hidden,false);
  assert.equal(h.q('.channel-2').textContent,'Entrée 2');
  h.card.setConfig({entity:'camera.front',channel_1_name:'Rue',channel_2_name:'Jardin <script>'});
  assert.equal(h.q('.channel-1').textContent,'Rue');
  assert.equal(h.q('.channel-2').textContent,'Jardin <script>');
  assert.equal(h.q('.strike span').textContent,'Portillon 1');
  assert.equal(h.q('.gate span').textContent,'Portail 1');
  h.card.hass=h.hass;h.card.hass=h.hass;await tick();
  assert.equal(h.calls.filter(value=>value.type==='welcomeeye_local/player_config').length,1);
  assert.throws(()=>h.card.setConfig({entity:'camera.front',channel_2_name:{}}),/Nom d’entrée invalide/);
});

test('switching channels cancels a pending open without surfacing an error on the new viewer',async()=>{
  for (const failed of [false,true]) {
    const h=multichannel();await tick();
    const pending=deferred(), call=h.hass.callWS;
    h.hass.callWS=message=>message.type==='welcomeeye_local/player_config' && message.entity_id==='camera.front'
      ? pending.promise : call(message);
    const opening=h.card._open();
    await h.card._selectChannel(2);await opening;
    assert.equal(h.card._entity(),'camera.renamed_secondary');
    assert.equal(h.peers.length,1);assert.equal(h.subscriptions.length,1);
    assert.equal(h.subscriptions[0].message.entity_id,'camera.renamed_secondary');
    assert.equal(h.card._error,false);assert.equal(h.card._openSettingsRequest,null);
    const status=h.card._status, settings=h.card._settings;
    if (failed) pending.reject(new Error('obsolete channel metadata'));
    else pending.resolve(h.settings);
    await tick();
    assert.equal(h.card._status,status);assert.equal(h.card._settings,settings);
    assert.equal(h.calls.filter(Array.isArray).length,0);
    assert.equal(h.peers[0].channel.sent.some(message=>message.enabled===true),false);
    await h.card._close();
  }
});

test('switch stops mic and waits server release before opening secondary; no output replay',async()=>{
  const h=multichannel();await tick();await h.live();
  const release=deferred(), input=track();h.stop=()=>release.promise;
  h.card._local=new Stream([input]);h.card._mic=true;
  const switching=h.card._selectChannel(2);await tick();
  assert.equal(input.stopped,true);
  assert.equal(h.peers[0].closed,true);
  assert.equal(h.peers.length,1);
  assert.equal(h.calls.filter(value=>value.type==='welcomeeye_local/player_stop').length,1);
  assert.equal(h.subscriptions[0].unsubscribed,false);
  await h.card._selectChannel(1);
  release.resolve({stopped:true});await switching;
  assert.equal(h.subscriptions[0].unsubscribed,true);
  assert.equal(h.peers.length,2);
  assert.equal(h.card._entity(),'camera.renamed_secondary');
  assert.equal(h.card._config.entity,'camera.front');
  assert.equal(h.subscriptions[1].message.entity_id,'camera.renamed_secondary');
  assert.equal(h.q('.mic').hidden,true);
  assert.equal(h.q('.sound').hidden,false);
  assert.equal(h.q('.strike').hidden,false);
  assert.equal(h.calls.filter(Array.isArray).length,0);
  const status=h.card._status;
  h.subscriptions[0].callback({type:'error',message:'stale failure'});
  assert.equal(h.card._status,status);
  await h.card._close();
});

test('hiding page during switch prevents late secondary open',async()=>{
  const h=multichannel();await tick();await h.live();
  const release=deferred();h.stop=()=>release.promise;
  const switching=h.card._selectChannel(2);await tick();
  h.document.hidden=true;h.document.dispatch('visibilitychange');
  release.resolve({stopped:true});await switching;
  assert.equal(h.peers.length,1);
  assert.equal(h.card._entity(),'camera.front');
  assert.equal(h.card._switching,false);
});

test('legacy HLS switching closes the player without claiming upstream release or opening another channel',async()=>{
  const h=multichannel();await tick();await h.live();
  h.peers[0].state('failed');await h.card._closePromise;await tick();
  const hls=h.card._hls;assert.ok(hls);
  hls.dispatch('load');assert.equal(h.card._connected,true);
  const offers=h.subscriptions.length, stops=h.calls.filter(value=>value.type==='welcomeeye_local/player_stop').length;
  await h.card._selectChannel(2);
  assert.equal(hls.removed,true);
  assert.equal(h.card._entity(),'camera.front');
  assert.equal(h.subscriptions.length,offers);
  assert.equal(h.calls.filter(value=>value.type==='welcomeeye_local/player_stop').length,stops);
  assert.equal(h.calls.filter(Array.isArray).length,0);
  assert.match(h.card._status,/libération du flux/);
  assert.equal(h.card._hls,null);
  assert.equal(h.card._switching,false);
});

test('secondary HLS refuses cross-channel output when upstream release cannot be acknowledged',async()=>{
  const h=multichannel();await tick();await h.live();
  await h.card._selectChannel(2);h.peers[1].state('connected');
  h.peers[1].state('failed');await h.card._closePromise;await tick();
  const hls=h.card._hls;assert.ok(hls);hls.dispatch('load');
  await h.card._output('strike');
  assert.equal(h.card._hls,null);
  assert.equal(hls.removed,true);
  assert.equal(h.calls.filter(Array.isArray).length,0);
  assert.equal(h.q('.strike').hidden,false);
  assert.match(h.card._status,/Libération du flux non confirmée/);
});

test('failed server stop blocks channel switch without a second media request',async()=>{
  const h=multichannel();await tick();await h.live();
  h.stop=async()=>{throw new Error('not closed');};
  await h.card._selectChannel(2);
  assert.equal(h.peers.length,1);
  assert.equal(h.card._entity(),'camera.front');
  assert.match(h.card._status,/Fermeture.*non confirmée/);
  assert.equal(h.subscriptions[0].unsubscribed,true);
  assert.equal(h.calls.filter(Array.isArray).length,0);
});

test('primary commands remain available on secondary and wait for release before one fixed-target action',async()=>{
  const h=multichannel();await tick();await h.live();
  await h.card._selectChannel(2);h.peers[1].state('connected');
  assert.equal(h.q('.strike span').textContent,'Portillon 1');
  assert.equal(h.q('.strike').hidden,false);assert.equal(h.q('.gate').hidden,false);
  const stops=h.calls.filter(value=>value.type==='welcomeeye_local/player_stop').length;
  const release=deferred();h.stop=()=>release.promise;
  const output=h.card._output('gate');await h.card._output('gate');await tick();
  assert.equal(h.calls.filter(Array.isArray).length,0);
  assert.equal(h.calls.filter(value=>value.type==='welcomeeye_local/player_stop').length,stops+1);
  assert.equal(h.peers[1].closed,true);
  release.resolve({stopped:true});
  await output;
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.filter(Array.isArray))),[['button','press',{entity_id:'button.gate'}]]);
  assert.equal(h.peers.length,2);
  assert.equal(h.card._entity(),'camera.renamed_secondary');
  assert.equal(h.card._connected,false);
  assert.equal(h.card._mic,false);
});

test('returning to primary restores only primary commands without any automatic output',async()=>{
  const h=multichannel();await tick();await h.live();
  await h.card._selectChannel(2);h.peers[1].state('connected');
  await h.card._selectChannel(1);h.peers[2].state('connected');
  assert.equal(h.q('.strike').hidden,false);assert.equal(h.q('.gate').hidden,false);
  assert.equal(h.q('.strike-2').hidden,true);assert.equal(h.q('.gate-2').hidden,true);
  assert.equal(h.calls.filter(Array.isArray).length,0);
});

test('stop waits for its own late session token and never touches new viewer',async()=>{
  const h=multichannel();await tick();let callback;
  h.hass.connection.subscribeMessage=async handler=>{callback=handler;return ()=>{};};
  await h.live();
  const closing=h.card._close();await tick();
  assert.equal(h.calls.filter(value=>value.type==='welcomeeye_local/player_stop').length,0);
  callback({type:'session',session_id:'a'.repeat(32)});await closing;
  const stop=h.calls.find(value=>value.type==='welcomeeye_local/player_stop');
  assert.equal(stop.session_id,'a'.repeat(32));
  assert.equal(stop.entity_id,'camera.front');
});

test('session token received after stop timeout cannot issue an out-of-budget stop',async()=>{
  const h=multichannel();await tick();let callback, unsubscribed=false;
  h.hass.connection.subscribeMessage=async handler=>{callback=handler;return ()=>{unsubscribed=true;};};
  await h.live();
  const closing=h.card._close();await tick();
  h.fire(30000);assert.equal(await closing,false);
  assert.equal(unsubscribed,true);
  callback({type:'session',session_id:'b'.repeat(32)});await tick();
  assert.equal(h.calls.filter(value=>value.type==='welcomeeye_local/player_stop').length,0);
  assert.equal(h.peers.length,1);
});

test('missing secondary or insufficient permission keeps single-camera selector hidden',async()=>{
  const h=multichannel();await tick();
  h.card._applySettings({...h.settings,channels:[{channel:1,entity_id:'camera.front',label:'Entrée 1'}]},'camera.front');
  assert.equal(h.q('.channels').hidden,true);
  await h.card._selectChannel(2);
  assert.equal(h.peers.length,0);
});

test('enabling second camera refreshes cached metadata without a page reload or media request',async()=>{
  const h=multichannel();await tick();
  let enabled=false;
  const secondary=h.hass.states['camera.renamed_secondary'];delete h.hass.states['camera.renamed_secondary'];
  h.hass.states['camera.front'].attributes.welcomeeye_multichannel_available=false;
  const channels=[{channel:1,entity_id:'camera.front'}, {channel:2,entity_id:'camera.renamed_secondary'}];
  h.hass.callWS=async message=>{h.calls.push(message);return {...h.settings,channels:enabled ? channels : channels.slice(0,1)};};
  h.card.hass=h.hass;await tick();assert.equal(h.q('.channels').hidden,true);
  enabled=true;h.hass.states['camera.front'].attributes.welcomeeye_multichannel_available=true;
  h.card.hass=h.hass;await tick();assert.equal(h.q('.channels').hidden,false);
  h.hass.states['camera.renamed_secondary']=secondary;h.card.hass=h.hass;await tick();
  const calls=h.calls.length;h.card.hass=h.hass;h.card.hass=h.hass;await tick();
  assert.equal(h.calls.length,calls);
  assert.equal(h.subscriptions.length,0);assert.equal(h.peers.length,0);
  assert.equal(h.calls.filter(Array.isArray).length,0);
});

test('late camera loading and HA reconnect retry metadata once without polling',async()=>{
  const h=multichannel();await tick();
  const secondary=h.hass.states['camera.renamed_secondary'];delete h.hass.states['camera.renamed_secondary'];
  let fail=true;
  const call=h.hass.callWS;h.hass.callWS=async message=>{if (fail) {h.calls.push(message);throw new Error('loading');}return call(message);};
  h.card.hass=h.hass;await tick();const failedCalls=h.calls.length;
  h.card.hass=h.hass;await tick();assert.equal(h.calls.length,failedCalls);
  fail=false;h.hass.states['camera.renamed_secondary']=secondary;
  h.card.hass=h.hass;await tick();assert.equal(h.calls.length,failedCalls+1);
  h.hass.connection.dispatch('ready');await tick();assert.equal(h.calls.length,failedCalls+2);
  h.hass.connection.connected=false;h.card.hass=h.hass;await tick();assert.equal(h.calls.length,failedCalls+2);
  h.hass.connection.connected=true;h.card.hass=h.hass;await tick();assert.equal(h.calls.length,failedCalls+3);
  h.card.disconnectedCallback();assert.equal(h.hass.connection.listeners.get('ready').size,0);
  h.card.connectedCallback();await tick();assert.equal(h.hass.connection.listeners.get('ready').size,1);
  assert.equal(h.peers.length,0);
});

test('new output entity metadata and changed connection invalidate configuration cache',async()=>{
  const h=multichannel();await tick();const before=h.calls.length;
  h.hass.states['button.named_by_user']={state:'unknown',attributes:{welcomeeye_output_target:'strike_2'}};
  h.card.hass=h.hass;await tick();assert.equal(h.calls.length,before+1);
  h.hass.states['button.named_by_user'].state='2026-10-10T12:00:00';h.card.hass=h.hass;await tick();
  const ready=h.calls.length;h.hass.states['button.named_by_user'].state='2026-10-10T12:00:01';h.card.hass=h.hass;await tick();
  assert.equal(h.calls.length,ready);
  const old=h.hass.connection;h.hass.connection=Object.assign(new Events(),{...old,listeners:new Map()});
  h.card.hass=h.hass;await tick();assert.equal(h.calls.length,ready+1);
  assert.equal(old.listeners.get('ready').size,0);
  assert.equal(h.peers.length,0);assert.equal(h.calls.filter(Array.isArray).length,0);
});

test('transient metadata failure recovers with unchanged entities and never starts media',async()=>{
  const h=multichannel();await tick();const call=h.hass.callWS;let attempts=0;
  h.hass.callWS=async message=>{attempts++;if(attempts===1) throw new Error('temporary');return call(message);};
  h.hass.connection.dispatch('ready');await tick();assert.equal(attempts,1);
  h.card.hass=h.hass;await tick();assert.equal(attempts,1);
  h.fire(1000);await tick();assert.equal(attempts,2);
  assert.equal(h.q('.channels').hidden,false);
  h.fire(3000);await tick();assert.equal(attempts,2);
  assert.equal(h.peers.length,0);assert.equal(h.calls.filter(Array.isArray).length,0);
});

test('metadata retries are bounded and cancelled on detach or permission refusal',async()=>{
  const h=multichannel();await tick();let attempts=0;
  h.hass.callWS=async()=>{attempts++;throw new Error('temporary');};
  h.hass.connection.dispatch('ready');await tick();
  h.fire(1000);await tick();h.fire(3000);await tick();
  for(let i=0;i<5;i++){h.card.hass=h.hass;h.fire(1000);h.fire(3000);await tick();}
  assert.equal(attempts,3);assert.match(h.card._status,/indisponibles/);
  h.hass.connection.dispatch('ready');await tick();h.card.disconnectedCallback();
  h.fire(1000);await tick();assert.equal(attempts,4);
  h.hass.callWS=async()=>{attempts++;throw {code:'unauthorized'};};
  h.card.connectedCallback();await tick();h.fire(1000);h.fire(3000);await tick();
  assert.equal(attempts,5);assert.match(h.card._status,/non autorisé/);
  assert.equal(h.peers.length,0);assert.equal(h.calls.filter(Array.isArray).length,0);
});

test('hung metadata request expires and its late result cannot replace recovered settings',async()=>{
  const h=multichannel();await tick();const call=h.hass.callWS,late=deferred();let attempts=0;
  h.hass.callWS=message=>++attempts===1 ? late.promise : call(message);
  h.hass.connection.dispatch('ready');await tick();h.fire(5000);await tick();
  h.fire(1000);await tick();assert.equal(attempts,2);
  const fresh=h.card._settings;late.resolve({channels:[],outputs:{}});await tick();
  assert.equal(h.card._settings,fresh);assert.equal(h.q('.channels').hidden,false);
  assert.equal(h.peers.length,0);
});

test('Connect 3 photo requires a voluntarily opened live video and targets the selected camera',async()=>{
  const h=multichannel();await tick();
  h.hass.states['camera.front'].attributes.welcomeeye_snapshot_requires_live=true;
  h.hass.states['camera.front'].attributes.welcomeeye_capabilities.manual_snapshot=true;
  h.card.hass=h.hass;assert.equal(h.q('.snapshot').disabled,true);
  await h.card._snapshot();assert.equal(h.calls.filter(Array.isArray).length,0);
  assert.match(h.card._status,/Ouvrez le direct/);
  await h.card._open();h.peers[0].state('connected');await tick();
  assert.equal(h.q('.snapshot').disabled,false);
  const peers=h.peers.length;await h.card._snapshot();assert.equal(h.peers.length,peers);
});

test('R002 Photo follows the backend capability and saves once without changing the active viewer',async()=>{
  const h=harness(),attrs=h.hass.states['camera.front'].attributes;
  attrs.welcomeeye_capabilities={camera:true,live_media:true,downstream_audio:true,talkback:true,manual_snapshot:false};
  attrs.welcomeeye_snapshot_requires_live=true;
  h.card.hass=h.hass;
  assert.equal(h.q('.snapshot').hidden,true);
  await h.q('.snapshot').onclick();
  assert.equal(h.calls.filter(call=>call.service==='capture_snapshot').length,0);
  attrs.welcomeeye_capabilities.manual_snapshot=true;h.card.hass=h.hass;
  assert.equal(h.q('.snapshot').hidden,false);
  assert.equal(h.q('.snapshot').disabled,true);
  await h.q('.snapshot').onclick();
  assert.equal(h.peers.length,0);
  assert.equal(h.calls.filter(call=>call.service==='capture_snapshot').length,0);
  const peer=await h.live(),local=new Stream([track()]),pending=deferred();
  h.card._local=local;h.card._mic=true;h.card._video.muted=false;
  const previous=h.hass.callWS;
  h.hass.callWS=message=>{
    if(message.type!=='call_service') return previous(message);
    h.calls.push(message);return pending.promise;
  };
  const capture=h.q('.snapshot').onclick();
  await h.q('.snapshot').onclick();
  assert.equal(h.q('.snapshot').disabled,true);
  const captures=h.calls.filter(call=>call.service==='capture_snapshot');
  assert.equal(captures.length,1);
  assert.equal(captures[0].domain,'welcomeeye_local');
  assert.equal(captures[0].target.entity_id,'camera.front');
  assert.equal(captures[0].service_data.save_to_media,true);
  pending.resolve({response:{'camera.front':{saved:true}}});await capture;
  assert.equal(h.card._status,'Photo enregistrée');
  assert.equal(h.card._pc,peer);
  assert.equal(h.card._local,local);
  assert.equal(h.card._mic,true);
  assert.equal(h.card._video.muted,false);
  assert.equal(h.peers.length,1);
  assert.equal(peer.closed,undefined);
  assert.equal(local.getTracks()[0].stopped,false);
  assert.equal(h.calls.filter(call=>call.type==='welcomeeye_local/player_stop').length,0);
  assert.equal(h.calls.filter(Array.isArray).length,0);
});

test('R002 multichannel Photo targets the selected registered camera and never opens a second viewer',async()=>{
  const h=multichannel();await tick();
  for(const entity of ['camera.front','camera.renamed_secondary']) {
    const attrs=h.hass.states[entity].attributes;
    attrs.welcomeeye_capabilities.manual_snapshot=true;
    attrs.welcomeeye_snapshot_requires_live=true;
  }
  const previous=h.hass.callWS;
  h.hass.callWS=message=>{
    if(message.type!=='call_service') return previous(message);
    h.calls.push(message);return Promise.resolve({response:{[message.target.entity_id]:{saved:true}}});
  };
  h.card.hass=h.hass;await h.live();
  await h.card._selectChannel(2);h.peers[1].state('connected');await tick();
  const peers=h.peers.length,offers=h.subscriptions.length,stops=h.calls.filter(call=>call.type==='welcomeeye_local/player_stop').length;
  assert.equal(h.q('.snapshot').hidden,false);
  assert.equal(h.q('.snapshot').disabled,false);
  await h.q('.snapshot').onclick();
  const captures=h.calls.filter(call=>call.service==='capture_snapshot');
  assert.equal(captures.length,1);
  assert.equal(captures[0].target.entity_id,'camera.renamed_secondary');
  assert.equal(h.peers.length,peers);
  assert.equal(h.subscriptions.length,offers);
  assert.equal(h.calls.filter(call=>call.type==='welcomeeye_local/player_stop').length,stops);
  assert.equal(h.calls.filter(Array.isArray).length,0);
});

test('R002 Photo reports a backend permission refusal without retrying or claiming a saved file',async()=>{
  const h=harness(),attrs=h.hass.states['camera.front'].attributes;
  attrs.welcomeeye_capabilities={camera:true,live_media:true,manual_snapshot:true};
  attrs.welcomeeye_snapshot_requires_live=true;h.card.hass=h.hass;
  const peer=await h.live(),previous=h.hass.callWS;
  h.hass.callWS=message=>{
    if(message.type!=='call_service') return previous(message);
    h.calls.push(message);return Promise.reject({code:'unauthorized',message:'Not authorized'});
  };
  await h.q('.snapshot').onclick();
  assert.equal(h.calls.filter(call=>call.service==='capture_snapshot').length,1);
  assert.match(h.card._status,/autoris|authorized/i);
  assert.notEqual(h.card._status,'Photo enregistrée');
  assert.equal(h.card._snapshotBusy,false);
  assert.equal(h.card._pc,peer);
  assert.equal(peer.closed,undefined);
});

test('selected entity reload and old metadata response cannot restore stale controls',async()=>{
  const h=multichannel();await tick();const state=h.hass.states['camera.front'],before=h.calls.length;
  delete h.hass.states['camera.front'];h.card.hass=h.hass;await tick();
  h.hass.states['camera.front']=state;h.card.hass=h.hass;await tick();
  assert.equal(h.calls.length,before+1);
  const delayed=deferred(),current=h.hass.callWS;
  h.hass.callWS=()=>delayed.promise;h.hass.connection.dispatch('ready');await tick();
  h.hass.callWS=current;h.hass.connection.dispatch('ready');await tick();
  const fresh=h.card._settings;
  delayed.resolve({channels:[],outputs:{}});await tick();
  assert.equal(h.card._settings,fresh);
  assert.equal(h.q('.channels').hidden,false);
  assert.equal(h.peers.length,0);assert.equal(h.calls.filter(Array.isArray).length,0);
});

function fourOutputs(h) {
  const outputs={strike_1:{entity_id:'button.strike',channel:1,output:1,validation_status:'existing'},
    gate_1:{entity_id:'button.gate',channel:1,output:2,validation_status:'existing'},
    strike_2:{entity_id:'button.user_named_secondary_strike',channel:2,output:1,validation_status:'hardware_pending'},
    gate_2:{entity_id:'button.user_named_secondary_gate',channel:2,output:2,validation_status:'hardware_pending'}};
  h.settings.outputs=outputs;
  for (const [target,descriptor] of Object.entries(outputs)) h.hass.states[descriptor.entity_id]={state:'unknown',attributes:{welcomeeye_output_target:target}};
  h.card.hass=h.hass;return outputs;
}

test('six independent names are presentation only and rendered as text including accessibility labels',async()=>{
  const h=multichannel(), outputs=fourOutputs(h);await tick();
  h.card.setConfig({entity:'camera.front',channel_1_name:'Rue',channel_2_name:'Jardin',
    strike_1_name:'Petit portillon',strike_2_name:'<img onerror=bad>',gate_1_name:'Garage',gate_2_name:'Grand portail'});
  assert.equal(h.q('.channel-1').textContent,'Rue');assert.equal(h.q('.channel-2').textContent,'Jardin');
  assert.equal(h.q('.strike span').textContent,'Petit portillon');assert.equal(h.q('.gate span').textContent,'Garage');
  assert.equal(h.q('.strike-2 span').textContent,'<img onerror=bad> · à vérifier');
  assert.equal(h.q('.gate-2 span').textContent,'Grand portail · à vérifier');
  assert.equal(h.q('.strike-2').attrs['aria-label'],'Commander <img onerror=bad> — Jardin · à vérifier');
  assert.equal(h.card._outputConfig('strike_2').entity_id,outputs.strike_2.entity_id);
  assert.equal(h.calls.filter(Array.isArray).length,0);
  for (const field of ['channel_1_name','channel_2_name','strike_1_name','strike_2_name','gate_1_name','gate_2_name']) {
    assert.throws(()=>h.card.setConfig({entity:'camera.front',[field]:'x'.repeat(65)}),/64 caractères/);
  }
});

test('editor preserves hidden secondary names while only showing applicable fields',()=>{
  const h=harness(), Editor=h.registered.get('welcomeeye-card-editor'),editor=new Editor(),changes=[];
  editor.addEventListener('config-changed',event=>changes.push(event.detail.config));
  editor.setConfig({entity:'camera.front',strike_2_name:'Conservé',gate_2_name:'Jardin'});editor.hass=h.hass;
  for (const field of ['channel-2-name','strike-2-name','gate-2-name']) assert.equal(editor.shadowRoot.querySelector('.'+field+'-row').hidden,true);
  const name=editor.shadowRoot.querySelector('.strike-1-name');name.value='Portillon rue';name.dispatch('input',{target:name});
  assert.equal(changes[0].strike_2_name,'Conservé');assert.equal(changes[0].gate_2_name,'Jardin');
  h.hass.states['camera.front'].attributes.welcomeeye_multichannel_available=true;editor.hass=h.hass;
  assert.equal(editor.shadowRoot.querySelector('.strike-2-name-row').hidden,false);
  assert.equal(editor.shadowRoot.querySelector('.strike-2-name').value,'Conservé');
  h.hass.states['camera.front'].attributes.welcomeeye_multichannel_available=false;editor.hass=h.hass;
  assert.equal(editor._config.strike_2_name,'Conservé');
});

test('editor renders six labeled native inputs without requiring removed HA text fields',()=>{
  const h=harness(), Editor=h.registered.get('welcomeeye-card-editor'),editor=new Editor();
  editor.setConfig({entity:'camera.front',gate_1_name:'<img onerror=bad>'});editor.hass=h.hass;
  assert.equal(h.registered.has('ha-textfield'),false);
  assert.equal(h.registered.has('ha-input'),false);
  const html=editor.shadowRoot.innerHTML;
  assert.doesNotMatch(html,/<ha-(?:textfield|input)\b/);
  assert.equal((html.match(/<input type="text"/g) || []).length,6);
  for (const field of ['channel-1-name','channel-2-name','strike-1-name','strike-2-name','gate-1-name','gate-2-name']) {
    assert.match(html,new RegExp('<label class="'+field+'-row"><span>[^<]+</span><input type="text" class="'+field+'" maxlength="64"'));
    assert.equal(editor.shadowRoot.querySelector('.'+field).maxLength,64);
  }
  assert.equal(editor.shadowRoot.querySelector('.gate-1-name').value,'<img onerror=bad>');
  assert.doesNotMatch(html,/<img/);
});

test('editor config echoes preserve input identity and save names as bounded presentation text',()=>{
  const h=harness(), Editor=h.registered.get('welcomeeye-card-editor'),editor=new Editor(),changes=[];
  const original={entity:'camera.front',name:'Interphone',gate_2_name:'Jardin'};
  editor.setConfig(original);editor.hass=h.hass;
  editor.addEventListener('config-changed',event=>{changes.push(event);editor.setConfig(event.detail.config);});
  const input=editor.shadowRoot.querySelector('.strike-1-name');
  input.value='Portillon de la rue';input.selectionStart=9;input.selectionEnd=11;
  input.dispatch('input',{target:input});
  assert.equal(editor.shadowRoot.querySelector('.strike-1-name'),input);
  assert.equal(input.selectionStart,9);assert.equal(input.selectionEnd,11);
  assert.equal(changes[0].bubbles,true);assert.equal(changes[0].composed,true);
  assert.equal(changes[0].detail.config.strike_1_name,'Portillon de la rue');
  assert.equal(changes[0].detail.config.entity,original.entity);
  assert.equal(changes[0].detail.config.name,original.name);
  assert.equal(changes[0].detail.config.gate_2_name,'Jardin');
  assert.equal(original.strike_1_name,undefined);
  input.value='x'.repeat(80);input.dispatch('input',{target:input});
  assert.equal(changes.at(-1).detail.config.strike_1_name,'x'.repeat(64));
  assert.equal(input.value.length,64);
  input.value='';input.dispatch('input',{target:input});
  assert.equal(changes.at(-1).detail.config.strike_1_name,'');
  assert.equal(h.calls.length,0);
});

test('each camera exposes all authorized targets and keeps names and fixed routing across switches',async()=>{
  const h=multichannel();fourOutputs(h);await tick();await h.live();
  h.card.setConfig({entity:'camera.front',strike_2_name:'Portillon jardin'});
  for (const selector of ['.strike','.gate','.strike-2','.gate-2']) assert.equal(h.q(selector).hidden,false);
  assert.equal(h.calls.filter(Array.isArray).length,0);
  await h.card._selectChannel(2);h.peers[1].state('connected');
  for (const selector of ['.strike','.gate','.strike-2','.gate-2']) assert.equal(h.q(selector).hidden,false);
  await h.card._output('strike_2');
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.find(Array.isArray))),['button','press',{entity_id:'button.user_named_secondary_strike'}]);
  assert.equal(h.calls.filter(Array.isArray).length,1);assert.equal(h.peers.length,2);
  assert.match(h.card._status,/Portillon jardin.*vérifiez le résultat physique/);
});

test('stale or unauthorized secondary command never sends or falls back to primary',async()=>{
  const h=multichannel(),outputs=fourOutputs(h);await tick();await h.live();
  await h.card._selectChannel(2);h.peers[1].state('connected');
  delete outputs.gate_2;h.card._render();assert.equal(h.q('.gate-2').hidden,true);
  await h.card._output('gate_2');assert.equal(h.calls.filter(Array.isArray).length,0);
  outputs.strike_2.channel=1;await h.card._output('strike_2');assert.equal(h.calls.filter(Array.isArray).length,0);
  outputs.strike_2.channel=2;
  h.document.hidden=true;
  await h.card._output('strike_2');
  assert.equal(h.calls.filter(Array.isArray).length,0);
});

test('secondary gate and strike remain distinct in an existing secondary viewer',async()=>{
  const h=multichannel();fourOutputs(h);await tick();await h.live();await h.card._selectChannel(2);
  h.peers[1].state('connected');const stopCount=h.calls.filter(value=>value.type==='welcomeeye_local/player_stop').length;
  await h.card._output('strike_2');await h.card._output('gate_2');
  const sent=h.calls.filter(Array.isArray).map(value=>value[2].entity_id);
  assert.deepEqual(sent,['button.user_named_secondary_strike','button.user_named_secondary_gate']);
  assert.equal(h.calls.filter(value=>value.type==='welcomeeye_local/player_stop').length,stopCount);
  assert.equal(h.q('.mic').hidden,true);await h.card._close();
});

test('a gate-only configuration hides the unused strike on both camera views',async()=>{
  const h=multichannel(),outputs=fourOutputs(h);
  for (const target of ['strike_1','strike_2','gate_2']) delete outputs[target];
  await tick();
  for (const selector of ['.strike','.strike-2','.gate-2']) assert.equal(h.q(selector).hidden,true);
  assert.equal(h.q('.gate').hidden,false);assert.equal(h.q('.gate').disabled,false);
  await h.card._selectChannel(2);await tick();
  for (const selector of ['.strike','.strike-2','.gate-2']) assert.equal(h.q(selector).hidden,true);
  assert.equal(h.q('.gate').hidden,false);assert.equal(h.q('.gate').disabled,false);
  assert.equal(h.calls.filter(Array.isArray).length,0);assert.equal(h.peers.length,0);
});

test('all four output enable choices are independent and never start a video',async()=>{
  for (const target of ['strike_1','gate_1','strike_2','gate_2']) {
    const h=multichannel(),outputs=fourOutputs(h),enabled=outputs[target];
    for (const key of Object.keys(outputs)) if (key!==target) delete outputs[key];
    await tick();
    const selectors={strike_1:'.strike',gate_1:'.gate',strike_2:'.strike-2',gate_2:'.gate-2'};
    for (const [key,selector] of Object.entries(selectors)) assert.equal(h.q(selector).hidden,key!==target);
    await h.card._selectChannel(2);await tick();
    for (const [key,selector] of Object.entries(selectors)) assert.equal(h.q(selector).hidden,key!==target);
    await h.card._output(target);
    assert.deepEqual(JSON.parse(JSON.stringify(h.calls.filter(Array.isArray))),[['button','press',{entity_id:enabled.entity_id}]]);
    assert.equal(h.peers.length,0);assert.equal(h.subscriptions.length,0);
    assert.equal(h.card._entity(),'camera.renamed_secondary');
  }
});

test('cross-channel output stops microphone before release and never automatically reopens selected video',async()=>{
  const h=multichannel();fourOutputs(h);await tick();await h.live();
  const input=track();h.card._local=new Stream([input]);h.card._mic=true;
  const release=deferred();h.stop=()=>release.promise;
  const output=h.card._output('strike_2');await tick();
  assert.equal(input.stopped,true);assert.equal(h.peers[0].closed,true);
  assert.equal(h.calls.filter(Array.isArray).length,0);
  assert.equal(h.q('.open').disabled,true);
  await h.card._open();assert.equal(h.peers.length,1);
  release.resolve({stopped:true});await output;
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.filter(Array.isArray))),[['button','press',{entity_id:'button.user_named_secondary_strike'}]]);
  assert.equal(h.peers.length,1);assert.equal(h.card._entity(),'camera.front');
  assert.equal(h.card._connected,false);assert.equal(h.card._mic,false);
});

test('reconfiguration revoking an output during cross-channel release blocks the queued physical action',async()=>{
  const h=multichannel(),outputs=fourOutputs(h);await tick();await h.live();
  const release=deferred();h.stop=()=>release.promise;
  const output=h.card._output('gate_2');await tick();
  delete outputs.gate_2;release.resolve({stopped:true});await output;
  assert.equal(h.q('.gate-2').hidden,true);
  assert.equal(h.calls.filter(Array.isArray).length,0);
  assert.match(h.card._status,/désactivée ou modifiée/);
  assert.equal(h.peers.length,1);
});

test('cross-channel release failure or timeout sends no command and has no automatic retry',async()=>{
  for (const timeout of [false,true]) {
    const h=multichannel();fourOutputs(h);await tick();await h.live();
    h.stop=timeout ? ()=>new Promise(()=>{}) : async()=>({stopped:false});
    const output=h.card._output('strike_2');await tick();
    if (timeout) {h.fire(30000);await tick();}
    await output;
    assert.equal(h.calls.filter(Array.isArray).length,0);
    assert.match(h.card._status,/Fermeture du lecteur non confirmée/);
    assert.equal(h.card._outputBusy,null);
    h.fire(1000);h.fire(3000);await tick();
    assert.equal(h.calls.filter(Array.isArray).length,0);assert.equal(h.peers.length,1);
  }
});

test('hiding or removing the card during cross-channel release cancels the pending output',async()=>{
  for (const remove of [false,true]) {
    const h=multichannel();fourOutputs(h);await tick();await h.live();
    const release=deferred();h.stop=()=>release.promise;
    const output=h.card._output('gate_2');await tick();
    if (remove) {h.card.isConnected=false;h.card.disconnectedCallback();}
    else {h.document.hidden=true;h.document.dispatch('visibilitychange');}
    release.resolve({stopped:true});await output;
    assert.equal(h.calls.filter(Array.isArray).length,0);assert.equal(h.peers.length,1);
    assert.equal(h.card._outputBusy,null);
  }
});

test('an old DOM click cannot execute after a camera switch or a replacement config',async()=>{
  const h=multichannel();fourOutputs(h);await tick();
  const oldClick=h.q('.gate').onclick;
  await h.card._selectChannel(2);await tick();
  await oldClick();assert.equal(h.calls.filter(Array.isArray).length,0);
  await h.q('.gate').onclick();assert.equal(h.calls.filter(Array.isArray).length,1);
  const oldSecondaryClick=h.q('.strike-2').onclick;
  h.card.setConfig({entity:'camera.front'});
  h.card._selectedEntity='camera.front';h.card._render();
  await oldSecondaryClick();assert.equal(h.calls.filter(Array.isArray).length,1);
});

test('permission or missing metadata after release cannot execute or fall back to an output',async()=>{
  for (const forbidden of [false,true]) {
    const h=multichannel();fourOutputs(h);await tick();await h.live();
    const release=deferred();h.stop=()=>release.promise;
    const output=h.card._output('strike_2');await tick();
    const original=h.hass.callWS;
    h.hass.callWS=message=>message.type==='welcomeeye_local/player_config'
      ? (forbidden ? Promise.reject({code:'unauthorized',message:'forbidden'}) : Promise.resolve({...h.settings,channels:[],outputs:{}}))
      : original(message);
    release.resolve({stopped:true});await output;
    assert.equal(h.calls.filter(Array.isArray).length,0);assert.equal(h.peers.length,1);
    assert.equal(h.card._outputBusy,null);
  }
});

test('a queued metadata request is canceled before callWS when the card detaches',async()=>{
  const h=multichannel();
  h.card.disconnectedCallback();await tick();
  assert.equal(h.calls.filter(value=>value.type==='welcomeeye_local/player_config').length,0);
  assert.equal(h.peers.length,0);assert.equal(h.calls.filter(Array.isArray).length,0);
});

test('late photo success or error cannot replace the newly selected camera status',async()=>{
  for (const failed of [false,true]) {
    const h=multichannel();await tick();
    h.hass.states['camera.front'].attributes.welcomeeye_capabilities.manual_snapshot=true;
    const pending=deferred(),call=h.hass.callWS;
    h.hass.callWS=message=>message.type==='call_service' ? pending.promise : call(message);
    const photo=h.card._snapshot();await tick();
    await h.card._selectChannel(2);await tick();
    const status=h.card._status;
    if (failed) pending.reject(new Error('late photo failure'));
    else pending.resolve({response:{'camera.front':{saved:true}}});
    await photo;
    assert.equal(h.card._entity(),'camera.renamed_secondary');
    assert.equal(h.card._status,status);
    assert.equal(h.card._snapshotBusy,false);
    assert.equal(h.peers.length,0);
  }
});

test('presentation options validate types and preserve conservative playback defaults', async () => {
  const h=harness();
  h.observers[0].callback([{isIntersecting:true,intersectionRatio:1}]);await tick();
  assert.equal(h.peers.length,0);
  for (const values of [{autoplay:'true'},{auto_close:10},{layout:'unknown'},{appearance:'unknown'},{show_history:1}]) {
    assert.throws(()=>h.card.setConfig({entity:'camera.front',...values}));
  }
  h.card.setConfig({entity:'camera.front',layout:'compact',appearance:'theme',auto_close:60});
  assert.equal(h.card.attrs.layout,'compact');assert.equal(h.card.attrs.appearance,'theme');
  assert.equal(h.card.getGridOptions().min_rows,4);
  assert.equal(h.peers.length,0);
});

test('autoplay needs visible opt-in, never editor preview, and never replays after closing', async () => {
  const h=harness();
  h.card.setConfig({entity:'camera.front',autoplay:true});h.card._applySettings(h.settings,'camera.front');
  assert.equal(h.peers.length,0);
  h.card.preview=true;
  h.observers[0].callback([{isIntersecting:true,intersectionRatio:1}]);await tick();
  assert.equal(h.peers.length,0);
  h.card.preview=false;
  h.observers[0].callback([{isIntersecting:true,intersectionRatio:1}]);await tick();
  assert.equal(h.peers.length,1);assert.equal(h.card._video.muted,true);
  assert.equal(!!h.card._mic,false);
  await h.card._close();h.observers[0].callback([{isIntersecting:true,intersectionRatio:1}]);await tick();
  assert.equal(h.peers.length,1);
});

test('autoplay stops when offscreen and disabling it releases its own player', async () => {
  for (const mode of ['offscreen','disable']) {
    const h=harness();h.card.setConfig({entity:'camera.front',autoplay:true});h.card._applySettings(h.settings,'camera.front');
    h.observers[0].callback([{isIntersecting:true,intersectionRatio:1}]);await tick();
    if (mode==='offscreen') h.observers[0].callback([{isIntersecting:false,intersectionRatio:0}]);
    else h.card.setConfig({entity:'camera.front',autoplay:false});
    await tick();assert.equal(h.peers[0].closed,true);
  }
});

test('batched visibility changes use the newest entry and never open an offscreen card',async()=>{
  const h=harness();h.card.setConfig({entity:'camera.front',autoplay:true});h.card._applySettings(h.settings,'camera.front');
  const visible={isIntersecting:true,intersectionRatio:1,time:1};
  const hidden={isIntersecting:false,intersectionRatio:0,time:2};
  h.observers[0].callback([visible,hidden]);await tick();
  assert.equal(h.card._inView,false);assert.equal(h.peers.length,0);
  h.observers[0].callback([hidden,visible]);await tick();
  assert.equal(h.card._inView,false);assert.equal(h.peers.length,0);
  h.observers[0].callback([{...visible,time:3}]);await tick();
  assert.equal(h.peers.length,1);
  h.observers[0].callback([{...visible,time:4},{...hidden,time:5}]);await tick();
  assert.equal(h.peers[0].closed,true);assert.equal(h.card._inView,false);
});

test('callbacks from a previous observer cannot start or close a remounted card',async()=>{
  const h=harness();h.card.setConfig({entity:'camera.front',autoplay:true});h.card._applySettings(h.settings,'camera.front');
  const obsolete=h.observers[0];
  h.card.disconnectedCallback();h.card.connectedCallback();
  obsolete.callback([{isIntersecting:true,intersectionRatio:1}]);await tick();
  assert.equal(h.peers.length,0);assert.equal(h.card._inView,false);
  h.observers[1].callback([{isIntersecting:true,intersectionRatio:1}]);await tick();
  assert.equal(h.peers.length,1);
  obsolete.callback([{isIntersecting:false,intersectionRatio:0}]);await tick();
  assert.notEqual(h.peers[0].closed,true);assert.equal(h.card._inView,true);
  await h.card._close();
});

test('sound button never requests or activates microphone; microphone does not unmute sound', async () => {
  const h=harness();let requests=0;
  h.navigator.mediaDevices.getUserMedia=async()=>{requests++;return new Stream([track()]);};
  const peer=await h.live();
  h.q('.sound').onclick();await tick();assert.equal(h.card._video.muted,false);
  assert.equal(requests,0);assert.equal(!!h.card._mic,false);
  assert.equal(peer.channel.sent.some(msg=>msg.type==='microphone'),false);
  h.q('.sound').onclick();assert.equal(h.card._video.muted,true);
  await h.card._toggleMicrophone();
  assert.equal(requests,1);assert.equal(h.card._video.muted,true);
  peer.channel.onmessage({data:JSON.stringify({type:'microphone',enabled:true,id:h.card._micId})});
  assert.equal(h.card._mic,true);assert.equal(h.card._video.muted,true);
  h.q('.sound').onclick();assert.equal(h.card._mic,true);
  await h.card._close();
});

test('auto-close releases video and microphone once; stale timers cannot close a new session', async () => {
  const h=harness();h.card.setConfig({entity:'camera.front',auto_close:60});
  const first=await h.live();await h.card._toggleMicrophone();
  const local=h.card._local.getTracks()[0],deadline=h.timers.get(h.card._autoCloseTimer);
  assert.ok(deadline.ms>59000 && deadline.ms<=60000);
  deadline.callback();await tick();assert.equal(first.closed,true);assert.equal(local.stopped,true);
  assert.match(h.card._status,/automatiquement/);
  await h.card._open();h.peers[1].state('connected');
  deadline.callback();await tick();assert.notEqual(h.peers[1].closed,true);
  h.card.setConfig({entity:'camera.front',auto_close:0});
  assert.equal(h.card._autoCloseTimer,null);await h.card._close();
});

const savedPhoto=(channel=1)=>({channel,day:'2026-01-01',name:'2026-01-01_12-00-00_ring_1.jpg',media_content_id:`media-source://welcomeeye_local/local/WelcomeEye/panel${channel}/photo.jpg`});
function photoFixture() {
  const h=harness();h.hass.hassUrl=path=>'https://ha.test'+path;
  h.settings.photo_history_supported=true;h.settings.channels=[{channel:1,entity_id:'camera.front'}];
  h.hass.callWS=async message=>{
    h.calls.push(message);
    if(message.type==='welcomeeye_local/player_photos')return {photos:[savedPhoto()]};
    if(message.type==='media_source/resolve_media')return {url:'/media/local/WelcomeEye/photo.jpg?authSig=mock'};
    return h.settings;
  };
  return h;
}

test('poster and history read saved files only, cache across HA updates and never open video', async () => {
  const h=photoFixture();h.card._applySettings(h.settings,'camera.front');await tick();await tick();
  assert.match(h.card._posterUrl,/\/media\//);assert.equal(h.q('.poster').hidden,false);
  const count=h.calls.length;
  h.card.hass=h.hass;h.card.hass=h.hass;await tick();assert.equal(h.calls.length,count);
  h.card._toggleHistory();await tick();await tick();
  assert.equal(h.q('.history-grid').children.length,1);
  assert.equal(h.peers.length,0);
  assert.ok(h.calls.every(call=>['welcomeeye_local/player_photos','media_source/resolve_media'].includes(call.type)));
  h.card._toggleHistory(false);assert.equal(h.q('.history').focused,true);
});

test('connected peer without a frame releases the viewer without fallback or replay',async()=>{
  const h=harness();await h.card._open();const peer=h.peers[0];peer.state('connected');
  const timer=h.timers.get(h.card._firstFrameTimeout);assert.equal(timer.ms,15000);
  timer.callback();await tick();assert.equal(peer.closed,true);assert.match(h.card._status,/Aucune image/);
  assert.equal(h.peers.length,1);assert.ok(!h.card._hls);
  await h.card._open();const next=h.peers[1];next.state('connected');timer.callback();
  assert.notEqual(next.closed,true);await h.card._close();
});

test('saved poster stays until the current WebRTC video has a decoded frame, independently of sound and microphone',async()=>{
  const h=photoFixture();h.card._applySettings(h.settings,'camera.front');await tick();await tick();
  let microphoneRequests=0;h.navigator.mediaDevices.getUserMedia=async()=>{microphoneRequests++;return new Stream([track()]);};
  const opening=h.card._open();
  assert.equal(h.q('.poster').hidden,false,'opening keeps the saved photo');
  await opening;const peer=h.peers[0],video=h.card._video;peer.state('connected');
  assert.equal(video.hidden,true,'peer connectivity is not a decoded video frame');
  assert.equal(h.q('.poster').hidden,false);assert.equal(h.q('.connecting').hidden,false);
  assert.equal(h.q('.badge').textContent,'CONNEXION');assert.doesNotMatch(h.card._status,/en direct/);
  Object.assign(video,{readyState:2,videoWidth:0,videoHeight:0});video.dispatch('loadeddata');
  assert.equal(video.hidden,true,'audio data cannot reveal an empty video');
  h.q('.sound').onclick();assert.equal(video.muted,false);assert.equal(microphoneRequests,0);
  Object.assign(video,{videoWidth:640,videoHeight:480});video.dispatch('resize');
  assert.equal(video.hidden,false);assert.equal(h.q('.poster').hidden,true);
  assert.equal(h.q('.connecting').hidden,true);assert.equal(video.muted,false);
  assert.equal(h.q('.badge').textContent,'EN DIRECT');assert.match(h.card._status,/en direct/);
  assert.equal(h.peers.length,1);assert.equal(microphoneRequests,0);assert.equal(peer.channel.sent.length,0);
  await h.card._close();assert.equal(video.hidden,true);assert.equal(h.q('.poster').hidden,false);
});

test('old decoded-frame callbacks and DOM events cannot reveal video after close, channel change or remount',async()=>{
  for(const transition of ['close','channel','remount']) {
    const h=photoFixture();await h.card._open();const first=h.peers[0],old=h.card._video;first.state('connected');
    const late=old.onloadeddata;
    if(transition==='channel') {
      h.hass.states['camera.other']={state:'idle',attributes:{welcomeeye_player:true}};
      h.card.setConfig({entity:'camera.other'});
    } else if(transition==='remount') {
      h.card.isConnected=false;h.card.disconnectedCallback();
    } else await h.card._close();
    Object.assign(old,{readyState:2,videoWidth:640,videoHeight:480});late?.();old.dispatch('loadeddata');
    assert.equal(h.card._video.hidden,true,transition+' ignores old frame after closing');
    if(transition==='remount'){h.card.isConnected=true;h.card.connectedCallback();}
    await h.card._open();const current=h.card._video;h.peers[1].state('connected');
    assert.notEqual(current,old,'new session cannot inherit decoded data or queued events');
    late?.();old.dispatch('resize');assert.equal(current.hidden,true);
    Object.assign(current,{readyState:2,videoWidth:640,videoHeight:480});current.dispatch('loadeddata');
    assert.equal(current.hidden,false);assert.equal(h.peers.length,2);
    await h.card._close();
  }
});

test('a frame ready before peer connection stays hidden and does not require a saved poster',async()=>{
  const h=harness();h.card.setConfig({entity:'camera.front',show_last_photo:false});await h.card._open();
  const video=h.card._video;
  Object.assign(video,{readyState:1,videoWidth:640,videoHeight:480});video.dispatch('resize');
  assert.equal(video.hidden,true,'video dimensions alone are not decoded data');
  video.readyState=2;video.dispatch('canplay');assert.equal(video.hidden,true);
  h.peers[0].state('connected');assert.equal(video.hidden,false);assert.equal(h.q('.poster').hidden,true);
  await h.card._close();assert.equal(video.hidden,true);
  assert.equal(video.onloadeddata,null);assert.equal(video.onresize,null);assert.equal(video.oncanplay,null);
});

test('playback recovery keeps a single viewer and never opens a microphone',async()=>{
  const h=harness();await h.card._open();
  const pc=h.peers[0],video=h.card._video;
  let plays=0;
  video.play=async()=>{if (++plays===1) throw new Error('autoplay blocked');};
  pc.state('connected');pc.ontrack({track:{...track(),kind:'video'}});await tick();
  assert.equal(h.q('.resume').hidden,false);
  assert.equal(video.attrs['aria-hidden'],'true');
  await h.q('.resume').onclick();
  Object.assign(video,{readyState:2,videoWidth:640,videoHeight:480});video.dispatch('playing');
  assert.equal(video.attrs['aria-hidden'],'false');
  assert.equal(h.q('.resume').hidden,true);
  assert.equal(plays,2);
  assert.equal(h.peers.length,1);assert.deepEqual(pc.channel.sent,[]);
  assert.equal(video.muted,true);await h.card._close();
});

test('sound refusal remutes without opening the microphone and ignores stale playback results',async()=>{
  const h=harness();await h.card._open();const pc=h.peers[0],video=h.card._video;
  pc.state('connected');
  video.play=async()=>{if (!video.muted) throw new Error('blocked');};
  h.q('.sound').onclick();await tick();
  assert.equal(video.muted,true);assert.equal(h.q('.resume').hidden,true);
  assert.equal(h.q('.sound').attrs['aria-pressed'],'false');
  const late=deferred();video.play=()=>late.promise;
  h.q('.sound').onclick();assert.equal(video.muted,false);
  pc.state('disconnected');assert.equal(video.muted,true);
  pc.state('connected');await h.card._close();
  await h.card._open();h.peers[1].state('connected');
  h.q('.sound').onclick();late.reject(new Error('previous channel'));await tick();
  assert.equal(h.card._video.muted,false);assert.equal(h.q('.resume').hidden,true);
  assert.equal(h.q('.sound').attrs['aria-pressed'],'true');
  assert.ok(pc.channel.sent.every(message=>message.enabled===false));assert.deepEqual(h.peers[1].channel.sent,[]);
  await h.card._close();
});

test('an acknowledged stop does not wait forever for a stale WebSocket unsubscribe',async()=>{
  const h=multichannel(),pending=deferred();await h.card._open();
  h.peers[0].state('connected');const old=h.card._video;
  h.q('.sound').onclick();h.q('.zoom-in').onclick();
  let unsubscribed=0;
  h.card._viewerRequest.unsubscribe=()=>{unsubscribed++;return pending.promise;};
  await h.card._selectChannel(2);
  assert.equal(unsubscribed,1);
  assert.equal(h.peers.length,2);
  assert.equal(h.peers[0].closed,true);assert.equal(old.muted,true);
  assert.equal(h.card._video.muted,true);assert.equal(h.card._zoom,1);
  pending.reject(new Error('late rejection'));await tick();
  assert.equal(h.card._entity(),'camera.renamed_secondary');
  assert.equal(h.calls.some(Array.isArray),false);
  await h.card._close();
});

test('older servers without a stop acknowledgement still fail closed on unsubscribe timeout',async()=>{
  const h=harness(),pending=deferred();await h.card._open();
  let count=0;h.card._viewerRequest.unsubscribe=()=>{count++;return pending.promise;};
  const closing=h.card._close();await tick();h.fire(30000);
  assert.equal(await closing,false);assert.equal(count,1);
  pending.resolve();await h.card._open();
  assert.equal(h.peers.length,1);
});

test('reconnected peers need a fresh frame and paused playback cannot start a mic',async()=>{
  const h=harness();await h.card._open();
  const pc=h.peers[0],video=h.card._video;pc.state('connected');
  let freshFrame;
  Object.assign(video,{readyState:2,videoWidth:640,videoHeight:480,
    requestVideoFrameCallback:callback=>{freshFrame=callback;return 0;}});
  video.dispatch('loadeddata');assert.equal(h.card._videoReady,true);
  pc.state('disconnected');pc.state('connected');
  assert.equal(h.card._videoReady,false);assert.equal(h.q('.badge').textContent,'CONNEXION');
  freshFrame();assert.equal(h.card._videoReady,true);
  video.paused=true;video.dispatch('pause');await h.card._toggleMicrophone();
  assert.equal(h.q('.badge').textContent,'EN PAUSE');
  assert.equal(h.q('.mic').disabled,true);assert.ok(!h.card._micPending);
  video.paused=false;video.dispatch('playing');
  assert.equal(h.q('.badge').textContent,'EN DIRECT');assert.equal(h.q('.mic').disabled,false);
  assert.ok(pc.channel.sent.every(message=>message.enabled===false));
  await h.card._close();
});

test('live gestures stay inside the selected stream and reset on close',async()=>{
  const h=harness(),surface=h.q('.live-surface');
  assert.throws(()=>h.card.setConfig({entity:'camera.front',haptic_feedback:'yes'}),/Option invalide/);
  assert.equal(surface.hidden,true);
  await h.card._open();const pc=h.peers[0],video=h.card._video;
  pc.state('connected');
  Object.assign(video,{style:{},readyState:2,videoWidth:640,videoHeight:480});video.dispatch('playing');
  Object.assign(surface,{clientWidth:320,clientHeight:240,setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:320,height:240})});
  const pointer=(type,pointerId,clientX,timeStamp)=>surface.dispatch(type,{type,pointerId,clientX,clientY:120,timeStamp,pointerType:'touch',button:0});
  assert.equal(surface.hidden,false);
  pointer('pointerdown',1,140,0);pointer('pointerdown',2,180,1);
  pointer('pointermove',1,20,2);pointer('pointermove',2,300,3);
  assert.equal(h.card._zoom,4);
  pointer('pointerup',1,20,4);pointer('pointermove',2,1400,5);
  assert.equal(h.card._panX,480);
  pointer('pointercancel',2,1400,6);h.q('.zoom-reset').onclick();
  assert.equal(h.card._zoom,1);assert.equal(video.style.transform,'');
  let full=0;h.card.requestFullscreen=()=>{full++;};
  for(const time of [800,990]){
    pointer('pointerdown',1,160,time);pointer('pointerup',1,160,time+34);
  }
  surface.dispatch('dblclick',{timeStamp:1030});
  assert.equal(full,1,'a synthetic double click cannot undo a double tap');
  h.q('.zoom-in').onclick();await h.card._close();
  assert.equal(h.card._zoom,1);assert.equal(surface.hidden,true);
  assert.equal(h.peers.length,1);assert.ok(pc.channel.sent.every(message=>message.enabled===false));
});

test('disabled poster/history perform no storage or media request', async () => {
  const h=photoFixture();h.card.setConfig({entity:'camera.front',show_last_photo:false,show_history:false});
  h.card._applySettings(h.settings,'camera.front');await tick();
  assert.equal(h.calls.length,0);assert.equal(h.q('.history').hidden,true);
});

test('late photo results after channel change or detach cannot set the poster', async () => {
  for(const detach of [false,true]) {
    const h=photoFixture(),pending=deferred();
    h.hass.callWS=()=>pending.promise;h.card._applySettings(h.settings,'camera.front');await tick();
    if(detach){h.card.isConnected=false;h.card.disconnectedCallback();}
    else h.card.setConfig({entity:'camera.other'});
    pending.resolve({photos:[savedPhoto()]});await tick();
    assert.equal(h.card._posterUrl,null);assert.equal(h.card._photos.length,0);
    assert.equal(h.card._photoCancellations.size,0);
  }
});

test('poster rejects external images and camera proxy URLs', async () => {
  for(const url of ['https://elsewhere.test/photo.jpg','/api/camera_proxy/camera.front','javascript:alert(1)']) {
    const h=photoFixture();const call=h.hass.callWS;
    h.hass.callWS=message=>message.type==='media_source/resolve_media' ? Promise.resolve({url}) : call(message);
    h.card._applySettings(h.settings,'camera.front');await tick();await tick();
    assert.equal(h.card._posterUrl,null);assert.equal(h.card._photoError,true);assert.equal(h.peers.length,0);
  }
});

test('retry video is never offered as a replay for a physical command error', async () => {
  const h=harness();h.card._message('Commande incertaine',true);
  assert.equal(h.q('.retry').hidden,true);
  h.card._message('Connexion impossible',true,true);
  assert.equal(h.q('.retry').hidden,false);
  assert.equal(h.calls.some(call=>Array.isArray(call) && call[0]==='button'),false);
});
