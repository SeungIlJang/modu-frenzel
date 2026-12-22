<script setup>
// Draws one anatomy scene: the figure SVG with its state layers switched on, numbered pins or text tags
// on top (text comes from data), a one-line caption and a legend that names every pin and air marker.
import {computed,nextTick,onMounted,ref,watch} from 'vue'
import section from '../assets/anatomy.svg?raw'
import compare from '../assets/anatomy-compare.svg?raw'
import depth from '../assets/anatomy-depth.svg?raw'
import poses from '../assets/anatomy-poses.svg?raw'
import signals from '../assets/anatomy-signals.svg?raw'
import scenes from '../data/anatomy-scenes.json'
import labels from '../data/anatomy-labels.json'
import {resolveScene,layerVisible,placeAt,markerKinds} from '../utils/anatomy.js'
const props=defineProps({scene:{type:String,default:'overview'},tongue:{type:String,default:'t'},overrides:{type:Object,default:()=>({})},foldLegend:{type:Boolean,default:false},part:{type:String,default:'all'}})
// part: 'art' draws only the picture and 'text' only the caption and legend, so a screen can pin the picture while the words scroll.
// Folded: the picture and its one-line caption come first; the part names open on request (always open when they are few).
const FOLD_ABOVE=4
const figures={section,compare,depth,poses,signals}
const data=computed(()=>scenes[props.scene]||scenes.overview)
const state=computed(()=>resolveScene(data.value,{tongue:props.tongue,overrides:props.overrides}))
const svg=computed(()=>figures[state.value.figure]||section)
const viewBox=computed(()=>svg.value.match(/viewBox="([^"]+)"/)[1])
const ratio=computed(()=>{const [,,w,h]=viewBox.value.split(/\s+/).map(Number);return `${w} / ${h}`})
const pins=computed(()=>(data.value.labels||[]).map(id=>({id,...labels[id]})).filter(l=>l.text))
const numbered=computed(()=>pins.value.filter(l=>l.type!=='tag').map((l,i)=>({...l,n:i+1,at:placeAt(l.pin,state.value),to:placeAt(l.to,state.value)})))
const tags=computed(()=>pins.value.filter(l=>l.type==='tag').map(l=>({...l,at:placeAt(l.pin,state.value),width:l.width||tagWidth(l.text)})))
// Hangul is about one em wide at 17px; spaces and punctuation are narrower.
const tagWidth=t=>Math.round([...t].reduce((w,c)=>w+(/[가-힣]/.test(c)?17:7),0)+26)
const markers=computed(()=>markerKinds(state.value))
const markerText={flow:'공기가 지나는 길',trapped:'갇힌 공기',pressure:'높아진 압력',seal:'막힌 곳'}
const art=ref(null)
function applyLayers(){
  if(!art.value)return
  for(const el of art.value.querySelectorAll('[data-show]'))el.classList.toggle('on',layerVisible(el.getAttribute('data-show'),state.value))
}
onMounted(applyLayers)
watch([state,svg],()=>nextTick(applyLayers),{deep:true})
</script>
<template>
<figure class="anatomy" :data-figure="state.figure">
 <div v-if="part!=='text'" class="anatomy-stage">
  <div class="anatomy-box" :style="{aspectRatio:ratio}">
   <div ref="art" class="anatomy-art" v-html="svg"></div>
   <svg class="anatomy-pins" :viewBox="viewBox" aria-hidden="true">
    <g v-for="p in numbered" :key="p.id" class="pin" :data-label="p.id">
     <path v-if="p.to" class="pin-line" :d="`M${p.at[0]} ${p.at[1]} L${p.to[0]} ${p.to[1]}`"/>
     <circle :cx="p.at[0]" :cy="p.at[1]" r="13"/>
     <text :x="p.at[0]" :y="p.at[1]+.5">{{p.n}}</text>
    </g>
    <g v-for="t in tags" :key="t.id" class="tag" :data-label="t.id">
     <path v-if="t.to" class="pin-line" :d="`M${t.at[0]} ${t.at[1]} L${t.to[0]} ${t.to[1]}`"/>
     <rect :x="t.at[0]-t.width/2" :y="t.at[1]-15" :width="t.width" height="30" rx="15"/>
     <text :x="t.at[0]" :y="t.at[1]+.5">{{t.text}}</text>
    </g>
   </svg>
  </div>
 </div>
 <figcaption v-if="part!=='art'">
  <p class="anatomy-caption"><strong>{{data.title}}</strong> · {{data.caption}}</p>
  <component :is="foldLegend?'details':'div'" v-if="numbered.length||markers.length" class="anatomy-fold" :open="foldLegend?numbered.length<=FOLD_ABOVE:undefined">
  <summary v-if="foldLegend">그림 속 번호와 표시 설명</summary>
  <ul class="anatomy-legend">
   <li v-for="p in numbered" :key="p.id"><span class="num">{{p.n}}</span>{{p.text}}</li>
   <li v-for="m in markers" :key="m" :data-marker="m">
    <svg class="mark" viewBox="0 0 34 20" aria-hidden="true">
     <path v-if="m==='flow'" d="M3 10 H25" class="m-flow"/><path v-if="m==='flow'" d="M24 4 L32 10 L24 16Z" class="m-flow-head"/>
     <g v-if="m==='trapped'"><rect x="3" y="2" width="28" height="16" rx="3" class="m-trapped"/><path d="M3 18 L19 2 M13 18 L29 2 M23 18 L31 10" class="m-hatch"/></g>
     <g v-if="m==='pressure'"><circle cx="17" cy="10" r="8" class="m-plus"/><path d="M12 10 H22 M17 5 V15" class="m-plus-mark"/></g>
     <g v-if="m==='seal'"><path d="M4 10 H30" class="m-seal"/><path d="M17 6 V14" class="m-seal-core"/></g>
    </svg>{{markerText[m]}}
   </li>
  </ul>
  </component>
 </figcaption>
</figure>
</template>
<style scoped>
.anatomy{margin:0}
.anatomy-stage{background:var(--a-bg);border-radius:18px;overflow:hidden;display:flex;justify-content:center}
.anatomy-box{position:relative;width:100%;max-height:var(--anatomy-max,420px);max-width:100%}
.anatomy-art,.anatomy-pins{position:absolute;inset:0;width:100%;height:100%}
.anatomy-art :deep(svg){display:block;width:100%;height:100%}
.anatomy-art :deep([data-show]){transition:opacity .45s ease,visibility .45s}
.pin circle{fill:var(--a-pin-fill);stroke:var(--a-pin-ink);stroke-width:1.5}
.pin text,.tag text{fill:var(--a-pin-ink);font:700 15px NotoSansKR,system-ui,sans-serif;text-anchor:middle;dominant-baseline:central}
.pin-line{fill:none;stroke:var(--a-pin-ink);stroke-width:1.5;opacity:.9}
.tag rect{fill:var(--a-pin-fill);stroke:var(--a-pin-ink);stroke-width:1.5}
.tag text{font-size:17px}
.anatomy-caption{margin:10px 0 6px}
.anatomy-legend{list-style:none;margin:0 0 8px;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 10px;font-size:var(--font-small)}
.anatomy-legend li{display:flex;gap:6px;align-items:center;overflow-wrap:anywhere;line-height:1.35}
.anatomy-fold summary{cursor:pointer;min-height:36px;display:flex;align-items:center;gap:6px;color:var(--air);font-weight:700;font-size:var(--font-small)}
.anatomy-fold summary::before{content:'▸'}.anatomy-fold[open] summary::before{content:'▾'}
.anatomy-fold summary::-webkit-details-marker{display:none}
.num{display:inline-grid;place-items:center;flex:none;min-width:22px;height:22px;border:1.5px solid var(--a-pin-ink);background:var(--a-pin-fill);color:var(--a-pin-ink);border-radius:50%;font-weight:700;font-size:13px}
.mark{width:34px;height:20px;flex:none}
.m-flow{stroke:var(--a-air);stroke-width:3.5;stroke-dasharray:5 4;fill:none}.m-flow-head{fill:var(--a-air)}
.m-trapped{fill:var(--a-pocket);stroke:var(--a-air);stroke-width:1.2}.m-hatch{stroke:var(--a-air);stroke-width:1.4;fill:none}
.m-plus{fill:var(--a-bg);stroke:var(--a-seal);stroke-width:2}.m-plus-mark{stroke:var(--a-seal);stroke-width:2.5;stroke-linecap:round}
.m-seal{stroke:var(--a-seal);stroke-width:6;stroke-linecap:round}.m-seal-core{stroke:var(--a-seal-core);stroke-width:2}
</style>
