<script setup>
// The four breath practices, each with what it is, why, and how it runs, so nobody has to guess what "CO₂ 표" means.
import {ref} from 'vue'
import {useRouter} from 'vue-router'
import {holdKind} from '../stores/ui.js'
import {rules,maxRecord} from '../stores/breath.js'
import {format} from '../utils/format.js'
import info from '../data/breath-types.json'
const router=useRouter(),go=p=>router.push(p)
const pct=n=>Math.round(n*100)
const values={maxPrep:format(rules.max.prepSeconds),co2Rounds:rules.co2.rounds,co2Hold:pct(rules.co2.holdRatio),o2Rounds:rules.o2.rounds,o2Start:pct(rules.o2.holdStartRatio),o2End:pct(rules.o2.holdEndRatio),prep:format(rules.prep.seconds),relax:format(rules.phases.firstRelaxSeconds),final:format(rules.phases.firstFinalSeconds),inhale:rules.pace.inhaleSeconds,exhale:rules.pace.exhaleSeconds}
const fill=t=>t.replace(/\{(\w+)\}/g,(_,k)=>values[k])
const opened=ref(null)
const needsMax=id=>(id==='co2'||id==='o2')&&!maxRecord.value
function start(id){holdKind.value=id;go(id==='max'?'/breath/max':'/breath/table/'+id)}
</script>
<template>
<p class="muted">물 밖에서, 앉거나 누워서 진행해 주세요.</p>
<details class="card guide"><summary><strong>{{info.guide.title}}</strong></summary><ol><li v-for="(s,i) in info.guide.steps" :key="i">{{s}}</li></ol></details>
<section v-for="t in info.types" :key="t.id" class="card type">
 <button class="head" :aria-expanded="opened===t.id" @click="opened=opened===t.id?null:t.id"><span style="flex:1"><strong>{{t.title}}</strong><br><small class="muted">{{t.sub}}</small></span><span class="more">{{opened===t.id?'접기':'자세히'}}</span></button>
 <p class="what">{{fill(t.what)}}</p>
 <div v-if="opened===t.id" class="body"><p><strong>왜 해요?</strong> {{fill(t.why)}}</p><p class="flow">{{fill(t.flow)}}</p><p class="muted">{{fill(t.note)}}</p></div>
 <p v-if="needsMax(t.id)" class="muted need">먼저 최대 기록이 있어야 해요.</p>
 <button class="btn" :class="{primary:t.id==='max'&&!maxRecord}" @click="start(t.id)">{{t.title}} 열기</button>
</section>
</template>
<style scoped>
.guide summary{cursor:pointer;min-height:32px;display:flex;align-items:center;gap:8px}
.guide summary::before{content:'▸';color:var(--air)}.guide[open] summary::before{content:'▾'}
.guide summary::-webkit-details-marker{display:none}
.guide ol{margin:10px 0 0;padding-left:22px}.guide li{margin:6px 0}
.type{padding-bottom:16px}
.head{display:flex;align-items:center;gap:12px;width:100%;padding:0;margin-bottom:4px;border:0;background:none;color:var(--ink);text-align:left;min-height:var(--touch)}
.head strong{font-size:18px}
.more{flex:none;color:var(--air);font-weight:700;font-size:var(--font-small)}
.what{margin:0 0 12px}
.body{border-top:1px solid var(--line);padding-top:10px;margin-bottom:12px}
.body p{margin:8px 0}
.flow{display:inline-block;padding:6px 12px;border:1px solid var(--line);border-radius:12px;font-size:var(--font-small);font-weight:700}
.need{margin:0 0 10px;font-size:var(--font-small)}
</style>
