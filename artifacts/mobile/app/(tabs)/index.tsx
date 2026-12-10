import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import WebView from "react-native-webview";
import { useColors } from "@/hooks/useColors";
import { CountryVisit, useTravel } from "@/context/TravelContext";
import PermissionGate from "@/components/PermissionGate";
import ScanProgress from "@/components/ScanProgress";
import ShareCard, { ShareStats, WrappedStats } from "@/components/ShareCard";
import { useHomeCity } from "@/context/HomeCityContext";
import { notify } from "@/lib/notifications";
import { manualAddMilestone } from "@/utils/milestones";
import { buildMonthMap, calcStreaks } from "@/utils/travelStats";
import { WORLD_COUNTRIES } from "@/data/worldCountries";
import { CC_JS, countryToFlag } from "@/utils/countryFlags";
import { canonicalCountry, COUNTRY_ALIASES_JS } from "@/utils/countryNames";

const MANUAL_VISITED_KEY = "manual_visited_v1";
const TOTAL_COUNTRIES = 195;

const CONTINENT_MAP: Record<string, string> = {
  Algeria:"AF",Angola:"AF",Benin:"AF",Botswana:"AF",Cameroon:"AF",Egypt:"AF",
  Ethiopia:"AF",Ghana:"AF","Ivory Coast":"AF",Kenya:"AF",Libya:"AF",
  Madagascar:"AF",Mali:"AF",Morocco:"AF",Mozambique:"AF",Namibia:"AF",
  Nigeria:"AF",Rwanda:"AF",Senegal:"AF",Somalia:"AF","South Africa":"AF",
  Sudan:"AF",Tanzania:"AF",Tunisia:"AF",Uganda:"AF",Zambia:"AF",Zimbabwe:"AF",
  Afghanistan:"AS",Armenia:"AS",Azerbaijan:"AS",Bahrain:"AS",Bangladesh:"AS",
  Brunei:"AS",Cambodia:"AS",China:"AS",Cyprus:"AS",Georgia:"AS",India:"AS",
  Indonesia:"AS",Iran:"AS",Iraq:"AS",Israel:"AS",Japan:"AS",Jordan:"AS",
  Kazakhstan:"AS",Kuwait:"AS",Laos:"AS",Lebanon:"AS",Malaysia:"AS",
  Maldives:"AS",Mongolia:"AS",Myanmar:"AS",Nepal:"AS",Oman:"AS",Pakistan:"AS",
  Palestine:"AS",Philippines:"AS",Qatar:"AS","Saudi Arabia":"AS",
  Singapore:"AS","South Korea":"AS","Sri Lanka":"AS",Syria:"AS",Taiwan:"AS",
  Thailand:"AS",Turkey:"AS","Türkiye":"AS","United Arab Emirates":"AS",Uzbekistan:"AS",
  Vietnam:"AS",Yemen:"AS",
  Albania:"EU",Austria:"EU",Belarus:"EU",Belgium:"EU",
  "Bosnia and Herzegovina":"EU",Bulgaria:"EU",Croatia:"EU",
  "Czech Republic":"EU",Denmark:"EU",Estonia:"EU",Finland:"EU",France:"EU",
  Germany:"EU",Greece:"EU",Hungary:"EU",Iceland:"EU",Ireland:"EU",Italy:"EU",
  Kosovo:"EU",Latvia:"EU",Lithuania:"EU",Luxembourg:"EU",Malta:"EU",
  Moldova:"EU",Montenegro:"EU",Netherlands:"EU","North Macedonia":"EU",
  Norway:"EU",Poland:"EU",Portugal:"EU",Romania:"EU",Russia:"EU",Serbia:"EU",
  Slovakia:"EU",Slovenia:"EU",Spain:"EU",Sweden:"EU",Switzerland:"EU",
  Ukraine:"EU","United Kingdom":"EU",
  Bahamas:"NA",Canada:"NA",Cuba:"NA","Dominican Republic":"NA",
  "El Salvador":"NA",Guatemala:"NA",Honduras:"NA",Jamaica:"NA",
  Mexico:"NA",Panama:"NA","United States":"NA",
  Argentina:"SA",Bolivia:"SA",Brazil:"SA",Chile:"SA",Colombia:"SA",
  Ecuador:"SA",Paraguay:"SA",Peru:"SA",Uruguay:"SA",Venezuela:"SA",
  Australia:"OC",Fiji:"OC","New Zealand":"OC","Papua New Guinea":"OC",
};

function formatDateRange(first: number, last: number) {
  const opts: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" };
  const f = new Date(first).toLocaleDateString("en-US", opts);
  const l = new Date(last).toLocaleDateString("en-US", opts);
  return f === l ? f : `${f} – ${l}`;
}

const buildGlobeHTML = (): string => `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;background:#0F172A;overflow:hidden;touch-action:none}
canvas{display:block;touch-action:none}
#ld{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);color:#94A3B8;font:14px -apple-system,sans-serif;pointer-events:none}
</style>
</head>
<body>
<div id="ld">Loading…</div>
<canvas id="c"></canvas>
<script src="https://cdn.jsdelivr.net/npm/d3@7/dist/d3.min.js"></script>
<script>
var CC=${CC_JS};
var ALIAS=${COUNTRY_ALIASES_JS};
function cF(code){if(!code||code.length!==2)return'';return code.toUpperCase().split('').map(function(c){return String.fromCodePoint(c.charCodeAt(0)+127397)}).join('')}
function lookupFlag(name){if(!name)return'';var c=CC[name];if(c)return cF(c);var lo=name.toLowerCase(),ks=Object.keys(CC);for(var i=0;i<ks.length;i++){if(ks[i].toLowerCase()===lo)return cF(CC[ks[i]]);}var s=name.replace(/^(republic of |the |kingdom of |democratic republic of )/i,'').trim();if(CC[s])return cF(CC[s]);for(var j=0;j<ks.length;j++){var kl=ks[j].toLowerCase();if(ks[j].length>=5&&lo.indexOf(kl)!==-1)return cF(CC[ks[j]]);if(lo.length>=5&&kl.indexOf(lo)!==-1)return cF(CC[ks[j]]);}return'';}
function sendUp(m){try{if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(m);else window.parent.postMessage(m,'*')}catch(e){}}

var canvas=document.getElementById('c'),ctx=canvas.getContext('2d');
var dpr=Math.min(window.devicePixelRatio||1,2);
var W=window.innerWidth,H=window.innerHeight;
canvas.width=W*dpr;canvas.height=H*dpr;
canvas.style.width=W+'px';canvas.style.height=H+'px';
ctx.scale(dpr,dpr);

var baseR=Math.min(W,H)*0.47,scaleR=baseR;
var proj=d3.geoOrthographic().scale(scaleR).translate([W/2,H/2]).clipAngle(90).precision(0.2);
var path=d3.geoPath().projection(proj).context(ctx);
var grat=d3.geoGraticule()();
var features=[],centroids={},visited={};
var rot=[10,-20],autoRot=true,resumeT;

function resizeGlobe(){
  var zf=scaleR/baseR;
  W=window.innerWidth;H=window.innerHeight;
  canvas.width=W*dpr;canvas.height=H*dpr;
  canvas.style.width=W+'px';canvas.style.height=H+'px';
  ctx.setTransform(1,0,0,1,0,0);ctx.scale(dpr,dpr);
  baseR=Math.min(W,H)*0.47;scaleR=baseR*zf;
  proj.scale(scaleR).translate([W/2,H/2]);
  draw();
}
var _rzP=false;
function _onResize(){if(_rzP)return;_rzP=true;requestAnimationFrame(function(){_rzP=false;resizeGlobe();});}
window.addEventListener('resize',_onResize);

function isOnFront(lng,lat){
  var p1=lat*Math.PI/180,L1=lng*Math.PI/180;
  var p2=-rot[1]*Math.PI/180,L2=-rot[0]*Math.PI/180;
  return Math.sin(p1)*Math.sin(p2)+Math.cos(p1)*Math.cos(p2)*Math.cos(L1-L2)>0.05;
}

function drawLabels(){
  var zr=scaleR/baseR;
  if(zr<1.25)return;
  var fs=Math.max(7,Math.min(10,Math.round(6*zr)));
  ctx.font=fs+'px -apple-system,BlinkMacSystemFont,sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.shadowColor='rgba(0,0,0,0.95)';ctx.shadowBlur=4;
  for(var i=0;i<features.length;i++){
    var f=features[i],n=f.properties.ADMIN||f.properties.name||'';
    var ce=centroids[n];
    if(!ce||!isOnFront(ce.lng,ce.lat))continue;
    var pt=proj([ce.lng,ce.lat]);if(!pt)continue;
    var dx=pt[0]-W/2,dy=pt[1]-H/2;
    if(dx*dx+dy*dy>scaleR*scaleR*0.92)continue;
    var label=n.length>14?n.split(' ')[0]:n;
    ctx.fillStyle=visited[n]?'rgba(255,255,255,0.95)':'rgba(210,230,255,0.82)';
    ctx.fillText(label,pt[0],pt[1]);
  }
  ctx.shadowBlur=0;
}

function draw(){
  proj.rotate(rot).scale(scaleR);
  ctx.clearRect(0,0,W,H);
  ctx.beginPath();path({type:'Sphere'});
  var g=ctx.createRadialGradient(W*0.42,H*0.38,scaleR*0.05,W/2,H/2,scaleR);
  g.addColorStop(0,'#1E3A5F');g.addColorStop(1,'#0A1628');
  ctx.fillStyle=g;ctx.fill();
  ctx.beginPath();path(grat);
  ctx.strokeStyle='rgba(255,255,255,0.04)';ctx.lineWidth=0.6;ctx.stroke();
  for(var i=0;i<features.length;i++){
    var f=features[i],n=f.properties.ADMIN||f.properties.name||'';
    ctx.beginPath();path(f);
    ctx.fillStyle=visited[n]?'rgba(251,146,60,0.9)':'rgba(48,80,130,0.72)';
    ctx.fill();
    ctx.strokeStyle='rgba(100,150,210,0.28)';ctx.lineWidth=0.5;ctx.stroke();
  }
  ctx.beginPath();path({type:'Sphere'});
  ctx.strokeStyle='rgba(96,165,250,0.18)';ctx.lineWidth=1.5;ctx.stroke();
  drawLabels();
}

function tick(){if(autoRot){rot[0]+=0.15;draw();}requestAnimationFrame(tick);}

// Mouse drag
var drag=false,lx,ly;
canvas.addEventListener('mousedown',function(e){drag=true;lx=e.offsetX;ly=e.offsetY;autoRot=false;clearTimeout(resumeT);});
canvas.addEventListener('mousemove',function(e){if(!drag)return;var s=0.4*baseR/scaleR;rot[0]+=(e.offsetX-lx)*s;rot[1]-=(e.offsetY-ly)*s;rot[1]=Math.max(-80,Math.min(80,rot[1]));lx=e.offsetX;ly=e.offsetY;draw();});
canvas.addEventListener('mouseup',function(){drag=false;resumeT=setTimeout(function(){autoRot=true;},4000);});

// Mouse wheel zoom
canvas.addEventListener('wheel',function(e){e.preventDefault();scaleR=Math.max(baseR*0.88,Math.min(baseR*4,scaleR*(e.deltaY<0?1.08:0.93)));draw();},{passive:false});

// Touch: 1-finger drag + 2-finger pinch zoom
var lt,mv,pinching=false,pinchD0=0,pinchS0=0;
function pdist(e){return Math.hypot(e.touches[1].clientX-e.touches[0].clientX,e.touches[1].clientY-e.touches[0].clientY);}
canvas.addEventListener('touchstart',function(e){
  e.preventDefault();autoRot=false;clearTimeout(resumeT);
  if(e.touches.length===2){pinching=true;pinchD0=pdist(e);pinchS0=scaleR;}
  else if(e.touches.length===1&&!pinching){lt=e.touches[0];mv=0;}
},{passive:false});
canvas.addEventListener('touchmove',function(e){
  e.preventDefault();
  if(pinching&&e.touches.length>=2){
    var d=pdist(e);if(pinchD0>0)scaleR=Math.max(baseR*0.88,Math.min(baseR*4,pinchS0*(d/pinchD0)));draw();
  } else if(!pinching&&e.touches.length===1){
    var t=e.touches[0],s=0.4*baseR/scaleR,dx=t.clientX-lt.clientX,dy=t.clientY-lt.clientY;
    rot[0]+=dx*s;rot[1]-=dy*s;rot[1]=Math.max(-80,Math.min(80,rot[1]));mv+=Math.abs(dx)+Math.abs(dy);lt=t;draw();
  }
},{passive:false});
canvas.addEventListener('touchend',function(e){
  if(e.touches.length<2){
    pinching=false;
    // Reset drag anchor so a re-pinch or continued drag doesn't jump
    if(e.touches.length===1){lt=e.touches[0];mv=0;}
  }
  if(e.touches.length===0){
    if(mv<6){var t=e.changedTouches[0],r=canvas.getBoundingClientRect();handleTap(t.clientX-r.left,t.clientY-r.top);}
    resumeT=setTimeout(function(){autoRot=true;},4000);
  }
});
canvas.addEventListener('click',function(e){handleTap(e.offsetX,e.offsetY);});

function handleTap(x,y){
  var dx=x-W/2,dy=y-H/2;
  if(dx*dx+dy*dy>scaleR*scaleR)return;
  var co=proj.invert([x,y]);if(!co)return;
  for(var i=0;i<features.length;i++){
    if(d3.geoContains(features[i],co)){
      var n=features[i].properties.ADMIN||features[i].properties.name||'';
      if(n)sendUp(JSON.stringify({type:'countryTap',country:n,isVisited:!!visited[n]}));
      return;
    }
  }
}

// Load countries — resilient loader with cache, timeout and retry so long
// sessions don't fail with a network timeout.
var GEO_URL='https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_110m_admin_0_countries.geojson';
var GEO_CACHE_KEY='tm_geojson_v1';
function applyGeo(data){
  document.getElementById('ld').style.display='none';
  features=data.features;
  features.forEach(function(f){
    // Rename to the app's country names so visited ones light up.
    var raw=f.properties.ADMIN||f.properties.name||'';
    if(ALIAS[raw]){f.properties.ADMIN=ALIAS[raw];f.properties.name=ALIAS[raw];}
  });
  features.forEach(function(f){
    var n=f.properties.ADMIN||f.properties.name||'';
    if(n){try{var c=d3.geoCentroid(f);if(isFinite(c[0])&&isFinite(c[1]))centroids[n]={lng:c[0],lat:c[1]};}catch(e){}}
  });
  tick();
  sendUp(JSON.stringify({type:'mapReady'}));
}
function cacheGet(){try{var v=window.localStorage&&localStorage.getItem(GEO_CACHE_KEY);return v?JSON.parse(v):null;}catch(e){return null;}}
function cacheSet(t){try{if(window.localStorage)localStorage.setItem(GEO_CACHE_KEY,t);}catch(e){}}
function fetchGeo(attempt){
  var xhr=new XMLHttpRequest();
  var done=false;
  xhr.open('GET',GEO_URL,true);
  xhr.timeout=15000;
  function fail(){
    if(done)return;done=true;
    if(attempt<3){
      document.getElementById('ld').textContent='Loading globe… (retry '+attempt+')';
      setTimeout(function(){fetchGeo(attempt+1);},800*attempt);
    } else {
      var cached=cacheGet();
      if(cached){applyGeo(cached);} 
      else {document.getElementById('ld').textContent='Globe unavailable, tap to retry';
        document.getElementById('ld').onclick=function(){document.getElementById('ld').onclick=null;document.getElementById('ld').textContent='Loading globe…';fetchGeo(1);};
        tick();sendUp(JSON.stringify({type:'mapError'}));}
    }
  }
  xhr.onload=function(){
    if(done)return;
    if(xhr.status>=200&&xhr.status<300){
      done=true;
      try{var data=JSON.parse(xhr.responseText);cacheSet(xhr.responseText);applyGeo(data);}catch(e){fail();}
    } else { fail(); }
  };
  xhr.ontimeout=fail;xhr.onerror=fail;
  try{xhr.send();}catch(e){fail();}
}
// Country borders are static — use the cached copy if we have one, else fetch.
(function(){
  var cached=cacheGet();
  if(cached){applyGeo(cached);}
  else{document.getElementById('ld').textContent='Loading globe…';fetchGeo(1);}
})();

function handleMsg(e){
  try{
    var d=typeof e.data==='string'?JSON.parse(e.data):e.data;
    if(d.type==='resize'){resizeGlobe();}
    else if(d.type==='updateCountries'){visited={};d.countries.forEach(function(c){visited[c]=true;});draw();}
    else if(d.type==='markVisited'){visited[d.country]=true;draw();}
    else if(d.type==='zoomCountry'){
      var ce=centroids[d.country];if(!ce)return;
      var t0=Date.now(),s0=[rot[0],rot[1]],tgt=[-ce.lng,-(ce.lat*0.6)];
      autoRot=false;
      (function anim(){var p=Math.min(1,(Date.now()-t0)/900);rot[0]=s0[0]+(tgt[0]-s0[0])*p;rot[1]=s0[1]+(tgt[1]-s0[1])*p;draw();if(p<1)requestAnimationFrame(anim);})();
    }
    else if(d.type==='snapshot'){snapshotGlobe(d.id||'all',d.countries);}
  }catch(err){}
}

// Rotation that faces the middle of the visited countries (the average of
// their centroids on the unit sphere), so the share card shows the user's
// travels rather than wherever the auto-spin happened to stop. Falls back to
// the current rotation when nothing visited has a known centroid.
function visitedCenterRotation(vis){
  var x=0,y=0,z=0,k=0;
  for(var n in vis){
    var ce=centroids[n];if(!ce)continue;
    var la=ce.lat*Math.PI/180,lo=ce.lng*Math.PI/180;
    x+=Math.cos(la)*Math.cos(lo);y+=Math.cos(la)*Math.sin(lo);z+=Math.sin(la);k++;
  }
  if(!k)return [rot[0],rot[1]];
  var lng=Math.atan2(y,x)*180/Math.PI;
  var lat=Math.atan2(z,Math.sqrt(x*x+y*y))*180/Math.PI;
  return [-lng,-Math.max(-35,Math.min(35,lat*0.8))];
}

// Share-card snapshot: redraw the globe offscreen at the size the card draws
// it, facing the user's travels, on a transparent background (no labels),
// so the share card can composite it over its own backdrop.
// countries (optional) highlights just that list, e.g. this year trips.
function snapshotGlobe(id,countries){
  try{
    if(!features.length){sendUp(JSON.stringify({type:'globeSnapshot',id:id,data:null}));return;}
    var vis=visited;
    if(countries){vis={};for(var c=0;c<countries.length;c++)vis[countries[c]]=true;}
    var S=820,R=S*0.47;
    var oc=document.createElement('canvas');oc.width=S;oc.height=S;
    var o=oc.getContext('2d');
    var p=d3.geoOrthographic().scale(R).translate([S/2,S/2]).clipAngle(90).precision(0.2).rotate(visitedCenterRotation(vis));
    var gp=d3.geoPath().projection(p).context(o);
    o.beginPath();gp({type:'Sphere'});
    var g=o.createRadialGradient(S*0.42,S*0.38,R*0.05,S/2,S/2,R);
    g.addColorStop(0,'#1E3A5F');g.addColorStop(1,'#0A1628');
    o.fillStyle=g;o.fill();
    o.beginPath();gp(grat);
    o.strokeStyle='rgba(255,255,255,0.05)';o.lineWidth=1.2;o.stroke();
    for(var i=0;i<features.length;i++){
      var f=features[i],n=f.properties.ADMIN||f.properties.name||'';
      o.beginPath();gp(f);
      o.fillStyle=vis[n]?'rgba(251,146,60,0.95)':'rgba(48,80,130,0.72)';
      o.fill();
      o.strokeStyle='rgba(100,150,210,0.30)';o.lineWidth=1;o.stroke();
    }
    o.beginPath();gp({type:'Sphere'});
    o.strokeStyle='rgba(96,165,250,0.28)';o.lineWidth=3;o.stroke();
    sendUp(JSON.stringify({type:'globeSnapshot',id:id,data:oc.toDataURL('image/png')}));
  }catch(err){
    sendUp(JSON.stringify({type:'globeSnapshot',id:id,data:null}));
  }
}
document.addEventListener('message',handleMsg);
window.addEventListener('message',handleMsg);
</script>
</body>
</html>`;

const GLOBE_HTML = buildGlobeHTML();

const WebIframe = React.memo(function WebIframe({
  srcDoc, iframeRef,
}: { srcDoc: string; iframeRef: React.MutableRefObject<any> }) {
  return React.createElement("iframe", {
    ref: iframeRef, srcDoc,
    style: { width: "100%", height: "100%", border: "none", display: "block", background: "#020C18" },
  }) as any;
});

// ─── Stat cards ──────────────────────────────────────────────────────────────

function BigStatCard({
  value, label, icon, bg, iconSize,
}: { value: string | number; label: string; icon: string; bg: string; iconSize?: number }) {
  return (
    <View style={[bigCard.card, { backgroundColor: bg }]}>
      <Text style={[bigCard.icon, iconSize ? { fontSize: iconSize } : null]}>{icon}</Text>
      <Text style={bigCard.value}>{value}</Text>
      <Text style={bigCard.label}>{label}</Text>
    </View>
  );
}

const bigCard = StyleSheet.create({
  card: { flex: 1, borderRadius: 20, padding: 18, minHeight: 130, justifyContent: "flex-end", overflow: "hidden" },
  icon: {
    // Fixed box + lineHeight so different emoji glyphs (with different
    // intrinsic metrics) sit on the same horizontal line across cards.
    fontSize: 48,
    lineHeight: 56,
    height: 56,
    textAlign: "center",
    position: "absolute",
    top: 12,
    right: 12,
    opacity: 0.35,
    includeFontPadding: false,
  },
  value: { fontSize: 44, fontFamily: "Inter_700Bold", color: "#fff", lineHeight: 48 },
  label: { fontSize: 14, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.65)", marginTop: 2 },
});

// ─── Main ────────────────────────────────────────────────────────────────────

export default function MapTab() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { permissionGranted, isLoading, initialScanning, progress, countries, visitedCountryNames, photos, accessPrivileges, addMorePhotos } = useTravel();
  const { homeCity } = useHomeCity();

  const webviewRef = useRef<WebView<{}>>(null);
  const iframeRef = useRef<any>(null);

  const [mapReady, setMapReady] = useState(false);
  const [manuallyVisited, setManuallyVisited] = useState<string[]>([]);
  const allVisited = useMemo(
    () => [...new Set([...visitedCountryNames, ...manuallyVisited])],
    [visitedCountryNames, manuallyVisited]
  );

  const [shareVisible, setShareVisible] = useState(false);
  // Globe snapshots (PNG data URIs) for the share cards, by id: "all" (every
  // visited country) and "year" (this year's only). Missing = stats only.
  const [globeSnapshots, setGlobeSnapshots] = useState<Record<string, string | null>>({});
  const shareWaitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSnapsRef = useRef<Set<string>>(new Set());
  useEffect(() => () => {
    if (shareWaitRef.current) clearTimeout(shareWaitRef.current);
  }, []);
  const travelMonthMap = useMemo(() => buildMonthMap(photos), [photos]);
  const travelStreaks = useMemo(() => calcStreaks(travelMonthMap), [travelMonthMap]);
  const shareStats = useMemo<ShareStats>(() => {
    const currentYear = new Date().getFullYear();
    const startOfYear = new Date(currentYear, 0, 1).getTime();
    const visitedContinents = new Set(
      allVisited.map((c) => CONTINENT_MAP[c]).filter(Boolean)
    );
    // Total distinct cities across every visited country (from photos)
    const allCities = countries.flatMap((cv) => cv.cities);
    // Each manually-added country (one not already seen in photos) bumps the
    // share-card city count by one too, keeping countries & cities in step.
    const manualOnly = manuallyVisited.filter(
      (c) => !visitedCountryNames.includes(c)
    );
    const cities = allCities.length + manualOnly.length;
    // This-year counts
    const countriesThisYear = countries.filter(
      (cv) => cv.lastDate >= startOfYear
    ).length;
    const citiesThisYear = allCities.filter(
      (ci) => ci.lastDate >= startOfYear
    ).length;
    // Earliest year we have a (capture-dated) photo for
    let earliest = Infinity;
    for (const p of photos) {
      if (typeof p.creationTime === "number" && p.creationTime < earliest) {
        earliest = p.creationTime;
      }
    }
    const travelingSince = isFinite(earliest)
      ? new Date(earliest).getFullYear()
      : 0;
    return {
      countries: allVisited.length,
      cities,
      continents: visitedContinents.size,
      countriesThisYear,
      citiesThisYear,
      travelingSince,
    };
  }, [allVisited, countries, photos, manuallyVisited, visitedCountryNames]);

  // "Year Wrapped": only this calendar year's travels, counted from photo
  // capture dates (manually-marked countries have no date, so they're left
  // out). The home city is skipped so everyday photos don't top the list.
  const wrappedStats = useMemo<WrappedStats>(() => {
    const year = new Date().getFullYear();
    const startOfYear = new Date(year, 0, 1).getTime();
    const firstSeen = new Map<string, number>();
    for (const p of photos) {
      if (!p.country) continue;
      const prev = firstSeen.get(p.country);
      if (prev === undefined || p.creationTime < prev) firstSeen.set(p.country, p.creationTime);
    }
    const countrySet = new Set<string>();
    const cityCounts = new Map<string, number>();
    let photoCount = 0;
    for (const p of photos) {
      if (!p.country || p.creationTime < startOfYear) continue;
      photoCount++;
      countrySet.add(p.country);
      if (p.city && !(homeCity && p.country === homeCity.country && p.city === homeCity.city)) {
        cityCounts.set(p.city, (cityCounts.get(p.city) ?? 0) + 1);
      }
    }
    const countryList = [...countrySet];
    return {
      year,
      countryList,
      countries: countryList.length,
      cities: cityCounts.size,
      continents: new Set(countryList.map((c) => CONTINENT_MAP[c]).filter(Boolean)).size,
      photos: photoCount,
      newCountries: countryList.filter((c) => (firstSeen.get(c) ?? 0) >= startOfYear).length,
      topCities: [...cityCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([c]) => c),
    };
  }, [photos, homeCity]);

  const [detailCountry, setDetailCountry] = useState<CountryVisit | null>(null);
  const [detailModal, setDetailModal] = useState(false);
  const [confirmCountry, setConfirmCountry] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState(false);
  const [manualDetailCountry, setManualDetailCountry] = useState<string | null>(null);
  const [manualDetailModal, setManualDetailModal] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  // The first-run scan card can be dismissed; it comes back for a new scan.
  const [scanCardHidden, setScanCardHidden] = useState(false);
  useEffect(() => {
    if (initialScanning) setScanCardHidden(false);
  }, [initialScanning]);

  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const { height: SH } = Dimensions.get("window");
  const GLOBE_H = Math.round(SH * 0.48);
  const GLOBE_MIN = Math.round(SH * 0.24);
  const GLOBE_RANGE = GLOBE_H - GLOBE_MIN;

  const pct = Math.round((allVisited.length / TOTAL_COUNTRIES) * 100);

  useEffect(() => {
    AsyncStorage.getItem(MANUAL_VISITED_KEY).then((v) => {
      if (v) setManuallyVisited([...new Set((JSON.parse(v) as string[]).map((c) => canonicalCountry(c)))]);
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(MANUAL_VISITED_KEY, JSON.stringify(manuallyVisited));
  }, [manuallyVisited]);

  const sendToMap = useCallback((data: object) => {
    const json = JSON.stringify(data);
    if (isWeb) {
      try { iframeRef.current?.contentWindow?.postMessage(json, "*"); } catch {}
    } else {
      const escaped = JSON.stringify(json);
      webviewRef.current?.injectJavaScript(`(function(){handleMsg({data:${escaped}});})();true;`);
    }
  }, [isWeb]);

  // ── Draggable stats sheet: pull up to enlarge stats + shrink the globe ──
  const sheet = useRef(new Animated.Value(0)).current; // 0 = normal, 1 = expanded
  const sheetVal = useRef(0);
  const dragStart = useRef(0);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const id = sheet.addListener(({ value }) => { sheetVal.current = value; });
    return () => sheet.removeListener(id);
  }, [sheet]);
  const globeHeight = sheet.interpolate({
    inputRange: [0, 1],
    outputRange: [GLOBE_H, GLOBE_MIN],
  });
  const snapTo = useCallback((to: 0 | 1) => {
    setExpanded(to === 1);
    Animated.timing(sheet, {
      toValue: to,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(() => {
      sendToMap({ type: "resize" });
    });
  }, [sheet, sendToMap]);
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => {
        sheet.stopAnimation((v: number) => { dragStart.current = v; });
      },
      onPanResponderMove: (_, g) => {
        const next = Math.max(0, Math.min(1, dragStart.current - g.dy / GLOBE_RANGE));
        sheet.setValue(next);
      },
      onPanResponderRelease: (_, g) => {
        const cur = Math.max(0, Math.min(1, dragStart.current - g.dy / GLOBE_RANGE));
        let target: 0 | 1;
        if (g.vy < -0.5) target = 1;
        else if (g.vy > 0.5) target = 0;
        else target = cur > 0.5 ? 1 : 0;
        snapTo(target);
      },
    })
  ).current;

  useEffect(() => {
    if (!mapReady || allVisited.length === 0) return;
    const t = setTimeout(() => sendToMap({ type: "updateCountries", countries: allVisited }), 200);
    return () => clearTimeout(t);
  }, [mapReady, allVisited, sendToMap]);


  useEffect(() => {
    if (!isWeb) return;
    const handler = (e: MessageEvent) => {
      if (!e.data) return;
      try { handleMapMessage(JSON.parse(e.data)); } catch {}
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  });

  // Share: ask the globe for its snapshots first (all-time, plus this year's
  // when there are trips this year), then open the cards. If the globe
  // doesn't answer quickly, open them anyway (stats only).
  function openShare() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (shareWaitRef.current) return;
    setGlobeSnapshots({});
    const ids = wrappedStats.countries > 0 ? ["all", "year"] : ["all"];
    pendingSnapsRef.current = new Set(ids);
    shareWaitRef.current = setTimeout(() => {
      shareWaitRef.current = null;
      pendingSnapsRef.current.clear();
      setShareVisible(true);
    }, 3000);
    sendToMap({ type: "snapshot", id: "all" });
    if (ids.includes("year")) {
      sendToMap({ type: "snapshot", id: "year", countries: wrappedStats.countryList });
    }
  }

  function handleMapMessage(msg: {
    type: string;
    country?: string;
    isVisited?: boolean;
    id?: string;
    data?: string | null;
  }) {
    if (msg.type === "mapReady") {
      setMapReady(true);
    } else if (msg.type === "globeSnapshot") {
      // Ignore late answers: the cards already opened without them.
      const id = msg.id ?? "all";
      if (!shareWaitRef.current || !pendingSnapsRef.current.has(id)) return;
      pendingSnapsRef.current.delete(id);
      setGlobeSnapshots((prev) => ({ ...prev, [id]: typeof msg.data === "string" ? msg.data : null }));
      if (pendingSnapsRef.current.size === 0) {
        clearTimeout(shareWaitRef.current);
        shareWaitRef.current = null;
        setShareVisible(true);
      }
    } else if (msg.type === "countryTap" && msg.country) {
      const country = msg.country;
      if (allVisited.includes(country)) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        const tripData = countries.find((c) => c.country === country);
        if (tripData) { setDetailCountry(tripData); setDetailModal(true); }
        else { setManualDetailCountry(country); setManualDetailModal(true); }
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setConfirmCountry(country); setConfirmModal(true);
      }
    }
  }

  function handleWebViewMessage(event: { nativeEvent: { data: string } }) {
    try { handleMapMessage(JSON.parse(event.nativeEvent.data)); } catch {}
  }

  function handleMarkVisited(country: string) {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const isNew = !allVisited.includes(country);
    setManuallyVisited((prev) => [...new Set([...prev, country])]);
    sendToMap({ type: "markVisited", country });
    setConfirmModal(false); setConfirmCountry(null);
    // Milestone banner for a hand-added country.
    if (isNew) {
      const newCount = new Set([...allVisited, country]).size;
      notify(`${country} marked as visited`, manualAddMilestone(newCount));
    }
  }

  function handleUnmarkVisited(country: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setManuallyVisited((prev) => prev.filter((c) => c !== country));
    setManualDetailModal(false); setManualDetailCountry(null);
    setTimeout(() => sendToMap({ type: "updateCountries", countries: allVisited.filter((c) => c !== country) }), 100);
  }

  if (permissionGranted === false) return <PermissionGate />;

  return (
    <View style={[styles.container, { backgroundColor: "#0F172A" }]}>

      {/* ── Top bar ── sits above the globe, never overlaps it */}
      <View style={[styles.topBar, { paddingTop: topPad, backgroundColor: "#0F172A" }]}>
        <View style={styles.badgeInner}>
          <Ionicons name="globe" size={15} color={colors.accent} />
          <Text style={[styles.badgeCount, { color: colors.accent }]}>
            {isLoading ? "…" : allVisited.length}
          </Text>
        </View>
        <View style={styles.topBarRight}>
          <TouchableOpacity
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setSearchVisible(true); }}
            activeOpacity={0.8}
            style={styles.shareBtn}
          >
            <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
          </TouchableOpacity>
          {allVisited.length > 0 && mapReady && (
            <TouchableOpacity
              onPress={openShare}
              accessibilityLabel="Share your travel map"
              activeOpacity={0.8}
              style={styles.sharePill}
              hitSlop={6}
            >
              <Ionicons name="share-outline" size={16} color="#0F172A" />
              <Text style={styles.sharePillText}>Share</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ── Globe section ── animates smaller when stats sheet is pulled up */}
      <Animated.View style={[styles.globeSection, { height: globeHeight }]}>
        {isWeb ? (
          <WebIframe srcDoc={GLOBE_HTML} iframeRef={iframeRef} />
        ) : (
          <WebView
            ref={webviewRef}
            originWhitelist={["*"]}
            source={{ html: GLOBE_HTML, baseUrl: "https://www.google.com" }}
            style={styles.webview}
            javaScriptEnabled
            domStorageEnabled
            allowsInlineMediaPlayback
            scrollEnabled={false}
            onMessage={handleWebViewMessage}
            onError={() => {}}
          />
        )}

        {/* First-run experience: shown ONLY when no prior scan exists. The
            globe behind it fills in live as batches complete; that IS the
            loading experience. */}
        {initialScanning && !scanCardHidden ? (
          <View style={styles.firstRunWrap} pointerEvents="box-none">
            <View style={[styles.firstRunCard, { backgroundColor: "rgba(15,23,42,0.92)", borderColor: colors.border }]}>
              <TouchableOpacity
                onPress={() => setScanCardHidden(true)}
                hitSlop={10}
                style={styles.firstRunClose}
              >
                <Ionicons name="close" size={18} color={colors.mutedForeground} />
              </TouchableOpacity>
              <Text style={[styles.firstRunTitle, { color: colors.foreground }]}>
                Building your travel map
              </Text>
              <Text style={[styles.firstRunSub, { color: colors.mutedForeground }]}>
                This takes a minute or two the first time. After this, it's instant.
              </Text>
              <ScanProgress
                current={progress.current}
                total={progress.total}
                countriesFound={progress.countriesFound}
                label={accessPrivileges === "limited" ? "selected photos" : undefined}
              />
              {accessPrivileges === "limited" && (
                <TouchableOpacity
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); addMorePhotos(); }}
                  style={[styles.firstRunAddBtn, { borderColor: colors.border }]}
                >
                  <Ionicons name="add-circle-outline" size={16} color={colors.primary} />
                  <Text style={[styles.firstRunAddText, { color: colors.primary }]}>Add more photos</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : isLoading ? (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
              {progress.stage}{progress.total > 0 ? ` ${progress.current}/${progress.total}` : ""}
            </Text>
          </View>
        ) : null}

        {/* Tap hint */}
        {mapReady && allVisited.length === 0 && !isLoading && (
          <View style={[styles.hint, { bottom: 16, backgroundColor: colors.card + "CC" }]}>
            <Ionicons name="hand-left-outline" size={13} color={colors.mutedForeground} />
            <Text style={[styles.hintText, { color: colors.mutedForeground }]}>
              Tap any country to mark as visited
            </Text>
          </View>
        )}
      </Animated.View>

      {/* ── Stats sheet ── drag the header to grow stats / shrink the globe ── */}
      <View style={styles.sheetWrap}>
        <View
          style={[styles.sheetHeader, { backgroundColor: colors.background }]}
          {...panResponder.panHandlers}
        >
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <View style={styles.sheetHeaderRow}>
            <Text style={[styles.panelTitle, { color: colors.foreground }]}>Travel Stats</Text>
            <TouchableOpacity
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); snapTo(expanded ? 0 : 1); }}
              hitSlop={10}
            >
              <Ionicons
                name={expanded ? "chevron-down" : "chevron-up"}
                size={22}
                color={colors.mutedForeground}
              />
            </TouchableOpacity>
          </View>
        </View>
        <ScrollView
          style={[styles.panel, { backgroundColor: colors.background }]}
          contentContainerStyle={[styles.panelContent, { paddingBottom: insets.bottom + 88 }]}
          showsVerticalScrollIndicator={false}
        >

        <View style={styles.bigStatRow}>
          <BigStatCard
            value={allVisited.length}
            label="countries visited"
            icon="🏔️"
            bg="#1B3A6A"
          />
          <BigStatCard
            value={`${pct}%`}
            label="of the world"
            icon="🌍"
            bg="#7C2D12"
          />
        </View>

        {allVisited.length > 0 && (
          <>
            <Text style={[styles.flagsTitle, { color: colors.foreground }]}>
              Flags collected
            </Text>
            <View style={styles.flagsGrid}>
              {allVisited.map((country) => {
                const flag = countryToFlag(country);
                return (
                  <Pressable
                    key={country}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      const tripData = countries.find((c) => c.country === country);
                      if (tripData) { setDetailCountry(tripData); setDetailModal(true); }
                      else { setManualDetailCountry(country); setManualDetailModal(true); }
                    }}
                    style={({ pressed }) => [
                      styles.flagItem,
                      { backgroundColor: pressed ? colors.muted : colors.card },
                    ]}
                  >
                    <Text style={styles.flagEmoji}>{flag}</Text>
                    <Text style={[styles.flagName, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {country.split(" ")[0]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {allVisited.length === 0 && !isLoading && (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Tap countries on the globe to mark them as visited
            </Text>
          </View>
        )}
        </ScrollView>
      </View>

      {/* Share Card */}
      <ShareCard
        visible={shareVisible}
        stats={shareStats}
        wrapped={wrappedStats.countries > 0 ? wrappedStats : null}
        globeImage={globeSnapshots.all ?? null}
        wrappedGlobeImage={globeSnapshots.year ?? null}
        onClose={() => {
          setShareVisible(false);
          setGlobeSnapshots({});
        }}
      />

      {/* ── "Did you visit?" modal ── */}
      <Modal visible={confirmModal} transparent animationType="slide" onRequestClose={() => setConfirmModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setConfirmModal(false)}>
          <Pressable style={[styles.confirmSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 20 }]} onPress={() => {}}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <View style={[styles.confirmIconWrap, { backgroundColor: colors.background }]}>
              <Ionicons name="location" size={28} color={colors.accent} />
            </View>
            <Text style={[styles.confirmTitle, { color: colors.foreground }]}>{confirmCountry}</Text>
            <Text style={[styles.confirmSub, { color: colors.mutedForeground }]}>Have you been here?</Text>
            <View style={styles.confirmBtns}>
              <TouchableOpacity
                onPress={() => confirmCountry && handleMarkVisited(confirmCountry)}
                style={[styles.confirmBtnYes, { backgroundColor: colors.accent }]}
                activeOpacity={0.8}
              >
                <Ionicons name="checkmark" size={17} color={colors.accentForeground} />
                <Text style={[styles.confirmBtnYesText, { color: colors.accentForeground }]}>I've been here!</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => setConfirmModal(false)} style={styles.skipBtn}>
              <Text style={[styles.skipBtnText, { color: colors.mutedForeground }]}>Skip</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Manual detail modal ── */}
      <Modal visible={manualDetailModal} transparent animationType="slide" onRequestClose={() => setManualDetailModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setManualDetailModal(false)}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalCountry, { color: colors.foreground }]}>{manualDetailCountry}</Text>
                <View style={[styles.visitedBadge, { backgroundColor: colors.accent + "22" }]}>
                  <Ionicons name="checkmark-circle" size={13} color={colors.accent} />
                  <Text style={[styles.visitedBadgeText, { color: colors.accent }]}>Marked as visited</Text>
                </View>
              </View>
            </View>
            <Text style={[styles.noTripText, { color: colors.mutedForeground }]}>
              No geotagged photos found for this country yet.
            </Text>
            <TouchableOpacity
              onPress={() => manualDetailCountry && handleUnmarkVisited(manualDetailCountry)}
              style={[styles.unmarkBtn, { borderColor: colors.border }]}
            >
              <Ionicons name="close-circle-outline" size={16} color={colors.mutedForeground} />
              <Text style={[styles.unmarkBtnText, { color: colors.mutedForeground }]}>Unmark as visited</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* ── Country search modal ── */}
      <Modal visible={searchVisible} transparent animationType="slide" onRequestClose={() => { setSearchVisible(false); setSearchQuery(""); }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <Pressable style={styles.modalOverlay} onPress={() => { setSearchVisible(false); setSearchQuery(""); }}>
            <Pressable style={[styles.searchSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}>
              <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
              <Text style={[styles.searchTitle, { color: colors.foreground }]}>Add Country</Text>
              <View style={[styles.searchInputWrap, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Ionicons name="search" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.searchInput, { color: colors.foreground }]}
                  placeholder="Search country…"
                  placeholderTextColor={colors.mutedForeground}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoFocus
                  autoCorrect={false}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery("")}>
                    <Ionicons name="close-circle" size={16} color={colors.mutedForeground} />
                  </TouchableOpacity>
                )}
              </View>
              <FlatList
                data={WORLD_COUNTRIES.filter(c =>
                  searchQuery.trim().length === 0
                    ? false
                    : c.toLowerCase().includes(searchQuery.trim().toLowerCase())
                )}
                keyExtractor={item => item}
                keyboardShouldPersistTaps="handled"
                style={{ maxHeight: 340 }}
                ListEmptyComponent={
                  searchQuery.trim().length > 0 ? (
                    <Text style={[styles.searchEmpty, { color: colors.mutedForeground }]}>No countries found</Text>
                  ) : (
                    <Text style={[styles.searchEmpty, { color: colors.mutedForeground }]}>Start typing a country name</Text>
                  )
                }
                renderItem={({ item: country }) => {
                  const visited = allVisited.includes(country);
                  return (
                    <View style={[styles.searchRow, { borderTopColor: colors.border }]}>
                      <Text style={[styles.searchRowName, { color: colors.foreground }]}>
                        {countryToFlag(country)} {country}
                      </Text>
                      <View style={styles.searchRowBtns}>
                        <TouchableOpacity
                          style={[styles.searchActionBtn, { backgroundColor: visited ? colors.accent + "33" : colors.background }]}
                          onPress={() => {
                            if (visited) return;
                            handleMarkVisited(country);
                          }}
                          activeOpacity={visited ? 1 : 0.7}
                        >
                          <Ionicons name={visited ? "checkmark-circle" : "checkmark-circle-outline"} size={16} color={visited ? colors.accent : colors.mutedForeground} />
                          <Text style={[styles.searchActionLabel, { color: visited ? colors.accent : colors.mutedForeground }]}>
                            {visited ? "Visited" : "Been here"}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                }}
              />
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Trip detail modal ── */}
      <Modal visible={detailModal} transparent animationType="slide" onRequestClose={() => setDetailModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setDetailModal(false)}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}>
            {detailCountry && (
              <>
                <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalCountry, { color: colors.foreground }]}>
                      {countryToFlag(detailCountry.country)} {detailCountry.country}
                    </Text>
                    <Text style={[styles.modalDates, { color: colors.mutedForeground }]}>
                      {formatDateRange(detailCountry.firstDate, detailCountry.lastDate)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => { sendToMap({ type: "zoomCountry", country: detailCountry.country }); setDetailModal(false); }}
                    style={[styles.zoomBtn, { backgroundColor: colors.primary + "22" }]}
                  >
                    <Ionicons name="locate" size={18} color={colors.primary} />
                  </TouchableOpacity>
                </View>
                <View style={styles.modalStatsRow}>
                  <View style={[styles.modalStatCard, { backgroundColor: colors.background }]}>
                    <Text style={[styles.modalStatNum, { color: colors.accent }]}>{detailCountry.photoCount}</Text>
                    <Text style={[styles.modalStatLabel, { color: colors.mutedForeground }]}>photos</Text>
                  </View>
                  <View style={[styles.modalStatCard, { backgroundColor: colors.background }]}>
                    <Text style={[styles.modalStatNum, { color: colors.primary }]}>{detailCountry.cities.length}</Text>
                    <Text style={[styles.modalStatLabel, { color: colors.mutedForeground }]}>
                      {detailCountry.cities.length === 1 ? "city" : "cities"}
                    </Text>
                  </View>
                </View>
                {detailCountry.cities.slice(0, 5).map((city) => (
                  <View key={city.key} style={[styles.modalCityRow, { borderTopColor: colors.border }]}>
                    <Ionicons name="location" size={14} color={colors.mutedForeground} />
                    <Text style={[styles.modalCityName, { color: colors.foreground }]}>{city.city}</Text>
                    <Text style={[styles.modalCityDates, { color: colors.mutedForeground }]}>
                      {formatDateRange(city.firstDate, city.lastDate)}
                    </Text>
                  </View>
                ))}
                {detailCountry.cities.length > 5 && (
                  <Text style={[styles.moreText, { color: colors.mutedForeground }]}>
                    +{detailCountry.cities.length - 5} more cities
                  </Text>
                )}
              </>
            )}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  topBar: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 18, paddingBottom: 10,
  },
  topBarRight: { flexDirection: "row", alignItems: "center", gap: 4 },
  shareBtn: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: "center", justifyContent: "center",
  },
  sharePill: {
    flexDirection: "row", alignItems: "center", gap: 5,
    height: 32, paddingHorizontal: 12, borderRadius: 16, marginLeft: 4,
    backgroundColor: "#F59E0B",
  },
  sharePillText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#0F172A" },

  searchSheet: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 12,
    marginTop: "auto",
  },
  searchTitle: { fontSize: 18, fontFamily: "Inter_700Bold", marginBottom: 14, marginTop: 4 },
  searchInputWrap: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderRadius: 12, borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", padding: 0 },
  searchEmpty: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", paddingVertical: 24 },
  searchRow: {
    flexDirection: "row", alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 12, gap: 8,
  },
  searchRowName: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  searchRowBtns: { flexDirection: "row", gap: 6 },
  searchActionBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6,
  },
  searchActionLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },

  globeSection: { position: "relative", overflow: "hidden" },
  webview: { flex: 1, backgroundColor: "#020C18" },
  loadingOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", gap: 6 },
  loadingText: { fontSize: 12, fontFamily: "Inter_400Regular" },

  // First-run scan experience (over the live-filling globe)
  firstRunWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 10,
    alignItems: "center",
    paddingHorizontal: 16,
  },
  firstRunCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 6,
    maxWidth: 420,
    width: "100%",
  },
  firstRunClose: { position: "absolute", top: 10, right: 10, zIndex: 2 },
  firstRunTitle: { fontSize: 16, fontFamily: "Inter_700Bold", textAlign: "center" },
  firstRunSub: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19, textAlign: "center", marginBottom: 4 },
  firstRunProgress: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginTop: 2 },
  firstRunAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginTop: 4,
  },
  firstRunAddText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },

  badgeInner: { flexDirection: "row", alignItems: "center", gap: 5 },
  badgeCount: { fontSize: 17, fontFamily: "Inter_700Bold" },
  badgeLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },
  badgeDivider: { width: 1, height: 14, marginHorizontal: 2 },
  hint: {
    position: "absolute", alignSelf: "center",
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18,
  },
  hintText: { fontSize: 12, fontFamily: "Inter_400Regular" },

  sheetWrap: { flex: 1 },
  sheetHeader: { paddingTop: 8, paddingHorizontal: 20, paddingBottom: 6 },
  grabber: { width: 40, height: 5, borderRadius: 3, alignSelf: "center", marginBottom: 10, opacity: 0.8 },
  sheetHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  panel: { flex: 1 },
  panelContent: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 20, gap: 0 },
  panelTitle: { fontSize: 26, fontFamily: "Inter_700Bold" },

  bigStatRow: { flexDirection: "row", gap: 12, marginBottom: 24 },

  flagsTitle: { fontSize: 18, fontFamily: "Inter_700Bold", marginBottom: 14 },
  flagsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  flagItem: {
    alignItems: "center", justifyContent: "center",
    width: 60, height: 60, borderRadius: 30,
    gap: 0,
  },
  flagEmoji: { fontSize: 30 },
  flagName: { fontSize: 9, fontFamily: "Inter_500Medium", textAlign: "center", marginTop: 2 },

  emptyState: { paddingTop: 20, alignItems: "center" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 21 },

  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  confirmSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 12, alignItems: "center" },
  confirmIconWrap: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", marginTop: 12, marginBottom: 16 },
  confirmTitle: { fontSize: 26, fontFamily: "Inter_700Bold", textAlign: "center", marginBottom: 6 },
  confirmSub: { fontSize: 15, fontFamily: "Inter_400Regular", textAlign: "center", marginBottom: 24 },
  confirmBtns: { flexDirection: "column", gap: 10, width: "100%" },
  confirmBtnBucket: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 15, borderRadius: 16, borderWidth: 1 },
  confirmBtnBucketText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  confirmBtnYes: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 15, borderRadius: 16 },
  confirmBtnYesText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  confirmBtnNo: { flex: 1, paddingVertical: 15, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1.5 },
  confirmBtnNoText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  skipBtn: { paddingVertical: 14, alignItems: "center", width: "100%" },
  skipBtnText: { fontSize: 15, fontFamily: "Inter_400Regular" },

  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  modalCountry: { fontSize: 24, fontFamily: "Inter_700Bold" },
  modalDates: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  visitedBadge: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: "flex-start" },
  visitedBadgeText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  noTripText: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 20, lineHeight: 21 },
  unmarkBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 12, borderWidth: 1.5 },
  unmarkBtnText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  zoomBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  modalStatsRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  modalStatCard: { flex: 1, borderRadius: 12, padding: 14, alignItems: "center" },
  modalStatNum: { fontSize: 28, fontFamily: "Inter_700Bold" },
  modalStatLabel: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  modalCityRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, borderTopWidth: 1 },
  modalCityName: { flex: 1, fontSize: 15, fontFamily: "Inter_500Medium" },
  modalCityDates: { fontSize: 12, fontFamily: "Inter_400Regular" },
  moreText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", marginTop: 8 },
});
