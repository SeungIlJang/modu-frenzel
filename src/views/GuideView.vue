<script setup>
// The usage guide: one folding section per part of the app, each with numbered steps and a button that opens that screen.
import {useRouter} from 'vue-router'
import guide from '../data/guide.json'
import rules from '../data/table-rules.json'
import repeatRules from '../data/repeat-rules.json'
import {format} from '../utils/format.js'
const router=useRouter(),go=p=>router.push(p)
// Numbers come from the rule files, so the guide cannot drift from what the screens do.
const values={relax:format(rules.phases.firstRelaxSeconds),final:format(rules.phases.firstFinalSeconds),restAt:repeatRules.dailyRestAt,maxPrep:format(rules.max.prepSeconds),minMax:format(rules.limits.minMaxSecondsForTables),inhale:rules.pace.inhaleSeconds,exhale:rules.pace.exhaleSeconds}
const fill=t=>t.replace(/\{(\w+)\}/g,(m,k)=>values[k]??m)
</script>
<template>
<p>{{guide.lead}}</p>
<section class="card hero"><div class="eyebrow">{{guide.order.title}}</div><ol class="steps"><li v-for="(s,i) in guide.order.steps" :key="i"><span class="num">{{i+1}}</span><span>{{s}}</span></li></ol></section>
<details v-for="(sec,i) in guide.sections" :key="sec.id" class="card fold" :open="i===0" :data-section="sec.id">
 <summary><span><strong>{{sec.title}}</strong><br><small class="muted">{{sec.sub}}</small></span></summary>
 <p>{{fill(sec.intro)}}</p>
 <ol class="steps"><li v-for="(s,j) in sec.steps" :key="j"><span class="num">{{j+1}}</span><span><strong>{{s.t}}</strong><br>{{fill(s.d)}}</span></li></ol>
 <div v-if="sec.tips?.length" class="tips"><strong>알아 두면 좋아요</strong><ul><li v-for="(t,j) in sec.tips" :key="j">{{fill(t)}}</li></ul></div>
 <button v-if="sec.to" class="btn" @click="go(sec.to)">{{sec.toLabel}}</button>
</details>
<h2>{{guide.faq.title}}</h2>
<details v-for="(f,i) in guide.faq.items" :key="i" class="card fold faq"><summary><strong>{{f.q}}</strong></summary><p>{{f.a}}</p></details>
<div class="card warning"><strong>꼭 기억해요</strong><p>{{guide.safety}}</p></div>
<button class="btn ghost" @click="go('/safety/info')">안전 안내 다시 보기</button>
</template>
<style scoped>
.fold summary{display:flex;justify-content:space-between;align-items:center;gap:12px;cursor:pointer;min-height:var(--touch);list-style:none}
.fold summary::-webkit-details-marker{display:none}
.fold summary::after{content:'▾';color:var(--air);font-size:18px;transition:transform .2s}
.fold[open] summary::after{transform:rotate(180deg)}
.fold[open] summary{margin-bottom:6px;border-bottom:1px solid var(--line);padding-bottom:10px}
.faq p{margin-bottom:0}
.steps{list-style:none;margin:10px 0 14px;padding:0;display:grid;gap:12px}
.steps li{display:flex;gap:12px;align-items:flex-start}
.num{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--surface-2);color:var(--air);font-weight:700;font-size:14px;margin-top:1px}
.tips{border-left:3px solid var(--air);padding:2px 0 2px 12px;margin:0 0 16px}
.tips ul{margin:6px 0 0;padding-left:18px;color:var(--muted)}
.tips li{margin:4px 0}
</style>
