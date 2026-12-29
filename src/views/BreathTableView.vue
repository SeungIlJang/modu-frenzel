<script setup>
import {computed} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {format} from '../utils/format.js'
import PrepGuide from '../components/PrepGuide.vue'
import ContractionGuide from '../components/ContractionGuide.vue'
import {startTraining} from '../utils/training.js'
import {holdKind} from '../stores/ui.js'
import {rules,maxRecord,tableFor} from '../stores/breath.js'
import {buildSegments,plannedSeconds} from '../domain/breathEngine.js'
const route=useRoute(),router=useRouter(),go=p=>router.push(p)
const kind=computed(()=>route.params.kind||holdKind.value)
const table=computed(()=>kind.value==='prep'?null:tableFor(kind.value))
const total=computed(()=>kind.value==='prep'?rules.prep.seconds:table.value&&plannedSeconds(buildSegments(table.value,rules)))
const start=to=>{holdKind.value=kind.value;startTraining(router,to)}
</script>
<template><template v-if="kind==='prep'"><div class="card hero"><div class="eyebrow">숨은 참지 않아요</div><h2>{{rules.prep.title}}</h2><p>예상 소요 {{format(total)}}</p></div><div class="card row"><strong style="white-space:nowrap">이완 호흡</strong><span style="text-align:right">{{format(rules.prep.seconds)}}<br>{{rules.pace.inhaleSeconds}}초 들이쉬고 {{rules.pace.exhaleSeconds}}초 내쉬기</span></div><PrepGuide :hold="false"/><button class="btn primary" style="margin-top:10px" @click="start('/breath/live')">시작하기</button></template><template v-else-if="table"><div class="card hero"><div class="eyebrow">최대 기록 {{format(maxRecord.seconds)}} 기준 · {{table.edited?'직접 고침':'자동 생성'}}</div><h2>{{table.title}}</h2><p>예상 소요 {{format(total)}}</p></div><PrepGuide :open="false"/><ContractionGuide/><div v-for="(r,i) in table.rounds" :key="i" class="card row"><strong>{{i+1}}회차</strong><span>{{i?'쉬기 '+format(r.restSeconds):'준비 호흡 '+format(rules.phases.firstPrepSeconds)}}<br>참기 {{format(r.holdSeconds)}}</span></div><button class="btn" @click="go('/breath/edit/'+kind)">직접 고치기</button><button class="btn primary" style="margin-top:10px" @click="start('/breath/live')">이 표로 시작</button></template><template v-else><div class="card hero"><div class="eyebrow">최대 기록이 필요해요</div><h2>{{rules[kind]?.title||'숨참기 표'}}</h2><p>표는 최대 기록을 바탕으로 만들어요. 최대 기록이 {{format(rules.limits.minMaxSecondsForTables)}} 이상일 때 만들 수 있어요.</p></div><button class="btn primary" @click="go('/breath/max')">최대 기록 재기 · 직접 넣기</button></template></template>
