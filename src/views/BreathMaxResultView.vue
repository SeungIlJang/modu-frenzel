<script setup>
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {lastResult,saveMax} from '../stores/breath.js'
import {format} from '../utils/format.js'
const router=useRouter(),go=p=>router.push(p)
const hold=computed(()=>lastResult.value?.kind==='max'?lastResult.value.holds[0]:null)
function save(){saveMax(hold.value.heldSeconds);go('/records')}
</script>
<template><template v-if="hold&&hold.heldSeconds>0"><div class="card hero"><div class="eyebrow">이번 기록</div><div class="big-number">{{format(hold.heldSeconds)}}</div><p v-if="hold.ended==='interrupted'">중간에 끊겨서 멈췄어요. 이 기록은 실제보다 짧을 수 있어요.</p><p>기록을 남길까요? 남기면 표가 이 기록으로 다시 만들어져요.</p></div><div class="grid2"><button class="btn" @click="go('/breath/types')">남기지 않기</button><button class="btn primary" @click="save">저장하기</button></div></template><template v-else><div class="card hero"><div class="eyebrow">이번 기록</div><p>참기 전에 멈췄어요. 언제든 다시 해 볼 수 있어요.</p></div><button class="btn primary" @click="go('/breath/types')">다른 연습 보기</button></template></template>
