<script setup>
import {computed,ref} from 'vue'
import {useRouter} from 'vue-router'
import {startTraining} from '../utils/training.js'
import {rules,saveMax,measuredToday} from '../stores/breath.js'
import {parseKnownRecord} from '../domain/tables.js'
import {format} from '../utils/format.js'
import PrepGuide from '../components/PrepGuide.vue'
const router=useRouter(),start=to=>startTraining(router,to)
const today=computed(()=>measuredToday())
const min=ref(''),sec=ref('')
const known=computed(()=>parseKnownRecord((Number(min.value)||0)*60+(Number(sec.value)||0),rules))
function saveKnown(){if(!known.value)return;saveMax(known.value,{measured:false});router.push('/breath/types')}
</script>
<template><div class="card"><h2>최대 기록 재기</h2><p>빠르게 몰아쉬지 말고 평소처럼 숨을 고르세요. 편안한 범위에서 멈춥니다.</p><p class="muted">준비 호흡 {{format(rules.max.prepSeconds)}}(이완 호흡 {{format(rules.phases.firstRelaxSeconds)}} + 최종 호흡 {{format(rules.phases.firstFinalSeconds)}}) 뒤에 참기가 시작돼요. 이완완료, 준비완료 버튼으로 일찍 넘어갈 수 있어요. 하루에 여러 번 재지 마세요.</p></div><div v-if="today" class="card warning"><strong>오늘은 이미 쟀어요</strong><p>내일 다시 재는 것을 권해요.</p></div><PrepGuide/><button class="btn primary" @click="start('/breath/max-live')">시작하기</button><div class="card"><h3>이미 아는 기록이 있나요?</h3><p class="muted">최근에 물 밖에서 잰 기록을 넣으면 그 기록으로 표를 만들어요.</p><div class="row"><input v-model="min" type="number" inputmode="numeric" min="0" max="15" aria-label="분" style="width:70px"><span>분</span><input v-model="sec" type="number" inputmode="numeric" min="0" max="59" aria-label="초" style="width:70px"><span>초</span><button class="btn small" :disabled="!known" @click="saveKnown">넣기</button></div></div></template>
