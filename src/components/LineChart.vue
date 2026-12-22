<script setup>
// Single-series line of values over time (max hold records). 2px line, 8px markers, first and latest labelled,
// tapping a point shows its value. The parent shows the same numbers as a list.
import {computed,ref} from 'vue'
const props=defineProps({items:{type:Array,required:true},format:{type:Function,default:v=>v},label:{type:Function,default:d=>d}})
const W=320,H=150,PAD={t:24,b:22,l:12,r:12}
const picked=ref(null)
const pts=computed(()=>{const v=props.items.map(i=>i.value),lo=Math.min(...v),hi=Math.max(...v),span=Math.max(1,hi-lo),n=props.items.length
 return props.items.map((it,i)=>({...it,i,x:n===1?W/2:PAD.l+(W-PAD.l-PAD.r)*i/(n-1),y:H-PAD.b-((it.value-lo)/span)*(H-PAD.t-PAD.b-6)-3,show:i===0||i===n-1||picked.value===i}))})
</script>
<template><svg :viewBox="`0 0 ${W} ${H}`" class="mini-chart" role="img" :aria-label="items.map(i=>`${label(i.key)} ${format(i.value)}`).join(', ')"><line :x1="PAD.l" :x2="W-PAD.r" :y1="H-PAD.b" :y2="H-PAD.b" class="axis"/><polyline v-if="pts.length>1" :points="pts.map(p=>`${p.x},${p.y}`).join(' ')" class="line"/><g v-for="p in pts" :key="p.i" @click="picked=picked===p.i?null:p.i"><circle :cx="p.x" :cy="p.y" r="16" fill="transparent"/><circle :cx="p.x" :cy="p.y" r="4.5" class="dot"/><text v-if="p.show" :x="Math.min(W-24,Math.max(24,p.x))" :y="p.y-10" text-anchor="middle" class="val">{{format(p.value)}}</text></g><text :x="PAD.l" :y="H-6" class="tick">{{label(items[0]?.key)}}</text><text v-if="items.length>1" :x="W-PAD.r" :y="H-6" text-anchor="end" class="tick">{{label(items.at(-1)?.key)}}</text></svg></template>
<style scoped>
.mini-chart{display:block;width:100%;height:auto}.axis{stroke:var(--line);stroke-width:1}.line{fill:none;stroke:var(--air);stroke-width:2;stroke-linejoin:round}.dot{fill:var(--air);stroke:var(--surface);stroke-width:2}.val{fill:var(--ink);font-size:12px;font-weight:700}.tick{fill:var(--muted);font-size:11px}
</style>
