<script setup>
// How to breathe before a hold. Shown before every session that has a prep phase.
// hold: the first prep before a hold is two stages (relax, then final breaths), each with a button to move on early.
// Without a hold ("준비 호흡만") there is only the easy slow breathing.
import {computed} from 'vue'
import {rules} from '../stores/breath.js'
import {format} from '../utils/format.js'
defineProps({hold:{type:Boolean,default:true},open:{type:Boolean,default:true}})
const p=rules.phases
const finalCount=computed(()=>Math.round(p.firstFinalSeconds/(p.finalPace.inhaleSeconds+p.finalPace.exhaleSeconds)))
</script>
<template><details class="card prep-guide" :open="open"><summary><h3>준비 호흡 방법</h3><small v-if="hold" class="muted"> · 모두 {{format(p.firstPrepSeconds)}}</small></summary>
<p class="lead">앉거나 누워서 어깨, 턱, 배의 힘을 빼고 시작해요.</p>
<template v-if="hold">
<section class="stage"><div class="stage-head"><span class="stage-dot">1</span><strong>이완 호흡</strong><span class="time">{{format(p.firstRelaxSeconds)}}</span></div><ul><li>{{rules.pace.inhaleSeconds}}초 들이쉬고 {{rules.pace.exhaleSeconds}}초 천천히 내쉬어요.</li><li>깊게 채우지 말고 평소만큼만 쉬어요. 몸이 가라앉는 느낌이면 돼요.</li><li>충분히 이완됐으면 <strong>이완완료</strong>를 눌러 최종 호흡으로 넘어가요.</li></ul></section>
<section class="stage"><div class="stage-head"><span class="stage-dot">2</span><strong>최종 호흡</strong><span class="time">{{format(p.firstFinalSeconds)}}</span></div><ul><li>깊게 내쉬고, 깊게 들이쉬어요. {{p.finalPace.exhaleSeconds}}초씩 천천히 {{finalCount}}번이에요.</li><li>마지막은 들이쉬기로 끝나고, 바로 참기가 시작돼요.</li><li>준비가 됐으면 <strong>준비완료</strong>를 눌러 그 자리에서 참기를 시작해요. 들이쉰 뒤에 누르세요.</li></ul></section>
<ul class="notes"><li>버튼을 누르지 않아도 시간이 되면 다음으로 넘어가요.</li><li>원이 커지면 들이쉬고 작아지면 내쉬어요. 음성도 같이 알려 줘요.</li><li>표에서는 1회차 앞에서만 이렇게 해요. 2회차부터는 쉬는 시간 끝의 준비 호흡 {{p.prepSeconds}}초예요.</li></ul>
</template>
<ol v-else><li>{{rules.pace.inhaleSeconds}}초 동안 들이쉬고 {{rules.pace.exhaleSeconds}}초 동안 천천히 내쉬어요. 깊게 채우지 말고 평소만큼만 쉬세요.</li><li>원이 커지면 들이쉬고 작아지면 내쉬어요. 박자가 답답하면 평소대로 쉬어도 돼요.</li></ol>
<p class="caution"><strong>빠르게, 크게 여러 번 몰아쉬지 마세요.</strong> 숨이 덜 차게 느껴질 뿐이고, 신호 없이 정신을 잃을 수 있어 위험해요.<template v-if="hold"> 최종 호흡도 깊게 하되 천천히 해요.</template> 어지럽거나 손끝이 저리면 멈추고 평소대로 숨 쉬세요.</p></details></template>
<style scoped>summary{cursor:pointer;min-height:32px}summary h3{display:inline;margin:0}.lead{margin:12px 0 4px}ol,ul{margin:8px 0;padding-left:22px}li{margin:6px 0}.stage{border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:10px 0}.stage-head{display:flex;align-items:center;gap:10px}.stage-head .time{margin-left:auto;color:var(--air);font-weight:700;font-variant-numeric:tabular-nums}.stage ul{margin-bottom:0}.notes{color:var(--muted);list-style:'· ';padding-left:14px}.caution{color:var(--muted);margin-bottom:0}.caution strong{color:var(--warm)}</style>
