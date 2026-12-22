<script setup>
// Single-series bar chart (one value per day). One colour, so no legend; the highest bar and today carry direct
// labels and tapping a bar shows its value. The parent shows the same numbers as a list (table view).
import {computed,ref} from 'vue'
const props=defineProps({items:{type:Array,required:true},unit:{type:String,default:''},label:{type:Function,default:d=>d}})
const W=320,H=150,PAD={t:22,b:22,l:4,r:4}
const picked=ref(null)
const max=computed(()=>Math.max(1,...props.items.map(i=>i.value)))
const bars=computed(()=>{const n=props.items.length,slot=(W-PAD.l-PAD.r)/n,w=Math.max(4,Math.min(16,slot-2));const top=props.items.reduce((b,it,i)=>it.value>props.items[b].value?i:b,0)
 return props.items.map((it,i)=>{const h=it.value?Math.max(4,(it.value/max.value)*(H-PAD.t-PAD.b)):0;const x=PAD.l+slot*i+(slot-w)/2;return{...it,x,w,h,y:H-PAD.b-h,cx:x+w/2,show:it.value>0&&(i===top||i===n-1||picked.value===i),i}})})
</script>
<template><svg :viewBox="`0 0 ${W} ${H}`" class="mini-chart" role="img" :aria-label="items.map(i=>`${label(i.key)} ${i.value}${unit}`).join(', ')"><line :x1="PAD.l" :x2="W-PAD.r" :y1="H-PAD.b" :y2="H-PAD.b" class="axis"/><g v-for="b in bars" :key="b.key" @click="picked=picked===b.i?null:b.i"><rect :x="b.x-((W/items.length)-b.w)/2" :y="PAD.t-10" :width="W/items.length" :height="H-PAD.t-PAD.b+10" fill="transparent"/><path v-if="b.h" :d="`M${b.x},${H-PAD.b} V${b.y+Math.min(4,b.h/2)} Q${b.x},${b.y} ${b.x+Math.min(4,b.w/2)},${b.y} H${b.x+b.w-Math.min(4,b.w/2)} Q${b.x+b.w},${b.y} ${b.x+b.w},${b.y+Math.min(4,b.h/2)} V${H-PAD.b} Z`" class="bar"/><text v-if="b.show" :x="b.cx" :y="b.y-5" text-anchor="middle" class="val">{{b.value}}</text></g><text :x="PAD.l" :y="H-6" class="tick">{{label(items[0]?.key)}}</text><text :x="W-PAD.r" :y="H-6" text-anchor="end" class="tick">{{label(items.at(-1)?.key)}}</text></svg></template>
<style scoped>
.mini-chart{display:block;width:100%;height:auto}.axis{stroke:var(--line);stroke-width:1}.bar{fill:var(--air)}.val{fill:var(--ink);font-size:12px;font-weight:700}.tick{fill:var(--muted);font-size:11px}
</style>
