/* WelcomeEye intercom card. No credentials, media or SDP are persisted. */
(() => {
const icons = {
  play: '<path d="m9 5 11 7-11 7z"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>',
  strike: '<path d="M4 21h16M7 21V3h10v18M13 12h1"/>',
  gate: '<path d="M3 21V4m18 17V4M3 8h18M3 17h18M8 8v9m8-9v9M12 8v13"/>',
  camera: '<path d="M3 6h4l2-3h6l2 3h4v15H3z"/><circle cx="12" cy="13" r="4"/>',
  history: '<rect x="6" y="3" width="15" height="15" rx="2"/><path d="M3 7v14h14M8 14l4-4 3 3 3-2 3 4"/><circle cx="17" cy="7" r="1"/>',
  full: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/>'
};
const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const NAME_FIELDS = ['channel_1_name','channel_2_name','strike_1_name','strike_2_name','gate_1_name','gate_2_name'];
const OUTPUT_TARGETS = {strike_1:{channel:1,output:1,selector:'.strike'},gate_1:{channel:1,output:2,selector:'.gate'},
  strike_2:{channel:2,output:1,selector:'.strike-2'},gate_2:{channel:2,output:2,selector:'.gate-2'}};
const CONFIRM_FIELDS = Object.keys(OUTPUT_TARGETS).map(target=>'confirm_'+target);

const CARD_TEXT = {
  "Aucune image reçue. Rouvrez la vidéo pour réessayer.": ["No video frame received. Reopen the video to try again.", "No se recibió ninguna imagen. Vuelva a abrir el vídeo."],
  "Confirmer la commande": ["Confirm command", "Confirmar el mando"],
  "Confirmer avant d’actionner": ["Confirm before activating", "Confirmar antes de accionar"],
  "Prêt à ouvrir la vidéo": [
    "Ready to open video",
    "Listo para abrir el vídeo"
  ],
  "Lecture du son bloquée par le navigateur": [
    "Audio playback blocked by the browser",
    "El navegador ha bloqueado el sonido"
  ],
  "Choisissez une caméra WelcomeEye": [
    "Choose a WelcomeEye camera",
    "Seleccione una cámara WelcomeEye"
  ],
  "Nom d’entrée invalide (64 caractères maximum)": [
    "Invalid display name (64 characters maximum)",
    "Nombre no válido (64 caracteres como máximo)"
  ],
  "Entrée ": [
    "Entrance ",
    "Entrada "
  ],
  "Vidéo": [
    "Video",
    "Vídeo"
  ],
  "vidéo": [
    "video",
    "vídeo"
  ],
  "Portillon ": [
    "Wicket gate ",
    "Puerta peatonal "
  ],
  "Portail ": [
    "Vehicle gate ",
    "Portal "
  ],
  "Accès aux commandes non autorisé.": [
    "You are not authorized to use these controls.",
    "No tiene permiso para utilizar estas órdenes."
  ],
  "Réglages de la carte indisponibles. Rechargez le tableau de bord.": [
    "Card settings unavailable. Reload the dashboard.",
    "Ajustes de la tarjeta no disponibles. Recargue el panel."
  ],
  "Sélection de ": [
    "Selecting ",
    "Seleccionando "
  ],
  "Fermeture du lecteur non confirmée ; aucun changement effectué.": [
    "Player closure was not confirmed; no source was changed.",
    "No se ha confirmado el cierre del reproductor; no se ha cambiado la fuente."
  ],
  "Lecteur Home Assistant fermé. Fermez les autres lecteurs et attendez la libération du flux avant de sélectionner une autre entrée.": [
    "Home Assistant player closed. Close other players and wait for stream release before selecting another entrance.",
    "Reproductor de Home Assistant cerrado. Cierre los demás y espere a que se libere el flujo antes de seleccionar otra entrada."
  ],
  " sélectionnée": [
    " selected",
    " seleccionada"
  ],
  "Plein écran indisponible dans ce navigateur": [
    "Fullscreen is unavailable in this browser",
    "La pantalla completa no está disponible en este navegador"
  ],
  "Sélectionner ": [
    "Select ",
    "Seleccionar "
  ],
  "Ouvrir la ": [
    "Open ",
    "Abrir "
  ],
  "Fermer la ": [
    "Close ",
    "Cerrar "
  ],
  "VIA HOME ASSISTANT": [
    "VIA HOME ASSISTANT",
    "MEDIANTE HOME ASSISTANT"
  ],
  "EN DIRECT": [
    "LIVE",
    "EN DIRECTO"
  ],
  "CONNEXION": [
    "CONNECTING",
    "CONECTANDO"
  ],
  "INTERPHONE": [
    "INTERCOM",
    "VIDEOPORTERO"
  ],
  "Son coupé": [
    "Sound off",
    "Sonido desactivado"
  ],
  "Son actif": [
    "Sound on",
    "Sonido activado"
  ],
  "Micro indisponible": [
    "Microphone unavailable",
    "Micrófono no disponible"
  ],
  "Annuler micro": [
    "Cancel microphone",
    "Cancelar micrófono"
  ],
  "Micro actif": [
    "Microphone on",
    "Micrófono activado"
  ],
  "Micro coupé": [
    "Microphone off",
    "Micrófono desactivado"
  ],
  " · à vérifier": [
    " · verify on site",
    " · verificar"
  ],
  "Commander ": [
    "Operate ",
    "Accionar "
  ],
  " : cible physique à confirmer, vérifiez le résultat sur place": [
    ": physical target needs confirmation; check the result on site",
    ": destino físico pendiente de confirmación; compruebe el resultado físicamente"
  ],
  "Ouvrez le direct pour prendre une photo": [
    "Open live video to take a photo",
    "Abra el vídeo para hacer una foto"
  ],
  "Enregistrer une photo fraîche dans Médias": [
    "Save a new photo to Media",
    "Guardar una foto nueva en Multimedia"
  ],
  "Capture…": [
    "Capturing…",
    "Capturando…"
  ],
  "Photo": [
    "Photo",
    "Foto"
  ],
  "Connexion ": [
    "Connecting ",
    "Conectando "
  ],
  "Fermeture précédente non confirmée. Rechargez la carte.": [
    "Previous closure was not confirmed. Reload the card.",
    "No se ha confirmado el cierre anterior. Recargue la tarjeta."
  ],
  "Micro coupé : canal de contrôle fermé": [
    "Microphone off: control channel closed",
    "Micrófono desactivado: canal de control cerrado"
  ],
  "Micro actif — vous pouvez parler": [
    "Microphone on — you can speak",
    "Micrófono activado — puede hablar"
  ],
  " en direct · micro coupé": [
    " live · microphone off",
    " en directo · micrófono desactivado"
  ],
  "Connexion interrompue. Rouvrez la vidéo pour réessayer.": [
    "Connection interrupted. Reopen video to try again.",
    "Conexión interrumpida. Vuelva a abrir el vídeo para intentarlo de nuevo."
  ],
  "Connexion interrompue · micro coupé": [
    "Connection interrupted · microphone off",
    "Conexión interrumpida · micrófono desactivado"
  ],
  "Négociation vidéo impossible": [
    "Video negotiation failed",
    "Ha fallado la negociación del vídeo"
  ],
  "Connexion au visiophone impossible": [
    "Unable to connect to the intercom",
    "No se puede conectar al videoportero"
  ],
  "Connexion impossible": [
    "Unable to connect",
    "No se puede conectar"
  ],
  "WebRTC inaccessible · ouverture de la vidéo via Home Assistant…": [
    "WebRTC unavailable · opening video through Home Assistant…",
    "WebRTC no disponible · abriendo el vídeo mediante Home Assistant…"
  ],
  "Fermeture du lecteur non confirmée": [
    "Player closure was not confirmed",
    "No se ha confirmado el cierre del reproductor"
  ],
  " via Home Assistant · micro indisponible sur ce réseau": [
    " through Home Assistant · microphone unavailable on this network",
    " mediante Home Assistant · micrófono no disponible en esta red"
  ],
  "Flux vidéo indisponible via Home Assistant": [
    "Video stream unavailable through Home Assistant",
    "Flujo de vídeo no disponible mediante Home Assistant"
  ],
  "La vidéo reste inaccessible via Home Assistant": [
    "Video is still unavailable through Home Assistant",
    "El vídeo sigue sin estar disponible mediante Home Assistant"
  ],
  "Pour le micro, ouvrez Home Assistant en HTTPS puis autorisez le microphone.": [
    "For the microphone, open Home Assistant over HTTPS and allow microphone access.",
    "Para usar el micrófono, abra Home Assistant mediante HTTPS y autorice el acceso al micrófono."
  ],
  "Microphone déconnecté": [
    "Microphone disconnected",
    "Micrófono desconectado"
  ],
  "Le visiophone n’a pas confirmé le microphone": [
    "The intercom did not confirm the microphone",
    "El videoportero no ha confirmado el micrófono"
  ],
  "Autorisez le microphone dans votre navigateur": [
    "Allow microphone access in your browser",
    "Autorice el acceso al micrófono en su navegador"
  ],
  "Microphone indisponible": [
    "Microphone unavailable",
    "Micrófono no disponible"
  ],
  " refusée : autorisation Home Assistant insuffisante": [
    " denied: insufficient Home Assistant permission",
    " rechazada: permiso de Home Assistant insuficiente"
  ],
  " impossible : ": [
    " failed: ",
    " no disponible: "
  ],
  "Home Assistant n’a pas confirmé la demande": [
    "Home Assistant did not confirm the request",
    "Home Assistant no ha confirmado la solicitud"
  ],
  "Ouvrez le direct de cette entrée pour prendre une photo.": [
    "Open this entrance's live video to take a photo.",
    "Abra el vídeo de esta entrada para hacer una foto."
  ],
  "Capture d’une photo fraîche…": [
    "Capturing a new photo…",
    "Capturando una foto nueva…"
  ],
  "Photo enregistrée": [
    "Photo saved",
    "Foto guardada"
  ],
  "Photo capturée · enregistrement dans Médias impossible (": [
    "Photo captured · unable to save to Media (",
    "Foto capturada · no se puede guardar en Multimedia ("
  ],
  "Sauvegarde de la photo non confirmée par Home Assistant": [
    "Photo saving was not confirmed by Home Assistant",
    "Home Assistant no ha confirmado que se haya guardado la foto"
  ],
  "Capture": [
    "Capture",
    "Captura"
  ],
  "Commande ": [
    "Command ",
    "Orden "
  ],
  "Fermeture du lecteur non confirmée ; aucune commande envoyée.": [
    "Player closure was not confirmed; no command was sent.",
    "No se ha confirmado el cierre del reproductor; no se ha enviado ninguna orden."
  ],
  "Libération du flux non confirmée. Fermez les autres lecteurs avant de commander une autre entrée.": [
    "Stream release was not confirmed. Close other players before operating another entrance.",
    "No se ha confirmado la liberación del flujo. Cierre los demás reproductores antes de accionar otra entrada."
  ],
  "Autorisation de la commande indisponible ; aucune commande envoyée.": [
    "Command authorization unavailable; no command was sent.",
    "Autorización de la orden no disponible; no se ha enviado ninguna orden."
  ],
  "Autorisation de la commande non confirmée ; aucune commande envoyée.": [
    "Command authorization was not confirmed; no command was sent.",
    "No se ha confirmado la autorización; no se ha enviado ninguna orden."
  ],
  "Fermeture précédente non confirmée ; aucune commande envoyée.": [
    "Previous closure was not confirmed; no command was sent.",
    "No se ha confirmado el cierre anterior; no se ha enviado ninguna orden."
  ],
  "Cette commande a été désactivée ou modifiée ; aucune commande envoyée.": [
    "This command was disabled or changed; no command was sent.",
    "Esta orden se ha desactivado o modificado; no se ha enviado ninguna orden."
  ],
  " : commande confirmée par le visiophone": [
    ": command confirmed by the intercom",
    ": orden confirmada por el videoportero"
  ],
  ", vérifiez le résultat physique.": [
    ", check the physical result.",
    ", compruebe el resultado físico."
  ],
  "Session de lecteur déjà fermée": [
    "Player session already closed",
    "Sesión del reproductor ya cerrada"
  ],
  "Session de lecteur inconnue": [
    "Unknown player session",
    "Sesión del reproductor desconocida"
  ],
  "Arrêt du lecteur non confirmé": [
    "Player stop was not confirmed",
    "No se ha confirmado la parada del reproductor"
  ],
  " fermée · micro coupé": [
    " closed · microphone off",
    " cerrado · micrófono desactivado"
  ],
  "Caméra WelcomeEye": [
    "WelcomeEye camera",
    "Cámara WelcomeEye"
  ],
  "Nom entrée 1": [
    "Entrance 1 name",
    "Nombre de la entrada 1"
  ],
  "Nom entrée 2": [
    "Entrance 2 name",
    "Nombre de la entrada 2"
  ],
  "Nom portillon 1": [
    "Wicket gate 1 name",
    "Nombre de la puerta peatonal 1"
  ],
  "Nom portillon 2": [
    "Wicket gate 2 name",
    "Nombre de la puerta peatonal 2"
  ],
  "Nom portail 1": [
    "Vehicle gate 1 name",
    "Nombre del portal 1"
  ],
  "Nom portail 2": [
    "Vehicle gate 2 name",
    "Nombre del portal 2"
  ],
  "Les noms modifient uniquement l’affichage. Les commandes disponibles dépendent des options de l’intégration.": [
    "Names only change the display. Available commands depend on integration options.",
    "Los nombres solo cambian la presentación. Las órdenes disponibles dependen de las opciones de la integración."
  ],
  "Plein écran": [
    "Fullscreen",
    "Pantalla completa"
  ],
  "Fermer et libérer la vidéo": [
    "Close and release video",
    "Cerrar y liberar el vídeo"
  ],
  "Caméra inaccessible": [
    "Camera unavailable",
    "Cámara no disponible"
  ],
  "Format microphone annoncé par le visiophone non pris en charge": [
    "The intercom's microphone format is unsupported",
    "El formato de micrófono anunciado por el videoportero no es compatible"
  ],
  "Microphone refusé par le visiophone": [
    "Microphone rejected by the intercom",
    "El videoportero ha rechazado el micrófono"
  ],
  "Le visiophone n’a pas confirmé le microphone à temps": [
    "The intercom did not confirm the microphone in time",
    "El videoportero no ha confirmado el micrófono a tiempo"
  ],
  "Microphone indisponible ; consulter le diagnostic de l’intégration": [
    "Microphone unavailable; see integration diagnostics",
    "Micrófono no disponible; consulte los diagnósticos de la integración"
  ],
  "Nombre maximal de lecteurs atteint ou caméra arrêtée": [
    "Maximum number of viewers reached or camera stopped",
    "Se ha alcanzado el número máximo de reproductores o la cámara está detenida"
  ],
  "Micro coupé : connexion audio interrompue": [
    "Microphone off: audio connection interrupted",
    "Micrófono desactivado: conexión de audio interrumpida"
  ],
  "Fermez les autres lecteurs et attendez la libération du flux avant de changer d’entrée.": [
    "Close other players and wait for stream release before changing entrance.",
    "Cierre los demás reproductores y espere a que se libere el flujo antes de cambiar de entrada."
  ],
  "Impossible de démarrer la vidéo WelcomeEye": [
    "Unable to start WelcomeEye video",
    "No se puede iniciar el vídeo WelcomeEye"
  ]
};
const EDITOR_LABELS = {channel_1_name:'Nom entrée 1',channel_2_name:'Nom entrée 2',strike_1_name:'Nom portillon 1',strike_2_name:'Nom portillon 2',gate_1_name:'Nom portail 1',gate_2_name:'Nom portail 2'};
const presentationLanguage = (hass,entity,settings) => {
  const configured=hass?.states?.[entity]?.attributes?.welcomeeye_language || settings?.language;
  const selected=['fr','en','es'].includes(configured) ? configured : (hass?.language || 'fr').split('-')[0];
  return ['fr','en','es'].includes(selected) ? selected : 'en';
};
const CARD_SOURCE = new Map(Object.entries(CARD_TEXT).flatMap(([key,values])=>values.map(value=>[value,key])));
const translated = (text,language) => {
  const key=CARD_TEXT[text] ? text : CARD_SOURCE.get(text);
  if (language==='fr') return key || text;
  return CARD_TEXT[key]?.[language==='es' ? 1 : 0] || text;
};

Object.assign(CARD_TEXT, {
  'Historique':['History','Historial'],
  'Photos enregistrées':['Saved photos','Fotos guardadas'],
  'Photo enregistrée · ':['Saved photo · ','Foto guardada · '],
  'Aucune photo enregistrée pour cette entrée.':['No saved photos for this entrance.','No hay fotos guardadas para esta entrada.'],
  'Photos indisponibles. Vérifiez vos droits et actualisez.':['Photos unavailable. Check access and refresh.','Fotos no disponibles. Compruebe los permisos y actualice.'],
  'Chargement des photos…':['Loading photos…','Cargando fotos…'],
  'Actualiser':['Refresh','Actualizar'], 'Fermer':['Close','Cerrar'],
  'Consulter dans Média':['Browse in Media','Consultar en Multimedia'],
  'Les 12 dernières photos.':['The latest 12 photos.','Las últimas 12 fotos.'],
  'Agrandir la photo':['Enlarge photo','Ampliar foto'],
  'Photo indisponible':['Photo unavailable','Foto no disponible'],
  'Connexion en cours…':['Connecting…','Conectando…'],
  'Réessayer la vidéo':['Retry video','Reintentar vídeo'],
  'Arrêt automatique : ':['Automatic stop: ','Cierre automático: '],
  'Vidéo fermée automatiquement · micro coupé':['Video closed automatically · microphone off','Vídeo cerrado automáticamente · micrófono apagado'],
  'Option invalide':['Invalid option','Opción no válida'],
  'Présentation':['Layout','Presentación'], 'Complète':['Full','Completa'], 'Compacte':['Compact','Compacta'],
  'Titre de la carte':['Card title','Título de la tarjeta'],
  'Apparence':['Appearance','Apariencia'], 'Thème Home Assistant':['Home Assistant theme','Tema de Home Assistant'],
  'Afficher la dernière photo enregistrée':['Show the last saved photo','Mostrar la última foto guardada'],
  'Afficher l’historique des photos':['Show photo history','Mostrar el historial de fotos'],
  'Lecture automatique':['Autoplay','Reproducción automática'],
  'Fermeture automatique du direct':['Automatically close live video','Cerrar el vídeo en directo automáticamente'],
  'Désactivée':['Off','Desactivada'],
  'Le son et le micro restent indépendants. Le micro nécessite toujours un clic explicite.':['Sound and microphone remain independent. The microphone always requires an explicit click.','El sonido y el micrófono son independientes. El micrófono siempre requiere un clic explícito.'],
  'La lecture automatique ouvre la vidéo lorsque la carte est visible. Elle peut interrompre la sonnerie du moniteur et occuper la connexion Philips. Aucun démarrage dans l’aperçu de l’éditeur.':['Autoplay opens video when the card is visible. It can interrupt monitor ringing and occupy the Philips connection. It never starts in the editor preview.','La reproducción automática abre el vídeo cuando la tarjeta está visible. Puede interrumpir el timbre del monitor y ocupar la conexión Philips. No se inicia en la vista previa del editor.'],
});

Object.assign(CARD_TEXT,{
  'Photo précédente':['Previous photo','Foto anterior'],'Photo suivante':['Next photo','Foto siguiente'],
  'Zoom avant':['Zoom in','Ampliar'],'Zoom arrière':['Zoom out','Reducir'],'Réinitialiser le zoom':['Reset zoom','Restablecer zoom'],
  'Réduction de l’écho':['Echo cancellation','Cancelación de eco'],'Réduction du bruit':['Noise suppression','Supresión de ruido'],
  'Gain automatique du micro':['Automatic microphone gain','Ganancia automática del micrófono'],
  'Ces préférences s’appliquent au prochain clic sur le micro, selon les capacités du navigateur.':['These preferences apply the next time you enable the microphone, depending on browser support.','Estas preferencias se aplican la próxima vez que active el micrófono, según las capacidades del navegador.'],
  'Retour haptique des boutons':['Button haptic feedback','Respuesta háptica de los botones'],
  'EN PAUSE':['PAUSED','EN PAUSA'],
  'Reprendre la lecture':['Resume playback','Reanudar la reproducción'],
  'Quitter le plein écran':['Exit fullscreen','Salir de pantalla completa'],
  'Afficher la qualité du direct':['Show live stream quality','Mostrar calidad del directo'],'Qualité du direct':['Live stream quality','Calidad del directo'],
  'Débit vidéo':['Video bitrate','Tasa de vídeo'],'Images/s':['Frames/s','Fotogramas/s'],'Images décodées':['Decoded frames','Fotogramas decodificados'],
  'Paquets vidéo reçus':['Received video packets','Paquetes de vídeo recibidos'],'Images reçues':['Received frames','Fotogramas recibidos'],
  'Paquets vidéo perdus':['Lost video packets','Paquetes de vídeo perdidos'],'Gigue vidéo':['Video jitter','Variación de retardo de vídeo'],
  'Aller-retour réseau (RTT)':['Network round trip (RTT)','Ida y vuelta de red (RTT)'],'Indisponible':['Unavailable','No disponible'],
  'Mesures WebRTC locales. Le RTT ne mesure pas le délai complet de la vidéo.':['Local WebRTC measurements. RTT is not end-to-end video latency.','Mediciones WebRTC locales. El RTT no mide la latencia total del vídeo.']
});
const STREAM_METRICS={
  bitrate_kbps:['Débit vidéo',' kbit/s'],frames_per_second:['Images/s',''],
  packets_received:['Paquets vidéo reçus',''],frames_received:['Images reçues',''],frames_decoded:['Images décodées',''],
  packets_lost:['Paquets vidéo perdus',''],jitter_ms:['Gigue vidéo',' ms'],round_trip_time_ms:['Aller-retour réseau (RTT)',' ms']
};

// Shared photo viewer: keep this block identical in both standalone resources.
if (!customElements.get('welcomeeye-photo-viewer')) customElements.define('welcomeeye-photo-viewer',class extends HTMLElement {
  constructor() {
    super();this.attachShadow({mode:'open'});this._revision=0;this._pointers=new Map();
    this.shadowRoot.innerHTML=`<style>
      dialog{box-sizing:border-box;width:min(960px,calc(100vw - 24px));max-height:calc(100dvh - 24px);padding:12px;border:1px solid #65747c;border-radius:12px;background:#152129;color:#fff;font:14px system-ui;overflow:auto}
      dialog::backdrop{background:#000b}.tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap}button{min-width:44px;min-height:44px;border:1px solid #73818a;border-radius:7px;background:#283c48;color:inherit;font:inherit;padding:8px}button:disabled{opacity:.45}button:focus-visible{outline:3px solid #7edbd3;outline-offset:2px}.close{margin-left:auto}
      .surface{height:min(64dvh,680px);position:relative;overflow:hidden;touch-action:none;user-select:none;background:#080e12;margin:10px 0;cursor:grab}.surface:active{cursor:grabbing}img{position:absolute;width:100%;height:100%;object-fit:contain;pointer-events:none;transform-origin:center}.caption{margin:10px 0;overflow-wrap:anywhere}.status{min-height:20px} [hidden]{display:none!important}
    </style><dialog aria-modal="true" aria-labelledby="photo-caption"><div class="tools"><button class="previous" type="button">←</button><button class="next" type="button">→</button><span class="position"></span><button class="close" type="button"></button></div><p class="caption" id="photo-caption"></p><div class="surface"><img draggable="false" hidden></div><div class="tools"><button class="out" type="button">−</button><button class="reset" type="button">100%</button><button class="in" type="button">+</button></div><p class="status" role="status" aria-live="polite"></p></dialog>`;
    const q=s=>this.shadowRoot.querySelector(s);this._dialog=q('dialog');this._image=q('img');this._surface=q('.surface');
    q('.close').onclick=()=>this.close();q('.previous').onclick=()=>this.navigate(-1);q('.next').onclick=()=>this.navigate(1);
    q('.in').onclick=()=>this.zoom(this._scale+.5);q('.out').onclick=()=>this.zoom(this._scale-.5);q('.reset').onclick=()=>this.zoom(1);
    this._dialog.oncancel=event=>{event.preventDefault();this.close();};this._dialog.onclose=()=>this.close();
    this._dialog.onkeydown=event=>{
      if(event.altKey||event.ctrlKey||event.metaKey)return;
      const actions={ArrowLeft:()=>this.navigate(-1),ArrowRight:()=>this.navigate(1),'+':()=>this.zoom(this._scale+.5),'=':()=>this.zoom(this._scale+.5),'-':()=>this.zoom(this._scale-.5),'0':()=>this.zoom(1)};
      if(actions[event.key]){event.preventDefault();actions[event.key]();}
    };
    this._surface.addEventListener('wheel',event=>{if(event.ctrlKey){event.preventDefault();this.zoom(this._scale*(event.deltaY<0?1.2:1/1.2));}},{passive:false});
    this._surface.ondblclick=()=>this.zoom(this._scale===1?2:1);
    this._surface.onpointerdown=event=>{
      if(event.button!==0)return;this._pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      this._surface.setPointerCapture(event.pointerId);this._rebaseGesture();
    };
    this._surface.onpointermove=event=>{
      if(!this._pointers.has(event.pointerId))return;
      this._pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});const points=[...this._pointers.values()],g=this._gesture;
      if(points.length===2&&g.distance>0)this.zoom(g.scale*Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y)/g.distance);
      else if(points.length===1){this._x=g.x+points[0].x-g.point.x;this._y=g.y+points[0].y-g.point.y;this._transform();}
    };
    const end=event=>{this._pointers.delete(event.pointerId);this._rebaseGesture();};
    this._surface.onpointerup=this._surface.onpointercancel=this._surface.onlostpointercapture=end;
  }
  show(photos,index,{resolve,label,labels,opener}) {
    this._photos=photos.slice();this._resolve=resolve;this._label=label;this._labels=labels;this._opener=opener;this._closed=false;
    for(const key of ['previous','next','close','in','out','reset']){
      const button=this.shadowRoot.querySelector('.'+key);button.setAttribute('aria-label',labels[key]);button.title=labels[key];
      if(key==='close')button.textContent=labels[key];
    }
    this._index=index;this._dialog.showModal();this._load();this.shadowRoot.querySelector('.close').focus();
  }
  navigate(delta) {
    const index=this._index+delta;if(this._closed||index<0||index>=this._photos.length)return;
    this._index=index;this._load();
  }
  async _load() {
    const revision=++this._revision,photo=this._photos[this._index],q=s=>this.shadowRoot.querySelector(s);
    this._pointers.clear();this._x=0;this._y=0;
    this._image.onload=this._image.onerror=null;this._image.removeAttribute('src');
    this._image=document.createElement('img');this._image.draggable=false;this._image.hidden=true;this._surface.replaceChildren(this._image);this.zoom(1);
    this._image.alt=this._label(photo);q('.caption').textContent=this._label(photo);q('.position').textContent=(this._index+1)+' / '+this._photos.length;
    const focused=this.shadowRoot.activeElement;
    q('.previous').disabled=this._index===0;q('.next').disabled=this._index===this._photos.length-1;q('.status').textContent=this._labels.loading;
    if(focused===q('.previous')&&focused.disabled)(q('.next').disabled?q('.close'):q('.next')).focus();
    if(focused===q('.next')&&focused.disabled)(q('.previous').disabled?q('.close'):q('.previous')).focus();
    const current=()=>!this._closed&&revision===this._revision&&this.isConnected;
    this._image.onload=()=>{if(current()){this._image.hidden=false;q('.status').textContent='';}};
    this._image.onerror=()=>{if(current()){this._image.hidden=true;q('.status').textContent=this._labels.error;}};
    try{const url=await this._resolve(photo);if(current())this._image.src=url;}
    catch{if(current())this._image.onerror();}
  }
  _rebaseGesture() {
    const points=[...this._pointers.values()];this._gesture={scale:this._scale,x:this._x,y:this._y,point:points[0],distance:points.length===2?Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y):0};
  }
  zoom(value) {this._scale=Math.min(4,Math.max(1,value));this._transform();}
  _transform() {
    const box=this._surface.getBoundingClientRect(),x=box.width*(this._scale-1)/2,y=box.height*(this._scale-1)/2;
    this._x=Math.min(x,Math.max(-x,this._x||0));this._y=Math.min(y,Math.max(-y,this._y||0));
    this._image.style.transform=`translate(${this._x}px,${this._y}px) scale(${this._scale})`;
    this.shadowRoot.querySelector('.reset').textContent=Math.round(this._scale*100)+'%';
    const focused=this.shadowRoot.activeElement,out=this.shadowRoot.querySelector('.out'),inside=this.shadowRoot.querySelector('.in');
    out.disabled=this._scale<=1;inside.disabled=this._scale>=4;
    if((focused===out||focused===inside)&&focused.disabled)this.shadowRoot.querySelector('.reset').focus();
  }
  close(restore=true) {
    if(this._closed)return;this._closed=true;++this._revision;this._pointers.clear();this._photos=[];this._resolve=null;
    this._image.onload=this._image.onerror=null;this._image.removeAttribute('src');if(this._dialog.open)this._dialog.close();this.remove();
    if(restore&&this._opener?.isConnected)this._opener.focus();this._opener=null;
  }
  disconnectedCallback(){this.close(false);}
});
// End shared photo viewer.

class WelcomeEyeCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: 'open'});
    this._generation = 0;
    this._actionGeneration = 0;
    this._micId = 0;
    this._settingsRevision = 0;
    this._statsRevision = 0;
    this._photoRevision = 0;
    this._photos = [];
    this._photoCancellations = new Set();
    this._status = this._t("Prêt à ouvrir la vidéo");
    this._visibility = () => { if (document.hidden) {this._close();this._invalidatePhotos();} else {this._refreshSettings();this._refreshPhotos();} };
    this._pagehide = () => this._close();
    this._connectionReady = () => {this._cancelCandidates?.();this._invalidateSettings();this._invalidatePhotos();this._refreshSettings();};
    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block;--accent:#75e5c2;font-family:var(--primary-font-family,system-ui)}
        ha-card{display:block;overflow:hidden;border-radius:22px;background:#111d25;color:#f4f8fa;box-shadow:0 8px 32px #0002}
        header{display:flex;align-items:center;justify-content:space-between;padding:18px 20px;gap:12px}
        h2{margin:0;font-size:17px;letter-spacing:.2px;font-weight:600}.badge{font-size:10px;letter-spacing:1.6px;color:#a3b4bf;display:flex;align-items:center;gap:7px}
        .badge:before{content:'';width:6px;height:6px;border-radius:50%;background:#657780}.badge.live{color:var(--accent)}.badge.live:before{background:var(--accent)}
        .channels{display:flex;gap:8px;padding:0 20px 14px}.channels button{flex:1;padding:9px;border:1px solid #ffffff35;border-radius:10px;color:inherit;background:#1c2c36}.channels button[aria-pressed=true]{border-color:var(--accent);color:var(--accent)}
        .stream-quality{margin:8px 20px 16px;font-size:13px}.stream-quality summary{cursor:pointer;min-height:44px;line-height:44px}.stream-quality summary:focus-visible{outline:2px solid var(--accent)}.stream-quality dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin:8px 0}.stream-quality dd{margin:0;text-align:right}.stream-quality p{line-height:1.5;opacity:.8}
        .screen{position:relative;overflow:hidden;isolation:isolate;background:#081116;aspect-ratio:4/3;display:grid;place-items:center}
        video{width:100%;height:100%;position:absolute;object-fit:contain}.open{z-index:1;border:1px solid #ffffff35;background:#21333dd9;border-radius:50%;width:72px;height:72px;display:grid;place-items:center;color:var(--accent)}
        .open svg{width:30px;height:30px;fill:currentColor;stroke:none;margin-left:4px}.screen-tools{position:absolute;top:12px;right:12px;display:flex;gap:8px}.screen-tools button{padding:9px;background:#081116bf;border:1px solid #ffffff22;border-radius:12px;color:white}
        ha-hls-player{position:absolute;inset:0;width:100%;height:100%}.screen-tools{z-index:2}
        .live-surface{position:absolute;inset:0;touch-action:pan-y;user-select:none;z-index:1}
        .live-surface.panned{touch-action:none;cursor:grab}.live-surface.panned:active{cursor:grabbing}
        .zoom-tools{top:auto;bottom:10px;right:10px;gap:4px}
        .zoom-tools button{min-width:44px;min-height:44px;font-size:20px;line-height:1}
        .zoom-tools .zoom-reset{font-size:13px;font-variant-numeric:tabular-nums}
        .resume{position:absolute;z-index:2;border:1px solid #ffffff50;border-radius:22px;background:#081116ec;color:white;padding:12px 18px;min-height:44px}
        video.priming{opacity:0;pointer-events:none}
        .toolbar{display:grid;grid-template-columns:repeat(auto-fit,minmax(72px,1fr));gap:6px;padding:16px 10px 10px}
        button{font:inherit;cursor:pointer;touch-action:manipulation}button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}button:disabled{opacity:.35;cursor:default}
        .action{min-width:0;min-height:68px;padding:8px 2px;border:1px solid #ffffff13;border-radius:14px;background:#1c2c36;color:#d1dce2;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:7px;font-size:12px}
        .action span{max-width:100%;overflow-wrap:anywhere;line-height:1.2}
        svg{width:23px;height:23px}.action[aria-pressed=true]{background:#75e5c21c;color:var(--accent);border-color:#75e5c27a}.action.working{opacity:.65}
        .status{margin:0;padding:4px 18px 17px;min-height:32px;color:#a7bac6;font-size:12px;line-height:1.5}.status.error{color:#ffc0af}.hint{color:#718793;font-size:10px;letter-spacing:.5px;text-align:right;padding:0 18px 12px}
        [hidden]{display:none!important}:host(:fullscreen){background:#081116;display:grid;place-items:center} :host(:fullscreen) ha-card{width:min(100vw,1100px);max-height:100dvh;overflow:auto}
        :host(:fullscreen) .screen{max-height:100dvh;width:100%}
        @media(orientation:landscape) and (min-width:600px){
          :host(:fullscreen) ha-card{display:grid;grid-template-columns:minmax(0,1fr) clamp(220px,30vw,340px);align-items:center}
          :host(:fullscreen) ha-card>*{grid-column:2}
          :host(:fullscreen) header,:host(:fullscreen) .hint{display:none}
          :host(:fullscreen) .screen{grid-column:1;grid-row:1/10;position:sticky;top:0;align-self:start;height:100dvh;aspect-ratio:auto}
          :host(:fullscreen) .channels{padding:10px 12px 0}
          :host(:fullscreen) .action{min-height:44px}
        }
        @media(max-width:360px){header{padding:15px}.toolbar{gap:4px;padding:12px 8px}.action{font-size:11px}}
        .toolbar{display:flex;flex-direction:column;gap:10px;padding:12px}
        .listening-tools,.output-tools,.photo-tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
        .listening-tools,.photo-tools{grid-template-columns:repeat(auto-fit,minmax(100px,1fr))}
        .output-tools[data-count="1"]{grid-template-columns:1fr}.output-tools .wide{grid-column:1/-1}
        .poster{position:absolute;width:100%;height:100%;object-fit:contain;opacity:.75}
        .poster-label{position:absolute;bottom:0;left:0;right:0;margin:0;padding:10px;background:#000a;color:#fff;font-size:12px;z-index:1;pointer-events:none}
        .connecting{position:absolute;z-index:1;padding:12px;border-radius:10px;background:#081116dc;color:#fff}
        .retry{margin:0 12px 12px;padding:12px;background:#1c2c36;color:inherit;border:1px solid currentColor;border-radius:10px}
        .auto-stop{font-size:12px;padding:0 18px 10px;color:#a7bac6}
        .history-panel{margin:0 12px 12px;padding:12px;border:1px solid #ffffff30;border-radius:14px}
        .history-heading{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.history-heading h3{font-size:14px;flex:1;margin:0}
        .history-heading button{min-height:40px;border:1px solid #ffffff30;border-radius:8px;background:transparent;color:inherit;padding:8px}
        .history-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}
        .history-photo{min-width:0;border:0;border-radius:8px;padding:5px;background:#081116;color:white;overflow-wrap:anywhere}
        .history-photo img{display:block;width:100%;height:120px;object-fit:contain}.history-photo span{font-size:11px}
        .history-message{font-size:12px;line-height:1.5}.history-panel a{color:var(--accent)}
        :host([layout=compact]) header{padding:12px 16px}:host([layout=compact]) .screen{aspect-ratio:16/9}
        :host([layout=compact]) .action{min-height:48px;flex-direction:row;padding:7px;font-size:12px}
        :host([layout=compact]) .toolbar{gap:6px;padding:8px}:host([layout=compact]) .hint{display:none}
        :host([appearance=theme]){--accent:var(--primary-color,#03a9f4)}
        :host([appearance=theme]) ha-card{background:var(--ha-card-background,var(--card-background-color,#fff));color:var(--primary-text-color,#222);border:1px solid var(--divider-color,#ddd)}
        :host([appearance=theme]) .action,:host([appearance=theme]) .channels button,:host([appearance=theme]) .retry{background:var(--secondary-background-color,#eee);color:var(--primary-text-color,#222);border-color:var(--divider-color,#ddd)}
        :host([appearance=theme]) .status,:host([appearance=theme]) .auto-stop,:host([appearance=theme]) .badge{color:var(--secondary-text-color,#666)}
        :host([appearance=theme]) .status.error{color:var(--error-color,#b3261e)}
        :host([appearance=theme]) .history-panel,:host([appearance=theme]) .history-heading button{border-color:var(--divider-color,#ddd)}
        :host([appearance=theme]) .action[aria-pressed=true],:host([appearance=theme]) .channels button[aria-pressed=true]{color:var(--accent);border-color:var(--accent)}
      </style>
      <ha-card>
        <header><h2>WelcomeEye</h2><span class="badge">INTERPHONE</span></header>
        <div class="channels" hidden><button class="channel-1" aria-pressed="true">Entrée 1</button><button class="channel-2" aria-pressed="false">Entrée 2</button></div>
        <div class="screen"><img class="poster" hidden alt=""><video hidden playsinline autoplay muted></video><button class="open" aria-label="Ouvrir la vidéo">${svg('play')}</button>
          <p class="poster-label" hidden></p><span class="connecting" hidden></span>
          <div class="live-surface" hidden></div>
          <button class="resume" hidden></button>
          <div class="screen-tools zoom-tools" hidden><button class="zoom-out" hidden>−</button><button class="zoom-reset" hidden></button><button class="zoom-in">+</button></div>
          <div class="screen-tools"><button class="full" title="Plein écran" aria-label="Plein écran">${svg('full')}</button><button class="close" hidden title="Fermer et libérer la vidéo" aria-label="Fermer la vidéo">${svg('close')}</button></div>
        </div>
        <div class="toolbar">
          <div class="listening-tools">
          <button class="action sound" aria-pressed="false">${svg('sound')}<span>Son coupé</span></button>
          <button class="action mic" aria-pressed="false">${svg('mic')}<span>Micro coupé</span></button>
          </div><div class="output-tools">
          <button class="action strike">${svg('strike')}<span>Gâche</span></button>
          <button class="action gate">${svg('gate')}<span>Portail</span></button>
          <button class="action strike-2" hidden>${svg('strike')}<span>Portillon 2 · à vérifier</span></button>
          <button class="action gate-2" hidden>${svg('gate')}<span>Portail 2 · à vérifier</span></button>
          </div><div class="photo-tools">
          <button class="action snapshot" title="Enregistrer une photo fraîche dans Médias">${svg('camera')}<span>Photo</span></button>
          <button class="action history" aria-expanded="false">${svg('history')}<span>Historique</span></button>
          </div>
        </div><p class="status" role="status" aria-live="polite"></p>
        <button class="retry" hidden></button><div class="auto-stop" hidden></div>
        <details class="stream-quality" hidden><summary></summary><dl>${Object.keys(STREAM_METRICS).map(key=>`<dt class="metric-label-${key}"></dt><dd class="metric-${key}"></dd>`).join('')}</dl><p></p></details>
        <section class="history-panel" hidden role="region"><div class="history-heading"><h3></h3><button class="history-refresh"></button><button class="history-close"></button></div><p class="history-message" role="status"></p><div class="history-grid"></div><a href="/media-browser"></a></section>
        <div class="hint">PHILIPS WELCOMEEYE · LOCAL</div>
      </ha-card>`;
    this._video = this.shadowRoot.querySelector('video');
    this._initLiveGestures();
    this._fullscreenChanged=()=>{this._resetLiveView();this._render();};
    this.shadowRoot.querySelector('ha-card').addEventListener('click',event=>{
      if (event.isTrusted && event.target.closest('button:not(:disabled)')) this._haptic();
    },true);
    this.shadowRoot.querySelector('.resume').onclick=()=>this._playVideo();
    this.shadowRoot.querySelector('.open').onclick = () => this._open();
    this.shadowRoot.querySelector('.close').onclick = () => this._close();
    this.shadowRoot.querySelector('.full').onclick = () => this._fullscreen();
    this.shadowRoot.querySelector('.sound').onclick = () => {
      if (!this._connected) return;
      const player = this._hls || this._video;
      player.muted = !player.muted;
      if (!this._hls) this._playVideo();
      this._render();
    };
    this.shadowRoot.querySelector('.mic').onclick = () => this._toggleMicrophone();
    this.shadowRoot.querySelector('.stream-quality').ontoggle = () => this._syncStats();
    this.shadowRoot.querySelector('.snapshot').onclick = () => this._snapshot();
    this.shadowRoot.querySelector('.history').onclick = () => this._toggleHistory();
    this.shadowRoot.querySelector('.history-close').onclick = () => this._toggleHistory(false);
    this.shadowRoot.querySelector('.history-refresh').onclick = () => this._refreshPhotos(true);
    this.shadowRoot.querySelector('.retry').onclick = () => {this._invalidateSettings();this._open();};
    for (const channel of [1,2]) this.shadowRoot.querySelector('.channel-'+channel).onclick = () => this._selectChannel(channel);
    for (const [target,descriptor] of Object.entries(OUTPUT_TARGETS)) this.shadowRoot.querySelector(descriptor.selector).onclick = () => this._output(target);
  }
  setConfig(config) {
    if (!config || typeof config.entity !== 'string' || !/^camera\.[a-z0-9_]+$/.test(config.entity)) throw new Error(this._t("Choisissez une caméra WelcomeEye"));
    for (const field of NAME_FIELDS) {
      if (config[field] !== undefined && (typeof config[field] !== 'string' || config[field].length > 64)) throw new Error(this._t("Nom d’entrée invalide (64 caractères maximum)"));
    }
    for (const field of ['show_last_photo','show_history','autoplay','echo_cancellation','noise_suppression','auto_gain_control','show_stream_stats','haptic_feedback',...CONFIRM_FIELDS]) {
      if (config[field] !== undefined && typeof config[field] !== 'boolean') throw new Error(this._t('Option invalide'));
    }
    if (config.layout !== undefined && !['full','compact'].includes(config.layout)) throw new Error(this._t('Option invalide'));
    if (config.appearance !== undefined && !['welcomeeye','theme'].includes(config.appearance)) throw new Error(this._t('Option invalide'));
    if (config.auto_close !== undefined && ![0,30,60,120].includes(config.auto_close)) throw new Error(this._t('Option invalide'));
    if (this._config?.entity !== config.entity) {
      ++this._actionGeneration;
      this._close();
      this._settings = null;
      this._outputSettings = null;
      this._channels = null;
      this._selectedEntity = config.entity;
      this._settingsEntity = null;
      this._invalidateSettings();
      this._invalidatePhotos();
      this._historyOpen=false;
      this._autoplayAttempted=false;
    }
    if (!this._config?.autoplay && config.autoplay) this._autoplayAttempted=false;
    this._config = {...config};
    if (!config.autoplay && this._autoOwned) this._close();
    if (config.show_history===false) this._historyOpen=false;
    if (config.show_last_photo===false && !this._historyOpen) this._invalidatePhotos();
    this.shadowRoot.querySelector('h2').textContent = config.name || 'WelcomeEye';
    this._render();
    this._refreshSettings();
    this._refreshPhotos();
    this._maybeAutoplay();
  }
  set hass(hass) { this._hass = hass; this._watchConnection(); if (this._hls) this._hls.hass = hass; this._render(); this._refreshSettings(); this._refreshPhotos(); }
  getCardSize() { return this._config?.layout==='compact' ? 4 : 6; }
  getGridOptions() {return {columns:12,rows:'auto',min_columns:6,min_rows:this.getCardSize()};}
  set preview(value) {this._preview=!!value;if (value && this._autoOwned) this._close();}
  static getStubConfig(hass) {
    return {entity: Object.keys(hass.states).find(id => id.startsWith('camera.') && hass.states[id].attributes.welcomeeye_player), name: 'WelcomeEye'};
  }
  static getConfigElement() { return document.createElement('welcomeeye-card-editor'); }
  connectedCallback() {
    this._autoplayAttempted=false;
    this._inView=false;
    if (typeof IntersectionObserver==='function') {
      this._intersection?.disconnect();
      const observer=new IntersectionObserver(entries=>{
        if (this._intersection!==observer || !this.isConnected || !entries.length) return;
        // Fast scrolling can queue several changes for this card in one batch.
        const latest=entries.reduce((last,entry)=>entry.time>last.time ? entry : last,entries[entries.length-1]);
        this._inView=latest.isIntersecting && latest.intersectionRatio>=.25;
        if (!this._inView && this._autoOwned) this._close();
        this._maybeAutoplay();
      },{threshold:[0,.25]});
      this._intersection=observer;
      observer.observe(this);
    }
    this._watchConnection();
    document.addEventListener('visibilitychange', this._visibility);
    document.addEventListener('fullscreenchange',this._fullscreenChanged);
    document.addEventListener('webkitfullscreenchange',this._fullscreenChanged);
    window.addEventListener('resize',this._resizeLive);
    window.addEventListener('pagehide', this._pagehide);
    this._render();
    this._refreshSettings();
    this._refreshPhotos();
  }
  disconnectedCallback() {
    document.removeEventListener('visibilitychange', this._visibility);
    document.removeEventListener('fullscreenchange',this._fullscreenChanged);
    document.removeEventListener('webkitfullscreenchange',this._fullscreenChanged);
    window.removeEventListener('resize',this._resizeLive);
    window.removeEventListener('pagehide', this._pagehide);
    this._metadataConnection?.removeEventListener?.('ready',this._connectionReady);
    this._metadataConnection=null;
    this._invalidateSettings();
    this._intersection?.disconnect();this._intersection=null;this._inView=false;
    this._invalidatePhotos();
    ++this._actionGeneration;
    this._close();
  }
  _t(text) {return translated(text,presentationLanguage(this._hass,this._entity(),this._settings));}
  _cameraAvailable() {
    const camera = this._hass?.states[this._entity()];
    return !!camera && this._supports('camera') && camera.state !== 'unavailable' && camera.state !== 'unknown';
  }
  _supports(capability) {
    const capabilities = this._hass?.states[this._entity()]?.attributes?.welcomeeye_capabilities;
    // Older 0.4.2 backends have no matrix attribute; preserve their existing card.
    return capabilities === undefined ? true : capabilities[capability] === true;
  }
  _entity() { return this._selectedEntity || this._config?.entity; }
  _channelNumber() { return this._channels?.find(item=>item.entity_id===this._entity())?.channel || 1; }
  _channelName(number) { return this._config?.['channel_'+number+'_name'] || this._t('Entrée ')+number; }
  _videoLabel(capitalized=true) { return (capitalized ? this._t("Vidéo") : this._t("vidéo"))+(this._channels?.length===2 ? ' '+this._channelName(this._channelNumber()) : ''); }
  _outputName(target) { return this._config?.[target+'_name'] || (target.startsWith('strike') ? this._t("Portillon ") : this._t("Portail "))+OUTPUT_TARGETS[target].channel; }
  _outputConfig(target) {
    const expected=OUTPUT_TARGETS[target];if (!expected) return null;
    const settings=this._settings || this._outputSettings;
    if (settings?.outputs !== undefined) {
      const value=settings.outputs?.[target];
      return value && value.channel===expected.channel && value.output===expected.output && /^button\.[a-z0-9_]+$/.test(value.entity_id) ? value : null;
    }
    // Older releases expose only the two primary output entities.
    const name=target.split('_')[0], entity_id=settings?.buttons?.[name];
    return expected.channel===1 && entity_id && (this._supports(name) || settings.buttons_channel===1)
      ? {entity_id,channel:1,output:expected.output,validation_status:'existing'} : null;
  }
  _invalidateSettings() {
    clearTimeout(this._settingsRetryTimer);this._settingsRetryTimer=null;this._settingsRetryCount=0;
    clearTimeout(this._settingsRequest?.timeout);this._settingsRequest?.cancel?.();
    this._settingsRevision++;this._settingsKey=null;this._settingsAttemptKey=null;this._settingsObservedKey=null;this._settingsRequest=null;
  }
  _watchConnection() {
    const connection=this._hass?.connection;
    if (connection===this._metadataConnection) return;
    this._cancelCandidates?.();
    this._metadataConnection?.removeEventListener?.('ready',this._connectionReady);
    this._metadataConnection=connection;
    connection?.addEventListener?.('ready',this._connectionReady);
    this._invalidateSettings();
    this._invalidatePhotos();
  }
  _metadataKey(entity=this._entity()) {
    const states=this._hass?.states || {};
    const related=Object.entries(states).filter(([id,state])=>
      (id.startsWith('camera.') && state.attributes?.welcomeeye_player && [1,2].includes(state.attributes.welcomeeye_channel)) ||
      (id.startsWith('button.') && Object.hasOwn(OUTPUT_TARGETS,state.attributes?.welcomeeye_output_target || '')))
      .map(([id,state])=>[id,!['unavailable','unknown'].includes(state.state),state.attributes.welcomeeye_channel,
        state.attributes.welcomeeye_multichannel_available,state.attributes.welcomeeye_output_target,state.attributes.welcomeeye_language]).sort((a,b)=>a[0].localeCompare(b[0]));
    return JSON.stringify([entity,!!states[entity],this._hass?.connection?.connected,states[entity]?.attributes?.welcomeeye_language,related]);
  }
  _applySettings(settings, entity, key=this._metadataKey(entity)) {
    clearTimeout(this._settingsRetryTimer);this._settingsRetryTimer=null;this._settingsRetryCount=0;
    this._settings=settings; this._outputSettings=settings; this._settingsEntity=entity;
    this._settingsKey=key;
    this._channels=Array.isArray(settings.channels) ? settings.channels.filter(item=>[1,2].includes(item.channel) && /^camera\.[a-z0-9_]+$/.test(item.entity_id)) : [];
    this._render();
    this._refreshPhotos();
    this._maybeAutoplay();
  }
  _refreshSettings() {
    const entity=this._entity();
    if (!this.isConnected || document.hidden) return;
    if (!this._config || !this._hass || this._hass.connection?.connected===false || ![1,2].includes(this._hass.states[entity]?.attributes?.welcomeeye_channel)) {
      if (this._settingsObservedKey!=null) this._invalidateSettings();
      return;
    }
    const key=this._metadataKey(entity);
    if (this._settingsObservedKey!==key) {this._invalidateSettings();this._settingsObservedKey=key;}
    if (this._settingsKey===key || this._settingsRequest?.key===key || this._settingsAttemptKey===key) return;
    this._settingsAttemptKey=key;
    const request={entity,key,generation:this._actionGeneration,revision:this._settingsRevision};this._settingsRequest=request;
    const deadline=new Promise((_,reject)=>{
      request.cancel=()=>reject(new Error('metadata_cancelled'));
      request.timeout=setTimeout(()=>reject(new Error('metadata_timeout')),5000);
    });
    request.promise=Promise.race([deadline,Promise.resolve().then(()=>{
      if (request!==this._settingsRequest || request.generation!==this._actionGeneration || request.revision!==this._settingsRevision
          || entity!==this._entity() || !this.isConnected || document.hidden || this._hass.connection?.connected===false) throw new Error('metadata_cancelled');
      return this._hass.callWS({type:'welcomeeye_local/player_config',entity_id:entity});
    })]).then(settings=>{
      if (request===this._settingsRequest && request.generation===this._actionGeneration && request.revision===this._settingsRevision && entity===this._entity()) this._applySettings(settings,entity,key);
    }).catch(error=>{
      if (request!==this._settingsRequest || request.revision!==this._settingsRevision || entity!==this._entity()) return;
      if (error?.message==='metadata_cancelled') {this._settingsAttemptKey=null;return;}
      // Only read-only metadata is retried. Never replay media or output actions.
      const forbidden=['unauthorized','not_allowed','forbidden'].includes(error?.code);
      const delay=[1000,3000][this._settingsRetryCount || 0];
      if (!forbidden && delay!==undefined) {
        this._settingsRetryCount=(this._settingsRetryCount || 0)+1;
        this._settingsRetryTimer=setTimeout(()=>{
          this._settingsRetryTimer=null;
          if (request.revision!==this._settingsRevision || key!==this._metadataKey() || entity!==this._entity()) return;
          this._settingsAttemptKey=null;this._refreshSettings();
        },delay);
      } else if (!this._connected && !this._opening) {
        this._message(forbidden ? this._t("Accès aux commandes non autorisé.") : this._t("Réglages de la carte indisponibles. Rechargez le tableau de bord."),true);
      }
    }).finally(()=>{clearTimeout(request.timeout);if (this._settingsRequest===request) {this._settingsRequest=null;this._refreshSettings();}});
  }
  async _selectChannel(number) {
    const target=this._channels?.find(item=>item.channel===number);
    if (!target || target.entity_id===this._entity() || this._switching || this._outputBusy) return;
    const reopen=!!(this._pc || this._opening || this._hls || this._fallbackPending);
    const wasHls=!!this._hls;
    this._switching=true;
    const closing=this._close(), generation=this._generation;
    this._message(this._t("Sélection de ")+this._channelName(number)+'…');
    try {
      if (!(await closing)) throw new Error(this._t("Fermeture du lecteur non confirmée ; aucun changement effectué."));
      if (generation!==this._generation || !this.isConnected || document.hidden) return;
      // HA owns its HLS lease: removing the browser player does not acknowledge
      // upstream media release. A later explicit attempt is still checked by HA.
      if (wasHls) throw new Error(this._t("Lecteur Home Assistant fermé. Fermez les autres lecteurs et attendez la libération du flux avant de sélectionner une autre entrée."));
      this._selectedEntity=target.entity_id;this._settings=null;this._settingsEntity=null;this._invalidateSettings();
      this._invalidatePhotos();this._drawHistory();
      this._message(this._channelName(number)+this._t(" sélectionnée"));
      if (reopen) await this._open(); else this._refreshSettings();
    } catch (error) {if (generation===this._generation) this._message(error.message,true);}
    finally {this._switching=false;this._render();}
  }
  _maybeAutoplay() {
    if (!this._config?.autoplay || this._autoplayAttempted || !this._inView || this._preview
        || !this.isConnected || document.hidden || !this._cameraAvailable()
        || this._settingsEntity!==this._entity() || this._switching || this._outputBusy) return;
    this._autoplayAttempted=true;
    this._autoOwned=true;
    this._open(); // One attempt per mount/opt-in. Never retry or enable sound/mic.
  }
  _syncAutoClose() {
    if (this._connected && this._liveStartedAt==null) this._liveStartedAt=Date.now();
    const seconds=this._config?.auto_close || 0;
    const key=this._liveStartedAt!=null && seconds ? `${this._generation}:${seconds}:${this._liveStartedAt}` : null;
    if (key===this._autoCloseKey) return;
    clearTimeout(this._autoCloseTimer);this._autoCloseTimer=null;this._autoCloseKey=key;
    if (key==null) return;
    const generation=this._generation;
    this._autoCloseTimer=setTimeout(()=>{
      if (generation!==this._generation || !this.isConnected) return;
      this._close();this._message(this._t('Vidéo fermée automatiquement · micro coupé'));
    },Math.max(0,this._liveStartedAt+seconds*1000-Date.now()));
  }
  _invalidatePhotos() {
    this._photoViewer?.close(false);this._photoViewer=null;
    for (const cancel of this._photoCancellations) cancel();
    ++this._photoRevision;this._photosKey=null;this._photoBusy=false;this._photos=[];
    this._posterUrl=null;this._photoError=false;this._photosMore=false;
    const poster=this.shadowRoot?.querySelector('.poster');
    if (poster) {poster.hidden=true;poster.removeAttribute?.('src');}
    this.shadowRoot?.querySelector('.history-grid').replaceChildren?.();
  }
  _photoKey() {
    return JSON.stringify([this._entity(),Object.values(this._settings?.images || {}).map(id=>[
      id,this._hass?.states[id]?.attributes?.captured_at,this._hass?.states[id]?.attributes?.media_content_id])]);
  }
  async _photoUrl(photo) {
    this._photoUrls ||= new WeakMap();
    if(this._photoUrls.has(photo))return this._photoUrls.get(photo);
    const pending=this._resolvePhotoUrl(photo);this._photoUrls.set(photo,pending);
    try{return await pending;}catch(error){this._photoUrls.delete(photo);throw error;}
  }
  async _resolvePhotoUrl(photo) {
    if (!photo?.media_content_id?.startsWith('media-source://welcomeeye_local/')) throw new Error('invalid_photo');
    const result=await this._photoCall({type:'media_source/resolve_media',media_content_id:photo.media_content_id});
    const base=new URL(this._hass.hassUrl('/'));
    const url=new URL(result.url,base);
    // Saved HA files only. Never camera_proxy, remote URLs or new captures.
    if (url.origin!==base.origin || !url.pathname.startsWith('/media/') || url.username || url.password) throw new Error('invalid_photo_url');
    return url.href;
  }
  async _photoCall(message) {
    let timer,cancel;
    const stopped=new Promise((_,reject)=>{
      cancel=()=>{clearTimeout(timer);reject(new Error('photo_cancelled'));};
      timer=setTimeout(()=>reject(new Error('photo_timeout')),12000);
    });
    this._photoCancellations.add(cancel);
    try {return await Promise.race([this._hass.callWS(message),stopped]);}
    finally {clearTimeout(timer);this._photoCancellations.delete(cancel);}
  }
  _photoLabel(photo) {
    const match=/^(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-(\d{2})/.exec(photo?.name || '');
    if (!match) return photo?.day || '';
    const locale=presentationLanguage(this._hass,this._entity(),this._settings);
    const date=new Date(`${match[1]}T${match[2]}:${match[3]}:${match[4]}`);
    return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'medium'}).format(date) : photo.day;
  }
  async _refreshPhotos(force=false) {
    if (!this._config || !this._hass || !this.isConnected || document.hidden
        || this._hass.connection?.connected===false || this._settingsEntity!==this._entity()
        || this._settings?.photo_history_supported!==true
        || (this._config.show_last_photo===false && !this._historyOpen)) return;
    const key=this._photoKey();
    if ((!force && key===this._photosKey) || (this._photoBusy && key===this._photosKey)) return;
    for (const cancel of this._photoCancellations) cancel();
    this._photosKey=key;this._photoBusy=true;this._photoError=false;this._posterUrl=null;
    const revision=++this._photoRevision,entity=this._entity();
    const current=()=>revision===this._photoRevision && this.isConnected && entity===this._entity() && !document.hidden;
    this._drawHistory();this._render();
    try {
      const result=await this._photoCall({type:'welcomeeye_local/player_photos',entity_id:entity});
      if (!current()) return;
      this._photos=(Array.isArray(result?.photos) ? result.photos : []).filter(photo=>
        photo.channel===this._channelNumber() && typeof photo.name==='string' && typeof photo.day==='string'
        && photo.media_content_id?.startsWith('media-source://welcomeeye_local/')).slice(0,12);
      this._photosMore=result.more===true;
      if (this._photos.length && this._config.show_last_photo!==false) {
        const url=await this._photoUrl(this._photos[0]);
        if (!current()) return;
        this._posterUrl=url;
        const poster=this.shadowRoot.querySelector('.poster');
        poster.onerror=()=>{if(current()){this._posterUrl=null;this._render();}};
        poster.src=url;
      }
    } catch {if (current()) {this._photoError=true;this._photos=[];this._posterUrl=null;}}
    finally {
      if (current()) {this._photoBusy=false;this._drawHistory();this._render();}
    }
  }
  _toggleHistory(open=!this._historyOpen) {
    this._historyOpen=!!open;
    this._drawHistory();this._render();
    if (open) this._refreshPhotos(true);
    else this.shadowRoot.querySelector('.history').focus?.();
  }
  _drawHistory() {
    const root=this.shadowRoot.querySelector('.history-grid');
    root.replaceChildren?.();
    const q=s=>this.shadowRoot.querySelector(s);
    q('.history-panel').hidden=!this._historyOpen;
    q('.history-panel').setAttribute('aria-label',this._t('Photos enregistrées'));
    q('.history-heading h3').textContent=this._t('Photos enregistrées')+(this._channels?.length===2 ? ' · '+this._channelName(this._channelNumber()) : '');
    q('.history-refresh').textContent=this._t('Actualiser');q('.history-refresh').disabled=!!this._photoBusy;
    q('.history-close').textContent=this._t('Fermer');q('.history-panel a').textContent=this._t('Consulter dans Média');
    q('.history-message').textContent=this._photoBusy ? this._t('Chargement des photos…') : this._photoError
      ? this._t('Photos indisponibles. Vérifiez vos droits et actualisez.') : !this._photos.length
        ? this._t('Aucune photo enregistrée pour cette entrée.') : this._photosMore ? this._t('Les 12 dernières photos.') : '';
    if (!this._historyOpen || this._photoBusy) return;
    const revision=this._photoRevision;
    for (const photo of this._photos) {
      const button=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
      button.className='history-photo';button.setAttribute('aria-label',this._t('Agrandir la photo')+' · '+this._photoLabel(photo));
      button.onclick=()=>this._viewPhoto(photo,button);
      label.textContent=this._photoLabel(photo);img.alt=label.textContent;img.loading='lazy';img.referrerPolicy='no-referrer';
      img.onerror=()=>{img.hidden=true;label.textContent=this._t('Photo indisponible')+' · '+this._photoLabel(photo);};
      button.append(img,label);root.append(button);
      this._photoUrl(photo).then(url=>{
        if (revision===this._photoRevision && this._historyOpen && img.isConnected) img.src=url;
      }).catch(()=>{if(revision===this._photoRevision && img.isConnected) img.onerror();});
    }
  }
  _viewPhoto(photo,opener) {
    if(!this.isConnected||document.hidden||!this._historyOpen||!this._photos.includes(photo))return;
    this._photoViewer?.close(false);
    const viewer=document.createElement('welcomeeye-photo-viewer');this._photoViewer=viewer;this.shadowRoot.append(viewer);
    viewer.show(this._photos,this._photos.indexOf(photo),{resolve:p=>this._photoUrl(p),label:p=>this._photoLabel(p),opener,
      labels:{previous:this._t('Photo précédente'),next:this._t('Photo suivante'),close:this._t('Fermer'),in:this._t('Zoom avant'),out:this._t('Zoom arrière'),reset:this._t('Réinitialiser le zoom'),loading:this._t('Chargement des photos…'),error:this._t('Photo indisponible')}});
  }
  async _playVideo() {
    // Resume only the attached stream. A browser playback refusal must not
    // negotiate another viewer or request microphone access.
    const video=this._video,attempt=++this._playAttempt;
    if (!this._pc || !video.srcObject || !this.isConnected || document.hidden) return;
    const current=()=>this._video===video && attempt===this._playAttempt && !!this._pc;
    try {
      await video.play();
      if (current() && this._playBlocked) {this._playBlocked=false;this._render();}
    } catch (error) {
      if (!current() || error?.name==='AbortError') return;
      this._playBlocked=true;
      if (!video.muted) {
        video.muted=true;
        this._message(this._t("Lecture du son bloquée par le navigateur"),true);
        // Autoplay policies often permit muted playback. Try it once.
        return this._playVideo();
      }
      this._render();
    }
  }
  _haptic() {
    // Let HA Companion honour its own vibration and accessibility preferences.
    if (this._config?.haptic_feedback && !this._preview)
      this.dispatchEvent(new CustomEvent('haptic',{bubbles:true,composed:true,detail:'light'}));
  }
  _initLiveGestures() {
    const q=s=>this.shadowRoot.querySelector(s),surface=q('.live-surface');
    this._playAttempt=0;this._livePointers=new Map();
    this._zoom=1;this._panX=this._panY=0;
    this._resizeLive=()=>{if (this._zoom>1) this._setLiveZoom(this._zoom);};
    q('.zoom-in').onclick=()=>this._setLiveZoom(this._zoom+.5);
    q('.zoom-out').onclick=()=>this._setLiveZoom(this._zoom-.5);
    q('.zoom-reset').onclick=()=>this._resetLiveView();
    const points=this._livePointers;
    const geometry=()=>{
      const [a,b]=points.values();
      return b ? {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)} : a;
    };
    surface.onpointerdown=e=>{
      if (e.button!==0 || surface.hidden || points.size>=2) return;
      surface.setPointerCapture(e.pointerId);
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      this._tapStart=points.size===1 ? {x:e.clientX,y:e.clientY,time:e.timeStamp} : null;
      if (points.size>1) this._lastTap=null;
    };
    surface.onpointermove=e=>{
      if (!points.has(e.pointerId)) return;
      const before=geometry();
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const after=geometry(),tap=this._tapStart;
      if (tap && Math.hypot(after.x-tap.x,after.y-tap.y)>8) this._tapStart=null;
      if (points.size===1 && this._zoom===1) return;
      const rect=surface.getBoundingClientRect();
      const scale=Math.min(4,Math.max(1,before.d>1 ? this._zoom*after.d/before.d : this._zoom));
      // Scale around the pinch midpoint, in untransformed screen coordinates.
      const k=scale/this._zoom;
      this._setLiveZoom(scale,
        after.x-before.x+k*this._panX+(1-k)*(before.x-rect.left-rect.width/2),
        after.y-before.y+k*this._panY+(1-k)*(before.y-rect.top-rect.height/2));
    };
    surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=e=>{
      if (!points.delete(e.pointerId)) return;
      const tap=this._tapStart,prior=this._lastTap;
      this._tapStart=this._lastTap=null;
      if (e.type!=='pointerup' || !tap || e.pointerType==='mouse' || e.timeStamp-tap.time>300
          || Math.hypot(tap.x-e.clientX,tap.y-e.clientY)>8) return;
      this._touchEnd=e.timeStamp;
      if (prior && e.timeStamp-prior.time<=340 && Math.hypot(prior.x-tap.x,prior.y-tap.y)<32) {
        this._haptic();this._fullscreen();
      } else this._lastTap={...tap,time:e.timeStamp};
    };
    surface.ondblclick=e=>{
      if (surface.hidden || (e.sourceCapabilities?.firesTouchEvents!==false && e.timeStamp-this._touchEnd<600)) return;
      this._fullscreen();
    };
  }
  _resetLiveView() {
    this._livePointers.clear();
    this._tapStart=this._lastTap=null;
    this._setLiveZoom(1,0,0);
  }
  _setLiveZoom(scale,x=this._panX,y=this._panY) {
    const q=s=>this.shadowRoot.querySelector(s),surface=q('.live-surface');
    const player=this._hls || this._video;
    this._zoom=scale=Math.min(4,Math.max(1,scale));
    const clamp=(n,span)=>Math.sign(n)*Math.min(Math.abs(n),Math.max(0,span)/2);
    // Keep letterboxing from turning into blank space while dragging.
    const w=surface.clientWidth || 0,h=surface.clientHeight || 0;
    const fit=player.videoWidth && player.videoHeight ? Math.min(w/player.videoWidth,h/player.videoHeight) : 0;
    this._panX=clamp(x,(fit ? fit*player.videoWidth : w)*scale-w);
    this._panY=clamp(y,(fit ? fit*player.videoHeight : h)*scale-h);
    if (player.style) player.style.transform=scale===1 ? '' :
      'translate('+this._panX+'px,'+this._panY+'px) scale('+scale+')';
    surface.classList.toggle('panned',scale>1);
    const reset=q('.zoom-reset'),out=q('.zoom-out'),inside=q('.zoom-in');
    reset.textContent=Math.round(scale*100)+'%';
    reset.hidden=out.hidden=scale===1;
    inside.disabled=scale===4;
    const focus=this.shadowRoot.activeElement;
    if (reset.hidden && (focus===reset || focus===out)) inside.focus();
    if (inside.disabled && focus===inside) reset.focus();
  }
  async _fullscreen() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (!exit) throw new Error();
        await exit.call(document);
      } else {
        const enter = this.requestFullscreen || this.webkitRequestFullscreen;
        if (enter) await enter.call(this);
        else if (this._videoReady && this._video.webkitEnterFullscreen) {
          // Native iPhone fullscreen hides the card's microphone switch.
          if (this._mic || this._micPending) this._stopMicrophone();
          this._video.webkitEnterFullscreen();
        } else throw new Error();
      }
      this._render();
    } catch { this._message(this._t("Plein écran indisponible dans ce navigateur"), true); }
  }
  _message(text, error=false, retryVideo=false) {
    this._statusMessage=typeof text==='function' ? text : null;
    this._status=this._statusMessage ? this._statusMessage() : this._t(text);
    this._error=error; this._retryable=error && retryVideo; this._render();
  }
  _render() {
    const q = s => this.shadowRoot.querySelector(s);
    this.setAttribute('layout',this._config?.layout || 'full');
    this.setAttribute('appearance',this._config?.appearance || 'welcomeeye');
    const full=this.getRootNode?.().fullscreenElement===this || document.webkitFullscreenElement===this;
    for (const [selector,label] of [['.full',full?'Quitter le plein écran':'Plein écran'],['.zoom-in','Zoom avant'],['.zoom-out','Zoom arrière'],['.zoom-reset','Réinitialiser le zoom']]) {
      q(selector).title=this._t(label);q(selector).setAttribute('aria-label',this._t(label));
    }
    q('.close').title=this._t('Fermer et libérer la vidéo');
    const available = this._cameraAvailable();
    const active = !!(this._opening || this._pc || this._hls || this._fallbackPending);
    const hasVideo = !!(this._connected && (this._hls || (this._pc && this._videoReady)));
    // Keep an attached video in the layout for mobile decoders. Until a
    // decoded frame arrives, the poster covers it and native UI stays invisible.
    const priming=!!(this._pc && this._hasVideoTrack && !hasVideo);
    this._video.hidden=!priming && !(hasVideo && this._pc && !this._hls);
    this._video.classList.toggle('priming',priming);
    this._video.setAttribute('aria-hidden',String(priming || this._video.hidden));
    q('.zoom-tools').hidden=q('.live-surface').hidden=!hasVideo;
    q('.resume').hidden=!(this._pc && this._connected && this._playBlocked);
    q('.resume').textContent=this._t('Reprendre la lecture');
    const muted = (this._hls || this._video).muted;
    q('.poster').hidden=hasVideo || !this._posterUrl || this._config?.show_last_photo===false;
    q('.poster').alt=this._t('Photos enregistrées');
    q('.poster-label').hidden=q('.poster').hidden;
    q('.poster-label').textContent=this._t('Photo enregistrée · ')+this._photoLabel(this._photos[0])+(this._channels?.length===2 ? ' · '+this._channelName(this._channelNumber()) : '');
    q('.connecting').hidden=!active || hasVideo || !q('.resume').hidden;q('.connecting').textContent=this._t('Connexion en cours…');
    q('.retry').hidden=!this._retryable || active;q('.retry').textContent=this._t('Réessayer la vidéo');q('.retry').disabled=!available;
    q('.history').hidden=this._config?.show_history===false;q('.history span').textContent=this._t('Historique');
    q('.history').disabled=this._settings?.photo_history_supported!==true;
    q('.history').setAttribute('aria-expanded',String(!!this._historyOpen));
    q('.history-panel').hidden=!this._historyOpen;
    this._syncAutoClose();
    this._syncStats();
    q('.auto-stop').hidden=!this._connected || !this._config?.auto_close;
    q('.auto-stop').textContent=this._t('Arrêt automatique : ')+(this._config?.auto_close || 0)+' s';
    for (const [control, capability] of Object.entries({sound:'downstream_audio',mic:'talkback',snapshot:'manual_snapshot'})) {
      q('.'+control).hidden = !this._supports(capability);
    }
    const multiple=this._channels?.length===2;
    q('.channels').hidden=!multiple;
    for (const channel of [1,2]) {
      q('.channel-'+channel).textContent=this._channelName(channel);
      q('.channel-'+channel).setAttribute('aria-label',this._t("Sélectionner ")+this._channelName(channel));
      q('.channel-'+channel).setAttribute('aria-pressed',String(channel===this._channelNumber()));
      q('.channel-'+channel).disabled=!!(this._switching || this._outputBusy);
    }
    q('.open').setAttribute('aria-label',this._t("Ouvrir la ")+this._videoLabel(false));
    q('.close').setAttribute('aria-label',this._t("Fermer la ")+this._videoLabel(false));
    q('.open').hidden = active;
    q('.open').disabled = !available || !!this._switching || !!this._outputBusy;
    q('.close').hidden = !active;
    q('.badge').textContent = !q('.resume').hidden ? this._t("EN PAUSE") : hasVideo ? (this._hls ? this._t("VIA HOME ASSISTANT") : this._t("EN DIRECT")) : active ? this._t("CONNEXION") : this._t("INTERPHONE");
    q('.badge').classList.toggle('live', hasVideo && q('.resume').hidden);
    q('.sound').disabled = !this._connected;
    q('.sound').setAttribute('aria-pressed', String(!muted));
    q('.sound span').textContent = muted ? this._t("Son coupé") : this._t("Son actif");
    q('.mic').disabled = this._playBlocked || !this._connected || !this._settings?.microphone_allowed || this._channel?.readyState !== 'open';
    q('.mic').setAttribute('aria-pressed', String(!!this._mic));
    q('.mic span').textContent = this._hls ? this._t("Micro indisponible") : this._micPending ? this._t("Annuler micro") : this._mic ? this._t("Micro actif") : this._t("Micro coupé");
    for (const [target,descriptor] of Object.entries(OUTPUT_TARGETS)) {
      const output=this._outputConfig(target), button=q(descriptor.selector), name=this._outputName(target);
      const trial=output?.validation_status==='hardware_pending';
      button.hidden=(this._settings || this._outputSettings) ? !output : descriptor.channel===2 || !this._supports(target.split('_')[0]);
      button.disabled=button.hidden || !available || !!this._outputBusy || !!this._switching || !output || this._settingsEntity!==this._entity();
      button.classList.toggle('working',this._outputBusy===target);
      q(descriptor.selector+' span').textContent=name+(trial ? this._t(" · à vérifier") : '');
      button.setAttribute('aria-label',this._t("Commander ")+name+' — '+this._channelName(descriptor.channel)+(trial ? this._t(" · à vérifier") : ''));
      button.title=trial ? name+this._t(" : cible physique à confirmer, vérifiez le résultat sur place") : name;
      const context={entity:this._entity(),generation:this._generation,actionGeneration:this._actionGeneration};
      button.onclick=()=>this._output(target,context);
    }
    const snapshotNeedsLive=this._hass?.states[this._entity()]?.attributes?.welcomeeye_snapshot_requires_live===true;
    q('.snapshot').disabled = !available || !!this._snapshotBusy || (snapshotNeedsLive && !this._connected);
    q('.snapshot').title=snapshotNeedsLive && !this._connected ? this._t("Ouvrez le direct pour prendre une photo") : this._t("Enregistrer une photo fraîche dans Médias");
    q('.snapshot').classList.toggle('working', !!this._snapshotBusy);
    q('.snapshot span').textContent = this._snapshotBusy ? this._t("Capture…") : this._t("Photo");
    q('.listening-tools').hidden=q('.sound').hidden && q('.mic').hidden;
    q('.output-tools').hidden=Object.values(OUTPUT_TARGETS).every(item=>q(item.selector).hidden);
    const visibleOutputs=Object.values(OUTPUT_TARGETS).map(item=>q(item.selector)).filter(button=>!button.hidden);
    q('.output-tools').setAttribute('data-count',String(visibleOutputs.length));
    for (const item of Object.values(OUTPUT_TARGETS)) q(item.selector).classList.toggle('wide',visibleOutputs.length===3 && q(item.selector)===visibleOutputs.at(-1));
    q('.photo-tools').hidden=q('.snapshot').hidden && q('.history').hidden;
    if (this._statusMessage) this._status=this._statusMessage();
    q('.status').textContent = !q('.resume').hidden ? this._t('Reprendre la lecture') : this._t(this._status);
    q('.status').classList.toggle('error', !!this._error);
  }
  async _readOpenSettings(entity) {
    const request={};this._openSettingsRequest=request;
    const deadline=new Promise((_,reject)=>{
      request.cancel=()=>{clearTimeout(request.timeout);reject(new Error('metadata_cancelled'));};
      request.timeout=setTimeout(()=>reject(new Error(this._t("Réglages de la carte indisponibles. Rechargez le tableau de bord."))),5000);
    });
    try {return await Promise.race([this._hass.callWS({type:'welcomeeye_local/player_config',entity_id:entity}),deadline]);}
    finally {
      clearTimeout(request.timeout);
      if (this._openSettingsRequest===request) this._openSettingsRequest=null;
    }
  }
  _collectCandidates(pc, request, connection) {
    const pending=[];
    let active=true, sending=false, ended=false, limitReached=false;
    const cancel=()=>{
      if (!active) return;
      active=false;
      pending.length=0;
      pc.onicecandidate=null;
      connection.removeEventListener?.('disconnected',cancel);
      this._cancelCandidates=null;
    };
    this._cancelCandidates=cancel;
    connection.addEventListener?.('disconnected',cancel);
    const flush=async()=>{
      if (!active || sending || !request.answerReady || !request.token) return;
      sending=true;
      try {
        while (active && (pending.length || ended)) {
          if (connection.connected===false || connection!==this._hass.connection) {cancel();return;}
          const candidate=pending.length ? pending.shift() : null;
          try {
            await connection.sendMessagePromise({type:'welcomeeye_local/player_candidate',
              entity_id:request.entity,session_id:request.token,candidate});
          } catch (error) {
            // A rejected route does not invalidate other host, STUN or TURN routes.
            if (candidate!==null && error?.code==='invalid_candidate') continue;
            if (candidate!==null && error?.code==='candidate_limit') {
              limitReached=true;pending.length=0;continue;
            }
            if (active) {this._close();this._message(this._t("Négociation vidéo impossible"),true,true);}
            return;
          }
          if (active && candidate===null) cancel();
        }
      } finally {sending=false;}
    };
    pc.onicecandidate=({candidate})=>{
      if (!active || ended) return;
      if (candidate===null) {
        // Only a null event ends gathering across every ICE transport.
        ended=true;
      } else {
        if (!candidate?.candidate || limitReached) return;
        // Keep room for later TURN candidates even on hosts with many interfaces.
        if (pending.length===128) pending.shift();
        pending.push({candidate:candidate.candidate,sdpMid:candidate.sdpMid,sdpMLineIndex:candidate.sdpMLineIndex});
      }
      flush();
    };
    return flush;
  }
  _waitForIceGathering(pc) {
    return new Promise((resolve,reject) => {
      let timer;
      const done=() => { clearTimeout(timer); this._cancelIceWait=null; pc.removeEventListener('icegatheringstatechange',check); pc.removeEventListener('connectionstatechange',check); };
      const check=() => {
        if (pc.connectionState === 'closed') { done(); reject(new Error('Connexion annulée')); }
        else if (pc.iceGatheringState === 'complete') { done(); resolve(); }
      };
      this._cancelIceWait=() => { done(); resolve(); };
      timer=setTimeout(() => {done(); resolve();},8000);
      pc.addEventListener('icegatheringstatechange',check); pc.addEventListener('connectionstatechange',check); check();
    });
  }
  async _open() {
    if (this._opening || this._pc || this._hls || this._fallbackPending || this._outputBusy || !this._cameraAvailable() || !this.isConnected || document.hidden) return;
    const generation = ++this._generation;
    this._autoplayAttempted=true;
    this._opening = true;
    this._message(()=> this._t("Connexion ")+this._videoLabel(false)+'…');
    try {
      if (this._closePromise && !(await this._closePromise)) throw new Error(this._t("Fermeture précédente non confirmée. Rechargez la carte."));
      if (generation !== this._generation || !this.isConnected || document.hidden) return;
      const entity=this._entity();
      const connection=this._hass.connection;
      const settingsKey=this._metadataKey(entity);
      const settings = await this._readOpenSettings(entity);
      if (generation !== this._generation || !this.isConnected) return;
      if (connection!==this._hass.connection || connection.connected===false) {
        throw new Error(this._t("Connexion interrompue. Rouvrez la vidéo pour réessayer."));
      }
      this._applySettings(settings,entity,settingsKey);
      if (typeof RTCPeerConnection !== 'function') { await this._fallback(); return; }
      const pc = this._pc = new RTCPeerConnection(settings.configuration);
      // A fresh element cannot inherit decoded data or queued DOM events from
      // a previous stream. Peer connectivity alone does not provide a frame.
      const video = document.createElement('video');
      video.hidden=video.autoplay=video.playsInline=video.muted=true;
      video.setAttribute('playsinline','');video.setAttribute('muted','');
      this._video.replaceWith(video);this._video=video;this._videoReady=false;
      const remote = this._remote = new MediaStream();
      const current=()=>generation===this._generation && this._pc===pc && this._video===video
        && video.srcObject===remote && this.isConnected && !document.hidden;
      video.onvolumechange=()=>{if (current()) this._render();};
      video.onpause=()=>{
        if (current() && this._connected && this._videoReady && video.paused) {
          this._playBlocked=true;
          if (this._mic || this._micPending) {
            this._stopMicrophone();
            this._message(this._t("Micro coupé"));
          } else this._render();
        }
      };
      video.onplaying=()=>{
        if (!current()) return;
        this._playBlocked=false;
        if (!this._videoReady) video.onloadeddata?.();
        this._render();
      };
      const frameReady=()=>{
        if (!current()
            || video.readyState<2 || !video.videoWidth || !video.videoHeight) return;
        this._videoReady=true;this._awaitFreshFrame=false;
        clearTimeout(this._firstFrameTimeout);this._firstFrameTimeout=null;
        video.onloadeddata=video.oncanplay=video.onresize=null;
        this._render();
      };
      video.onloadeddata=video.oncanplay=video.onresize=frameReady;
      video.srcObject=remote;
      pc.addTransceiver('video', {direction:'recvonly'});
      this._audioSender = pc.addTransceiver('audio', {direction:'sendrecv'}).sender;
      const dc = this._channel = pc.createDataChannel('welcomeeye-control');
      dc.onopen = () => { if (generation === this._generation) this._render(); };
      dc.onclose = () => {
        if (generation !== this._generation) return;
        this._stopMicrophone(false);
        this._message(this._t("Micro coupé : canal de contrôle fermé"),true);
      };
      dc.onmessage = event => {
        let message;
        try { message=JSON.parse(event.data); } catch { return; }
        if (generation !== this._generation || !message || message.type !== 'microphone' || message.id !== this._micId) return;
        if (!message.enabled || message.error) {
          this._stopMicrophone(false);
          this._message(message.error || this._t("Micro coupé"), !!message.error);
          return;
        }
        this._micPending=false; this._mic=true;
        clearInterval(this._heartbeat); clearTimeout(this._micTimeout);
        for (const track of this._local?.getTracks() || []) track.enabled=true;
        this._heartbeat=setInterval(() => {
          try {
            if (dc.readyState === 'open') dc.send(JSON.stringify({type:'heartbeat'}));
            else this._stopMicrophone(false);
          } catch { this._stopMicrophone(false); this._message(this._t("Micro coupé : canal de contrôle fermé"),true); }
        },1000);
        this._message(this._t("Micro actif — vous pouvez parler"));
      };
      pc.ontrack = event => {
        if (!current()) return;
        remote.addTrack(event.track);
        if (event.track.kind==='video') {
          this._hasVideoTrack=true;
          this._render();
        }
        event.track.onunmute=()=>{
          if (!current()) return;
          video.onloadeddata?.();
          if (video.paused && !this._playBlocked) this._playVideo();
        };
        this._playVideo();
      };
      pc.onconnectionstatechange = () => {
        if (generation !== this._generation) return;
        if (pc.connectionState === 'connected') {
          clearTimeout(this._connectTimeout); clearTimeout(this._disconnectTimeout);
          if (this._awaitFreshFrame && this._frameCallback==null) {
            this._frameCallback=video.requestVideoFrameCallback(()=>{
              if (!current()) return;
              this._frameCallback=null;
              if (pc.connectionState==='connected') frameReady();
            });
          }
          if (!this._videoReady && !this._firstFrameTimeout) {
            this._firstFrameTimeout=setTimeout(()=>{
              if (this._pc!==pc || generation!==this._generation || this._videoReady) return;
              this._close();
              this._message(this._t("Aucune image reçue. Rouvrez la vidéo pour réessayer."),true,true);
            },15000);
          }
          this._connected=true;
          video.onloadeddata?.();
          if (video.paused && this._hasVideoTrack && !this._playBlocked) this._playVideo();
          this._message(()=>this._videoReady
            ? this._videoLabel()+this._t(" en direct · micro coupé")
            : this._t("Connexion ")+this._videoLabel(false)+'…');
        } else if (pc.connectionState === 'failed') {
          this._fallback();
        } else if (pc.connectionState === 'closed') {
          this._close(); this._message(this._t("Connexion interrompue. Rouvrez la vidéo pour réessayer."),true,true);
        } else if (pc.connectionState === 'disconnected') {
          this._connected=false;
          ++this._playAttempt;
          video.muted=true;
          // Do not mistake the last decoded picture for a recovered stream.
          if (this._videoReady && video.requestVideoFrameCallback) {
            this._videoReady=false;
            this._awaitFreshFrame=true;
          }
          this._stopMicrophone();
          clearTimeout(this._disconnectTimeout);
          this._message(this._t("Connexion interrompue · micro coupé"),true);
          this._disconnectTimeout=setTimeout(() => {
            if (this._pc === pc && pc.connectionState !== 'connected') this._fallback();
          },3000);
        }
      };
      this._connectTimeout=setTimeout(() => {
        if (this._pc === pc && !this._connected) this._fallback();
      },45000);
      this._render();
      const request={entity,token:null,unsubscribe:null,stopSupported:settings.stop_supported===true};
      const flushCandidates=settings.trickle_ice===true ? this._collectCandidates(pc,request,connection) : null;
      const offer=await pc.createOffer();
      if (generation !== this._generation) return;
      await pc.setLocalDescription(offer);
      if (generation !== this._generation) return;
      if (!flushCandidates) await this._waitForIceGathering(pc);
      if (generation !== this._generation) return;
      if (connection!==this._hass.connection || connection.connected===false || (flushCandidates && !this._cancelCandidates)) {
        throw new Error(this._t("Connexion interrompue. Rouvrez la vidéo pour réessayer."));
      }
      request.tokenReady=new Promise(resolve=>{request.resolveToken=resolve;});
      this._viewerRequest=request;
      // An offer belongs to this peer only; HA must never replay it on reconnect.
      // localDescription can already contain candidates delivered by onicecandidate.
      const sdp=flushCandidates ? offer.sdp : pc.localDescription.sdp;
      request.ready=connection.subscribeMessage(event => {
        if (event.type === 'session') {request.token=event.session_id;request.resolveToken();flushCandidates?.();return;}
        if (generation !== this._generation) return;
        if (event.type === 'answer') pc.setRemoteDescription({type:'answer',sdp:event.answer}).then(() => {
          request.answerReady=true;flushCandidates?.();
        }).catch(() => {
          if (generation === this._generation) { this._close(); this._message(this._t("Négociation vidéo impossible"),true,true); }
        });
        else if (event.type === 'error') { this._close(); this._message(event.message || this._t("Connexion au visiophone impossible"),true,true); }
      }, {type:'welcomeeye_local/player_offer',entity_id:entity,offer:sdp}, {resubscribe:false}).then(unsubscribe=>{
        request.unsubscribe=unsubscribe;if (request.abandoned) this._unsubscribeRequest(request);return unsubscribe;
      });
      await request.ready;
      if (generation !== this._generation) {await this._releaseRequest(request);return;}
    } catch (error) {
      if (generation === this._generation) { this._close(); this._message(error.message || this._t("Connexion impossible"),true,true); }
    } finally { if (generation === this._generation) { this._opening=false; this._render(); } }
  }
  async _fallback() {
    if ((!this._pc && !this._opening) || this._fallbackPending) return;
    // Close this viewer and its microphone before using HA's existing stream.
    // No second WelcomeEye session and no replay of physical commands.
    const autoOwned=this._autoOwned;
    const closing=this._close();
    this._autoOwned=autoOwned;
    const generation = this._generation;
    this._fallbackPending = true;
    this._message(this._t("WebRTC inaccessible · ouverture de la vidéo via Home Assistant…"));
    let timer;
    try {
      if (!(await closing)) throw new Error(this._t("Fermeture du lecteur non confirmée"));
      if (generation!==this._generation || !this.isConnected || document.hidden) return;
      await Promise.race([
        (async () => {
          if (!customElements.get('ha-hls-player') && window.loadCardHelpers) {
            const helpers = await window.loadCardHelpers();
            if (generation !== this._generation || !this.isConnected) return;
            helpers.createCardElement({type:'picture-entity',entity:this._entity(),camera_view:'live'});
          }
          await customElements.whenDefined('ha-hls-player');
        })(),
        new Promise((resolve, reject) => {
          this._cancelFallbackWait=resolve;
          timer=setTimeout(() => reject(new Error('Lecteur Home Assistant indisponible. Rechargez la page.')),8000);
        })
      ]);
      if (generation !== this._generation || !this.isConnected) return;
      const player = this._hls = document.createElement('ha-hls-player');
      Object.assign(player, {hass:this._hass,entityid:this._entity(),autoPlay:true,playsInline:true,muted:true,controls:false,fitMode:'contain'});
      player.addEventListener('load', () => {
        if (this._hls !== player) return;
        clearTimeout(this._fallbackTimeout);
        this._connected = true;
        this._message(()=>this._videoLabel()+this._t(" via Home Assistant · micro indisponible sur ce réseau"));
      });
      player.addEventListener('streams', event => {
        if (this._hls === player && !event.detail.hasVideo) {
          this._connected = false;
          this._message(this._t("Flux vidéo indisponible via Home Assistant"),true);
        }
      });
      this._video.hidden = true;
      this._fallbackPending = false;
      this._fallbackTimeout = setTimeout(() => {
        if (this._hls === player && !this._connected) {
          this._close(); this._message(this._t("La vidéo reste inaccessible via Home Assistant"),true,true);
        }
      },45000);
      this.shadowRoot.querySelector('.screen').prepend(player);
      this._render();
    } catch (error) {
      if (generation === this._generation) {this._close(); this._message(error.message,true,true);}
    } finally {
      clearTimeout(timer);
      if (generation === this._generation) this._cancelFallbackWait=null;
    }
  }
  async _toggleMicrophone() {
    if (!this._supports('talkback')) return;
    if (this._mic || this._micPending) { this._stopMicrophone(); this._message(this._t("Micro coupé")); return; }
    if (this._playBlocked || !this._connected || !this._settings?.microphone_allowed || this._channel?.readyState !== 'open') return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      this._message(this._t("Pour le micro, ouvrez Home Assistant en HTTPS puis autorisez le microphone."),true); return;
    }
    const id=++this._micId, generation=this._generation;
    this._micPending=true; this._render();
    try {
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:{ideal:this._config.echo_cancellation!==false},noiseSuppression:{ideal:this._config.noise_suppression!==false},autoGainControl:{ideal:this._config.auto_gain_control!==false},channelCount:{ideal:1}},video:false});
      if (id !== this._micId || generation !== this._generation) { stream.getTracks().forEach(t=>t.stop()); return; }
      this._local=stream;
      const track=stream.getAudioTracks()[0]; track.enabled=false;
      track.onended=() => { if (this._local === stream) {this._stopMicrophone(); this._message(this._t("Microphone déconnecté"),true);} };
      await this._replaceMicrophoneTrack(track,id);
      if (id !== this._micId || generation !== this._generation) return;
      this._channel.send(JSON.stringify({type:'microphone',enabled:true,id}));
      this._micTimeout=setTimeout(() => {
        if (id === this._micId && this._micPending) {this._stopMicrophone(); this._message(this._t("Le visiophone n’a pas confirmé le microphone"),true);}
      },7000);
    } catch (error) {
      if (id === this._micId) {this._stopMicrophone(); this._message(error.name === 'NotAllowedError' ? this._t("Autorisez le microphone dans votre navigateur") : this._t("Microphone indisponible"),true);}
    }
  }
  _replaceMicrophoneTrack(track, id) {
    const sender=this._audioSender;
    if (!sender) return Promise.resolve();
    const previous=this._senderUpdate?.sender === sender ? this._senderUpdate.promise : Promise.resolve();
    // Serialize attach/detach: a canceled attach must not finish after the next one.
    const promise=previous.catch(()=>{}).then(() => {
      if (track && (id !== this._micId || sender !== this._audioSender)) return;
      return sender.replaceTrack(track);
    });
    this._senderUpdate={sender,promise};
    return promise;
  }
  _stopMicrophone(notify=true) {
    const id=++this._micId;
    clearInterval(this._heartbeat); clearTimeout(this._micTimeout);
    this._mic=this._micPending=false;
    const local=this._local; this._local=null;
    local?.getTracks().forEach(t=>{t.onended=null;t.stop();});
    this._replaceMicrophoneTrack(null).catch(()=>{});
    try {
      if (notify && this._channel?.readyState === 'open') this._channel.send(JSON.stringify({type:'microphone',enabled:false,id}));
    } catch { /* Cleanup must continue even when the data channel closes mid-send. */ }
    this._render();
  }
  _actionError(error, action) {
    if (error?.code === 'unauthorized' || error?.code === 'unauthorized_entity') return action+this._t(" refusée : autorisation Home Assistant insuffisante");
    return action+this._t(" impossible : ")+(error?.message || this._t("Home Assistant n’a pas confirmé la demande"));
  }
  async _snapshot() {
    if (!this._supports('manual_snapshot')) return;
    if (!this._cameraAvailable() || this._snapshotBusy) return;
    if (this._hass?.states[this._entity()]?.attributes?.welcomeeye_snapshot_requires_live===true && !this._connected) {
      this._message(this._t("Ouvrez le direct de cette entrée pour prendre une photo."));return;
    }
    const entity_id=this._entity(), generation=this._actionGeneration;
    this._snapshotBusy=true; this._message(this._t("Capture d’une photo fraîche…"));
    try {
      // The backend shares the current media session; do not touch this viewer.
      const result=await this._hass.callWS({type:'call_service',domain:'welcomeeye_local',service:'capture_snapshot',target:{entity_id},service_data:{save_to_media:true},return_response:true});
      if (generation !== this._actionGeneration || !this.isConnected || entity_id!==this._entity()) return;
      const capture=result?.response?.[entity_id];
      if (capture?.saved) {this._message(this._t("Photo enregistrée"));this._refreshPhotos(true);}
      else if (capture?.save_error) this._message(this._t("Photo capturée · enregistrement dans Médias impossible (")+capture.save_error+')',true);
      else this._message(this._t("Sauvegarde de la photo non confirmée par Home Assistant"),true);
    } catch (error) {
      if (generation === this._actionGeneration && this.isConnected && entity_id===this._entity()) this._message(this._actionError(error,this._t("Capture")),true);
    } finally {this._snapshotBusy=false;this._render();}
  }
  async _output(target,clickContext=null) {
    if (target==='strike' || target==='gate') target+='_1';
    const output=this._outputConfig(target);
    if (!this._cameraAvailable() || this._outputBusy || this._switching || !output || !this.isConnected || document.hidden
        || this._settingsEntity!==this._entity()) return;
    if (clickContext && (clickContext.entity!==this._entity() || clickContext.generation!==this._generation
        || clickContext.actionGeneration!==this._actionGeneration)) return;
    const entity_id=output.entity_id, name=this._outputName(target);
    const camera=this._entity(), actionGeneration=this._actionGeneration;
    let generation=this._generation;
    if (this._config?.['confirm_'+target]===true) {
      if (!window.confirm(this._t('Confirmer la commande')+' « '+name+' » ?')) return;
      const confirmed=this._outputConfig(target);
      if (generation!==this._generation || camera!==this._entity() || actionGeneration!==this._actionGeneration
          || !this.isConnected || document.hidden || this._settingsEntity!==camera || !this._cameraAvailable()
          || confirmed?.entity_id!==entity_id || confirmed.channel!==output.channel || confirmed.output!==output.output) return;
    }
    this._outputBusy=target; this._message(this._t("Commande ")+name+'…');
    try {
      const crossChannel=output.channel!==this._channelNumber();
      const viewer=!!(this._pc || this._opening || this._hls || this._fallbackPending || this._viewerRequest);
      if (crossChannel && viewer) {
        const acknowledgedStop=!this._hls && !this._fallbackPending && this._viewerRequest?.stopSupported===true;
        const closing=this._close();generation=this._generation;
        if (!(await closing)) throw new Error(this._t("Fermeture du lecteur non confirmée ; aucune commande envoyée."));
        if (!acknowledgedStop) throw new Error(this._t("Libération du flux non confirmée. Fermez les autres lecteurs avant de commander une autre entrée."));
        if (generation!==this._generation || camera!==this._entity() || actionGeneration!==this._actionGeneration || !this.isConnected || document.hidden) return;
        // Refresh the authorized targets after release: a reconfiguration made
        // while stopping the viewer must not leave a disabled relay clickable.
        this._invalidateSettings();this._refreshSettings();
        const request=this._settingsRequest;
        if (!request) throw new Error(this._t("Autorisation de la commande indisponible ; aucune commande envoyée."));
        await request.promise;
        if (this._settingsEntity!==camera || this._settingsKey!==this._metadataKey(camera)) throw new Error(this._t("Autorisation de la commande non confirmée ; aucune commande envoyée."));
      } else if (this._closePromise && !(await this._closePromise)) {
        throw new Error(this._t("Fermeture précédente non confirmée ; aucune commande envoyée."));
      }
      const current=this._outputConfig(target);
      if (generation!==this._generation || camera!==this._entity() || actionGeneration!==this._actionGeneration
          || !this.isConnected || document.hidden || !this._cameraAvailable()) return;
      if (!current || current.entity_id!==entity_id || current.channel!==output.channel || current.output!==output.output) {
        throw new Error(this._t("Cette commande a été désactivée ou modifiée ; aucune commande envoyée."));
      }
      // The source selected in the card never determines the physical target.
      // One explicit click, one HA service call. Never automatically replay.
      await this._hass.callService('button','press',{entity_id});
      if (generation === this._generation && this.isConnected && !document.hidden) this._message(name+this._t(" : commande confirmée par le visiophone")+(output.validation_status==='hardware_pending' ? this._t(", vérifiez le résultat physique.") : '.'));
    } catch (error) {
      if (generation === this._generation) this._message(this._actionError(error,name),true);
    } finally {this._outputBusy=null;this._render();}
  }
  _releaseRequest(request) {
    if (!request) return Promise.resolve(true);
    if (request.release) return request.release;
    request.release=(async()=>{
      let timer;
      try {
        await Promise.race([(async()=>{
          await request.ready;
          if (request.abandoned) throw new Error(this._t("Session de lecteur déjà fermée"));
          if (request.stopSupported) {
            await request.tokenReady;
            if (request.abandoned) throw new Error(this._t("Session de lecteur déjà fermée"));
            if (!/^[a-f0-9]{32}$/.test(request.token || '')) throw new Error(this._t("Session de lecteur inconnue"));
            const result=await this._hass.callWS({type:'welcomeeye_local/player_stop',entity_id:request.entity,session_id:request.token});
            if (result?.stopped!==true) throw new Error(this._t("Arrêt du lecteur non confirmé"));
          } else if (!(await this._unsubscribeRequest(request))) {
            throw new Error(this._t("Arrêt du lecteur non confirmé"));
          }
        })(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(this._t("Arrêt du lecteur non confirmé"))),30000);})]);
        return true;
      } catch {return false;}
      finally {
        clearTimeout(timer);request.abandoned=true;
        // An acknowledged player_stop has already released the media lease.
        // Never let a stalled WebSocket unsubscribe defeat the release deadline.
        void this._unsubscribeRequest(request);
      }
    })();
    return request.release;
  }
  async _unsubscribeRequest(request) {
    if (!request.unsubscribe || request.unsubscribed) return false;
    request.unsubscribed=true;
    try {await request.unsubscribe();return true;} catch {return false;}
  }
  _renderStats() {
    const q=s=>this.shadowRoot.querySelector(s);q('.stream-quality').hidden=this._config?.show_stream_stats!==true;
    q('.stream-quality summary').textContent=this._t('Qualité du direct');
    q('.stream-quality p').textContent=this._t('Mesures WebRTC locales. Le RTT ne mesure pas le délai complet de la vidéo.');
    for(const [key,[label,unit]] of Object.entries(STREAM_METRICS)){
      q('.metric-label-'+key).textContent=this._t(label);
      const value=this._statsData?.[key];q('.metric-'+key).textContent=typeof value==='number'&&Number.isFinite(value)?String(Math.round(value*10)/10)+unit:this._t('Indisponible');
    }
  }
  _syncStats() {
    const pc=this._pc,active=this._config?.show_stream_stats===true&&this.shadowRoot.querySelector('.stream-quality').open
      &&this.isConnected&&!document.hidden&&this._connected&&pc?.connectionState==='connected'&&typeof pc.getStats==='function';
    if(!active){if(this._statsPeer||this._statsData)this._stopStats();this._renderStats();return;}
    this._renderStats();if(this._statsPeer===pc)return;
    this._stopStats();this._statsPeer=pc;this._pollStats(pc,this._statsRevision);
  }
  _stopStats() {
    ++this._statsRevision;clearTimeout(this._statsTimer);this._statsTimer=null;this._statsCancel?.();this._statsCancel=null;
    this._statsPeer=null;this._statsPrevious=null;this._statsData=null;
  }
  async _pollStats(pc,revision) {
    const current=()=>revision===this._statsRevision&&this._statsPeer===pc&&pc===this._pc&&this._connected;
    let timer,cancel,timedOut=false;
    try{
      const stop=new Promise(resolve=>{cancel=()=>{clearTimeout(timer);resolve(null);};this._statsCancel=cancel;timer=setTimeout(()=>{timedOut=true;resolve(null);},4000);});
      const report=await Promise.race([Promise.resolve().then(()=>current()?pc.getStats():null),stop]);
      if(!current())return;
      this._statsData=report?this._measureStats(report):null;if(!report)this._statsPrevious=null;
    }catch{if(current()){this._statsData=null;this._statsPrevious=null;}}
    finally{
      clearTimeout(timer);if(this._statsCancel===cancel)this._statsCancel=null;
      // getStats cannot be aborted. A timeout suspends this run until the
      // panel is reopened or the peer changes, avoiding unresolved requests.
      if(current()){this._renderStats();if(!timedOut)this._statsTimer=setTimeout(()=>this._pollStats(pc,revision),2000);}
    }
  }
  _measureStats(report) {
    // Only this numeric allowlist reaches the UI. Candidate addresses, SDP,
    // track names and report identifiers are never rendered or exported.
    const data=Object.fromEntries(Object.keys(STREAM_METRICS).map(key=>[key,null]));
    const number=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:null;
    const videos=[...report.values()].filter(s=>s.type==='inbound-rtp'&&(s.kind||s.mediaType)==='video'&&!s.isRemote);
    // This player receives one video track. Ambiguous multi-stream reports
    // remain unavailable instead of mixing unrelated counters or jitter.
    if(videos.length===1){
      const s=videos[0],bytes=number(s.bytesReceived),time=number(s.timestamp),old=this._statsPrevious;
      data.packets_received=number(s.packetsReceived);data.frames_received=number(s.framesReceived);
      data.frames_per_second=number(s.framesPerSecond);data.frames_decoded=number(s.framesDecoded);data.packets_lost=number(s.packetsLost);
      const jitter=number(s.jitter);if(jitter!==null)data.jitter_ms=jitter*1000;
      if(old&&old.id===s.id&&bytes!==null&&time!==null&&bytes>=old.bytes&&time>old.time)data.bitrate_kbps=(bytes-old.bytes)*8/(time-old.time);
      this._statsPrevious=bytes!==null&&time!==null?{id:s.id,bytes,time}:null;
      const transport=report.get(s.transportId),pair=report.get(transport?.selectedCandidatePairId);
      const rtt=pair?.type==='candidate-pair'&&pair.state==='succeeded'?number(pair.currentRoundTripTime):null;
      if(rtt!==null)data.round_trip_time_ms=rtt*1000;
    }else this._statsPrevious=null;
    // Conversion/aggregation must not introduce infinities either.
    for(const key of Object.keys(data))data[key]=number(data[key]);
    return data;
  }
  _close() {
    ++this._generation;
    this._connected=false;
    this._videoReady=false;
    this._resetLiveView();
    ++this._playAttempt;
    this._playBlocked=this._hasVideoTrack=this._awaitFreshFrame=false;
    if (this._frameCallback!=null) this._video.cancelVideoFrameCallback?.(this._frameCallback);
    this._frameCallback=null;
    this._video.onvolumechange=this._video.onpause=this._video.onplaying=null;
    this._video.muted=true;
    if (this._hls) this._hls.muted=true;
    this._video.onloadeddata=this._video.oncanplay=this._video.onresize=null;
    this._stopStats();
    this._autoOwned=false;
    clearTimeout(this._autoCloseTimer);this._autoCloseTimer=null;this._autoCloseKey=null;this._liveStartedAt=null;
    this._opening = false;
    this._openSettingsRequest?.cancel();this._openSettingsRequest=null;
    if (this._cancelIceWait) this._cancelIceWait();
    this._cancelCandidates?.();
    if (this._cancelFallbackWait) {const cancel=this._cancelFallbackWait;this._cancelFallbackWait=null;cancel();}
    this._stopMicrophone();
    clearTimeout(this._connectTimeout);clearTimeout(this._disconnectTimeout);
    clearTimeout(this._firstFrameTimeout);this._firstFrameTimeout=null;
    clearTimeout(this._fallbackTimeout);
    this._fallbackPending = false;
    const hls=this._hls;this._hls=null;hls?.remove();
    this._video.hidden=true;
    this._connected=false;
    const pc=this._pc, channel=this._channel;this._pc=null;this._channel=null;this._audioSender=null;this._senderUpdate=null;
    if (channel) channel.onopen=channel.onclose=channel.onmessage=null;
    if (pc) {pc.onconnectionstatechange=pc.ontrack=null;pc.close();}
    this._remote?.getTracks().forEach(t=>{t.onunmute=null;t.stop();});this._remote=null;
    this._video.srcObject=null;
    const request=this._viewerRequest;this._viewerRequest=null;
    const previous=this._closePromise;
    if (request || previous) this._closePromise=Promise.all([previous || true,this._releaseRequest(request)]).then(results=>results.every(Boolean));
    this._message(()=>this._videoLabel()+this._t(" fermée · micro coupé"));
    return this._closePromise || Promise.resolve(true);
  }
}

class WelcomeEyeCardEditor extends HTMLElement {
  setConfig(config) {
    this._config={...config};
    if (!this.shadowRoot) this._draw();
    this._picker.value=this._config.entity;
    for (const key of NAME_FIELDS) {
      const field=this.shadowRoot.querySelector('.'+key.replaceAll('_','-')),value=this._config[key] || '';
      // HA echoes config-changed while the user types. Keep the same input and
      // avoid assigning an unchanged value so focus and the selection survive.
      if (field.value!==value) field.value=value;
    }
    this._syncOptions();
    this._updateFieldVisibility();
  }
  set hass(hass) {this._hass=hass;if (this._picker) this._picker.hass=hass;this._updateFieldVisibility();}
  _t(text) {return translated(text,presentationLanguage(this._hass,this._config?.entity));}
  _updateFieldVisibility() {
    if (!this.shadowRoot) return;
    this._syncOptions();
    for (const [field,label] of Object.entries(EDITOR_LABELS)) {
      const span=this.shadowRoot.querySelector('.'+field.replaceAll('_','-')+'-row span');
      if(span)span.textContent=this._t(label);
    }
    if (this._picker) this._picker.label=this._t('Caméra WelcomeEye');
    const hint=this.shadowRoot.querySelector('p');
    if(hint)hint.textContent=this._t('Les noms modifient uniquement l’affichage. Les commandes disponibles dépendent des options de l’intégration.');
    const multiple=this._hass?.states[this._config?.entity]?.attributes?.welcomeeye_multichannel_available===true;
    for (const field of NAME_FIELDS.filter(name=>name.includes('_2_'))) this.shadowRoot.querySelector('.'+field.replaceAll('_','-')+'-row').hidden=!multiple;
    for (const [target,descriptor] of Object.entries(OUTPUT_TARGETS)) {
      const row=this.shadowRoot.querySelector('.option-confirm_'+target+'-row');
      row.hidden=descriptor.channel===2 && !multiple;
      this.shadowRoot.querySelector('.option-confirm_'+target+'-row span').textContent=this._t('Confirmer avant d’actionner')+' « '+
        (this._config[target+'_name'] || this._t(target.startsWith('strike')?'Portillon ':'Portail ')+descriptor.channel)+' »';
      this.shadowRoot.querySelector('.option-confirm_'+target).checked=this._config['confirm_'+target]===true;
    }
  }
  _changed(field,value) {
    this._config={...this._config,[field]:value};
    this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:{...this._config}},bubbles:true,composed:true}));
    this._updateFieldVisibility();
  }
  _syncOptions() {
    if (!this.shadowRoot || !this._config) return;
    const labels={name:'Titre de la carte',layout:'Présentation',appearance:'Apparence',
      show_last_photo:'Afficher la dernière photo enregistrée',show_history:'Afficher l’historique des photos',
      autoplay:'Lecture automatique',auto_close:'Fermeture automatique du direct',echo_cancellation:'Réduction de l’écho',noise_suppression:'Réduction du bruit',auto_gain_control:'Gain automatique du micro',show_stream_stats:'Afficher la qualité du direct',haptic_feedback:'Retour haptique des boutons'};
    const defaults={name:'WelcomeEye',layout:'full',appearance:'welcomeeye',show_last_photo:true,show_history:true,autoplay:false,auto_close:0,echo_cancellation:true,noise_suppression:true,auto_gain_control:true,show_stream_stats:false,haptic_feedback:false};
    for (const [key,label] of Object.entries(labels)) {
      const field=this.shadowRoot.querySelector('.option-'+key),span=this.shadowRoot.querySelector('.option-'+key+'-row span');
      if (!field || !span) continue;
      span.textContent=this._t(label);
      const value=this._config[key] ?? defaults[key];
      if (typeof defaults[key]==='boolean') field.checked=value;
      else if (field.value!==String(value)) field.value=String(value);
    }
    for (const [key,values] of Object.entries({layout:{full:'Complète',compact:'Compacte'},appearance:{welcomeeye:'WelcomeEye',theme:'Thème Home Assistant'},auto_close:{0:'Désactivée',30:'30 s',60:'60 s',120:'120 s'}})) {
      for (const [value,label] of Object.entries(values)) {
        const option=this.shadowRoot.querySelector(`.option-${key} option[value="${value}"]`);
        if (option) option.textContent=this._t(label);
      }
    }
    const warning=this.shadowRoot.querySelector('.autoplay-warning');
    if (warning) warning.textContent=this._t('La lecture automatique ouvre la vidéo lorsque la carte est visible. Elle peut interrompre la sonnerie du moniteur et occuper la connexion Philips. Aucun démarrage dans l’aperçu de l’éditeur.');
    const audio=this.shadowRoot.querySelector('.independent-audio');
    if (audio) audio.textContent=this._t('Le son et le micro restent indépendants. Le micro nécessite toujours un clic explicite.');
    const processing=this.shadowRoot.querySelector('.microphone-processing');
    if(processing)processing.textContent=this._t('Ces préférences s’appliquent au prochain clic sur le micro, selon les capacités du navigateur.');
  }
  _draw() {
    if (!this.shadowRoot) this.attachShadow({mode:'open'});
    const labels={channel_1_name:this._t("Nom entrée 1"),channel_2_name:this._t("Nom entrée 2"),strike_1_name:this._t("Nom portillon 1"),strike_2_name:this._t("Nom portillon 2"),gate_1_name:this._t("Nom portail 1"),gate_2_name:this._t("Nom portail 2")};
    // Native inputs remain editable when HA removes or lazily loads its own
    // private form components (ha-textfield was removed in 2026).
    this.shadowRoot.innerHTML=`<style>
      :host{display:grid;gap:16px;color:var(--primary-text-color);font-family:var(--primary-font-family,system-ui)}
      label{display:flex;flex-direction:column;gap:8px;font-size:14px}
      label span,p{color:var(--secondary-text-color)}
      input,select{box-sizing:border-box;width:100%;min-height:48px;padding:12px;font:inherit;color:var(--primary-text-color);background:var(--input-fill-color,var(--secondary-background-color,transparent));border:1px solid var(--divider-color,#888);border-radius:8px}
      .check-row{flex-direction:row;align-items:center;min-height:44px}.check-row input{width:22px;min-height:22px;height:22px;padding:0}.autoplay-warning{border-left:3px solid var(--warning-color,#ffa600);padding-left:12px}
      input:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}
      p{margin:0;font-size:13px;line-height:1.5}[hidden]{display:none!important}
    </style><ha-entity-picker></ha-entity-picker>`+NAME_FIELDS.map(field=>{
      const className=field.replaceAll('_','-');
      return '<label class="'+className+'-row"><span>'+labels[field]+'</span><input type="text" class="'+className+'" maxlength="64" autocomplete="off"></label>';
    }).join('')+CONFIRM_FIELDS.map(field=>'<label class="option-'+field+'-row check-row"><input class="option-'+field+'" type="checkbox"><span></span></label>').join('')+'<p>Les noms modifient uniquement l’affichage. Les commandes disponibles dépendent des options de l’intégration.</p>'+`
      <label class="option-name-row"><span></span><input class="option-name" maxlength="64" type="text"></label>
      <label class="option-layout-row"><span></span><select class="option-layout"><option value="full"></option><option value="compact"></option></select></label>
      <label class="option-appearance-row"><span></span><select class="option-appearance"><option value="welcomeeye"></option><option value="theme"></option></select></label>
      <label class="option-show_last_photo-row check-row"><input class="option-show_last_photo" type="checkbox"><span></span></label>
      <label class="option-show_history-row check-row"><input class="option-show_history" type="checkbox"><span></span></label>
      <label class="option-autoplay-row check-row"><input class="option-autoplay" type="checkbox"><span></span></label>
      <p class="autoplay-warning"></p>
      <label class="option-auto_close-row"><span></span><select class="option-auto_close"><option value="0"></option><option value="30"></option><option value="60"></option><option value="120"></option></select></label>
      <p class="independent-audio"></p>
      <label class="option-echo_cancellation-row check-row"><input class="option-echo_cancellation" type="checkbox"><span></span></label>
      <label class="option-noise_suppression-row check-row"><input class="option-noise_suppression" type="checkbox"><span></span></label>
      <label class="option-auto_gain_control-row check-row"><input class="option-auto_gain_control" type="checkbox"><span></span></label>
      <p class="microphone-processing"></p>
      <label class="option-haptic_feedback-row check-row"><input class="option-haptic_feedback" type="checkbox"><span></span></label>
      <label class="option-show_stream_stats-row check-row"><input class="option-show_stream_stats" type="checkbox"><span></span></label>`;
    this._picker=this.shadowRoot.querySelector('ha-entity-picker');
    Object.assign(this._picker,{hass:this._hass,value:this._config.entity,includeDomains:['camera'],label:this._t("Caméra WelcomeEye")});
    this._picker.addEventListener('value-changed',event => {
      if (event.detail.value) this._changed('entity',event.detail.value);
    });
    for (const key of NAME_FIELDS) {
      const field=this.shadowRoot.querySelector('.'+key.replaceAll('_','-'));
      field.maxLength=64;
      field.addEventListener('input',event=>{
        this._changed(key,String(event.target.value || '').slice(0,64));
      });
    }
    this.shadowRoot.querySelector('.option-name').addEventListener('input',event=>this._changed('name',String(event.target.value).slice(0,64)));
    for (const key of ['layout','appearance','show_last_photo','show_history','autoplay','auto_close','echo_cancellation','noise_suppression','auto_gain_control','show_stream_stats','haptic_feedback',...CONFIRM_FIELDS]) {
      this.shadowRoot.querySelector('.option-'+key).addEventListener('change',event=>{
        const value=event.target.type==='checkbox' ? event.target.checked : key==='auto_close' ? Number(event.target.value) : event.target.value;
        this._changed(key,value);
      });
    }
    this._updateFieldVisibility();
  }
}
if (!customElements.get('welcomeeye-card')) customElements.define('welcomeeye-card',WelcomeEyeCard);
if (!customElements.get('welcomeeye-card-editor')) customElements.define('welcomeeye-card-editor',WelcomeEyeCardEditor);
window.customCards=window.customCards||[];
if (!window.customCards.some(c=>c.type==='welcomeeye-card')) window.customCards.push({type:'welcomeeye-card',name:'WelcomeEye — Interphone',description:'Vidéo, micro, commandes et captures dans un même lecteur',preview:true});
})();
