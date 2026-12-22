<script setup>
// The syringe picture of Frenzel: a closed air space with three exits shut (nose, lungs, mouth) and the tongue as the
// plunger, so the only way left is the tube to the ear. A schematic, not anatomy; the real cross-section follows it.
defineProps({parts:{type:Array,required:true}})
</script>
<template>
<figure class="pump">
 <div class="pump-stage">
  <svg viewBox="0 0 320 206" role="img" aria-label="주사기에 빗댄 프렌젤: 코와 폐 쪽을 막고 혀가 밀대처럼 올라가 공기를 귀로 보내요">
   <rect class="air" x="70" y="50" width="170" height="80"/>
   <rect class="air" x="38" y="58" width="32" height="24"/>
   <rect class="air" x="240" y="54" width="44" height="18"/>
   <rect class="air lung" x="190" y="150" width="25" height="34"/>
   <rect class="air" x="190" y="130" width="25" height="14"/>
   <rect class="air press" x="70" y="50" width="170" height="80"/>
   <rect class="air press" x="38" y="58" width="32" height="24"/>
   <rect class="air press" x="240" y="54" width="44" height="18"/>
   <g class="plunger"><rect x="86" y="110" width="92" height="74" rx="10"/><path d="M110 150 H154 M110 162 H154"/></g>
   <path class="wall" d="M70 58 V50 H240 V54 M240 72 V130 H215 M190 130 H180 M84 130 H70 V82 M38 58 H70 M38 82 H70 M240 54 H284 M240 72 H284 M190 130 V184 M215 130 V184"/>
   <rect class="finger" x="22" y="46" width="18" height="48" rx="9"/>
   <path class="gate" d="M186 147 H219"/>
   <circle class="ear" cx="296" cy="63" r="13"/>
   <path class="arrow" d="M248 63 H268 M263 57 L271 63 L263 69"/>
   <text x="54" y="48">코</text><text x="296" y="40">귀</text><text x="202" y="200">폐</text><text x="155" y="80">입과 코 안의 공기</text>
   <g class="n"><circle cx="31" cy="112" r="11"/><text x="31" y="112.5">1</text></g>
   <g class="n"><circle cx="238" cy="147" r="11"/><text x="238" y="147.5">2</text></g>
   <g class="n"><circle cx="64" cy="160" r="11"/><text x="64" y="160.5">3</text></g>
   <g class="n"><circle cx="296" cy="94" r="11"/><text x="296" y="94.5">4</text></g>
  </svg>
 </div>
 <ol class="pump-parts"><li v-for="(p,i) in parts" :key="i"><span class="num">{{i+1}}</span><span><strong>{{p.label}}</strong><br>{{p.text}}</span></li></ol>
</figure>
</template>
<style scoped>
.pump{margin:0}
.pump-stage{background:var(--a-bg);border-radius:18px;padding:8px}
svg{display:block;width:100%;height:auto}
.air{fill:var(--a-cavity)}.lung{fill:var(--a-lung)}
.press{fill:var(--a-air);opacity:0;animation:press 3.6s ease-in-out infinite}
.wall{fill:none;stroke:var(--a-cavity-line);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.plunger rect{fill:var(--a-tongue);stroke:var(--a-tongue-line);stroke-width:2}
.plunger path{stroke:var(--a-tongue-line);stroke-width:2;stroke-linecap:round;opacity:.6}
.plunger{animation:push 3.6s ease-in-out infinite}
.finger{fill:var(--a-skin);stroke:var(--a-skin-line);stroke-width:2}
.gate{stroke:var(--a-seal);stroke-width:7;stroke-linecap:round}
.ear{fill:var(--a-ear-bg);stroke:var(--a-ear);stroke-width:2.5}
.arrow{fill:none;stroke:var(--a-air);stroke-width:3;stroke-linecap:round;stroke-linejoin:round;animation:flow 3.6s ease-in-out infinite}
text{fill:var(--a-ink);font:700 13px NotoSansKR,system-ui,sans-serif;text-anchor:middle}
.n circle{fill:var(--a-pin-fill);stroke:var(--a-pin-ink);stroke-width:1.5}.n text{fill:var(--a-pin-ink);dominant-baseline:central}
@keyframes push{0%,25%,100%{transform:translateY(0)}50%,80%{transform:translateY(-20px)}}
@keyframes press{0%,25%,100%{opacity:0}50%,80%{opacity:.38}}
@keyframes flow{0%,30%,100%{opacity:.15}50%,80%{opacity:1}}
.pump-parts{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:10px}
.pump-parts li{display:flex;gap:10px;align-items:flex-start}
.num{display:inline-grid;place-items:center;flex:none;width:24px;height:24px;margin-top:2px;border:1.5px solid var(--air);color:var(--air);border-radius:50%;font-weight:700;font-size:13px}
/* Without motion, show the pressed moment: it is the one that explains the idea. */
@media(prefers-reduced-motion:reduce){.plunger{animation:none;transform:translateY(-20px)}.press{animation:none;opacity:.38}.arrow{animation:none}}
:root[data-reduce-motion=true] .plunger{animation:none;transform:translateY(-20px)}
:root[data-reduce-motion=true] .press{animation:none;opacity:.38}
:root[data-reduce-motion=true] .arrow{animation:none}
</style>
