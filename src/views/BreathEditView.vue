<script setup>
import {computed,reactive} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {holdKind} from '../stores/ui.js'
import {rules,maxRecord,tableFor,edits} from '../stores/breath.js'
import {editLimits} from '../domain/tables.js'
import {format} from '../utils/format.js'
const route=useRoute(),router=useRouter(),go=p=>router.push(p)
const kind=route.params.kind||holdKind.value
const table=tableFor(kind)
const lim=table&&editLimits(maxRecord.value.seconds,rules)
const draft=reactive(table?table.rounds.map(r=>({...r})):[])
const warn=computed(()=>draft.map(r=>Number(r.holdSeconds)>lim.hold.warnAbove))
const over=computed(()=>draft.some(r=>Number(r.holdSeconds)>lim.hold.max))
function save(){edits[kind]=Object.fromEntries(draft.map((r,i)=>[i,{restSeconds:r.restSeconds,holdSeconds:r.holdSeconds}]));go('/breath/table/'+kind)}
function reset(){edits[kind]={};go('/breath/table/'+kind)}
</script>
<template><template v-if="table"><div class="card"><h2>표 직접 고치기</h2><p>초 단위로 넣어요. 참기는 최대 기록 {{format(lim.hold.max)}}을 넘을 수 없고, 쉬기는 {{format(lim.rest.min)}}보다 짧을 수 없어요. 맞지 않는 값은 저장할 때 맞춰져요.</p><p class="muted">1회차는 앞에 참기가 없어서 쉬기 대신 준비 호흡 {{format(rules.phases.firstPrepSeconds)}}(이완 호흡 + 최종 호흡)만 해요.</p><label v-for="(r,i) in draft" :key="i" class="check"><span>{{i+1}}회차 · 쉬기</span><input v-model.number="r.restSeconds" type="number" inputmode="numeric" :min="lim.rest.min" :max="lim.rest.max" :disabled="i===0" style="width:70px"><span>참기<small v-if="warn[i]" class="muted"><br>무리하지 마세요</small></span><input v-model.number="r.holdSeconds" type="number" inputmode="numeric" :min="lim.hold.min" :max="lim.hold.max" style="width:70px"></label><p v-if="over" class="muted">최대 기록보다 긴 참기는 최대 기록으로 맞춰져요.</p></div><div class="grid2"><button class="btn" @click="reset">처음 표로</button><button class="btn primary" @click="save">미리보기로</button></div></template><template v-else><div class="card"><p>최대 기록이 있어야 표를 고칠 수 있어요.</p></div><button class="btn primary" @click="go('/breath/max')">최대 기록 재기 · 직접 넣기</button></template></template>
