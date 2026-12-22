<script setup>
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {lastResult} from '../stores/breath.js'
import {db} from '../stores/db.js'
import {shortDate} from '../utils/date.js'
import {format} from '../utils/format.js'
const router=useRouter(),go=p=>router.push(p)
const r=computed(()=>lastResult.value)
// The same kind of session before this one, for a plain comparison (no records or rankings).
const prev=computed(()=>{if(!r.value)return null;const same=db.breath.sessions.filter(s=>s.kind===r.value.kind&&s.startedAt!==r.value.startedAt);return same.at(-1)||null})
const byRound=computed(()=>r.value?r.value.holds.map(h=>({...h,first:r.value.contractions.find(c=>c.round===h.round),count:r.value.contractions.filter(c=>c.round===h.round).length})):[])
</script>
<template><template v-if="r"><div class="card hero"><div class="eyebrow">이번 결과 · {{r.title}}</div><h2 v-if="r.kind==='prep'">준비 호흡 {{format(Math.round((r.endedAt-r.startedAt)/1000))}}</h2><h2 v-else>{{r.completedRounds}} / {{r.totalRounds}}회차까지</h2><p v-if="r.stoppedEarly">스스로 멈췄어요. 몸의 신호를 듣고 멈추는 것도 좋은 연습이에요.</p><p v-else>끝까지 마쳤어요. 오늘은 충분히 쉬어 주세요.</p><p v-if="r.kind!=='prep'">수축 표시 {{r.contractions.length}}번</p><p v-if="prev&&r.kind!=='prep'" class="muted">지난번({{shortDate(prev.date)}}) · {{prev.completedRounds}} / {{prev.totalRounds}}회차 · 수축 {{prev.contractions.length}}번</p></div><div v-if="r.kind!=='prep'" class="card"><h3>회차별 참은 시간과 첫 수축</h3><p v-if="!byRound.length">참기 전에 멈췄어요.</p><p v-for="h in byRound" :key="h.round">{{h.round}}회차 · {{format(h.heldSeconds)}} / {{format(h.plannedSeconds)}}<template v-if="h.first"> · 참은 지 {{format(h.first.elapsedSeconds)}}에 첫 수축({{h.count}}번)</template><template v-if="h.ended==='interrupted'"> · 끊겨서 멈춤</template></p></div></template><div v-else class="card"><p>보여 줄 결과가 없어요.</p></div><button class="btn primary" @click="go('/breath/types')">다른 연습 보기</button></template>
