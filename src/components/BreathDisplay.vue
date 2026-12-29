<script setup>
// Presentational only: shows the state it is given and reports gestures. No timing happens here.
// state: {title?, phase, remainingSeconds, round, totalRounds, next, contractions[], paused, holding, pace, hint, dim}
// A short tap while dimmed only wakes the screen (emits 'touch', no contraction).
import {ref,onBeforeUnmount} from 'vue'
import DimOverlay from './DimOverlay.vue'
import BreathOrbit from './BreathOrbit.vue'
import {paceLabel} from '../utils/breath.js'
const props=defineProps({state:{type:Object,required:true}})
const emit=defineEmits(['contraction','stop','pause','resume','touch','skip'])
const LONG_PRESS_MS=800
const pressing=ref(false)
let pressTimer=null,longFired=false,wasDim=false
function down(e){
  wasDim=!!props.state.dim
  emit('touch')
  if(e.target.closest('button'))return
  longFired=false;pressing.value=true
  pressTimer=setTimeout(()=>{longFired=true;pressing.value=false;emit('stop')},LONG_PRESS_MS)
}
function up(e){
  if(!pressing.value)return
  clearTimeout(pressTimer);pressing.value=false
  if(!longFired&&!wasDim&&!e.target.closest('button'))emit('contraction')
}
function cancel(){clearTimeout(pressTimer);pressing.value=false}
onBeforeUnmount(cancel)
const mmss=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`
</script>
<template><main class="session breath-hold" @pointerdown="down" @pointerup="up" @pointercancel="cancel" @pointerleave="cancel" @contextmenu.prevent><div class="row" style="width:100%"><span class="eyebrow">{{state.title||'숨참기'}} · {{state.round}} / {{state.totalRounds}}회차</span><span class="pill">{{state.paused?'멈춤':'진행 중'}}</span></div><BreathOrbit :label="state.paused?'멈춤':state.phase" :pace="state.pace"/><div class="big-number">{{mmss(state.remainingSeconds)}}</div><p>다음 구간 · {{state.next}}</p><div class="touch-area"><template v-if="state.paused"><strong>천천히 숨 쉬세요</strong><p>준비되면 이어 하거나 그만할 수 있어요</p></template><template v-else-if="state.holding"><strong>{{pressing?'계속 누르면 멈춰요':'화면을 눌러 수축 기록'}}</strong><p>수축 {{state.contractions.length}}번 표시했어요</p></template><template v-else><strong>{{pressing?'계속 누르면 멈춰요':state.hint||'천천히, 편하게 숨 쉬세요'}}</strong><p>참는 동안 화면을 누르면 수축을 기록해요</p></template></div><button v-if="state.skip" class="btn primary" @click="emit('skip')">{{state.skip}}</button><div class="grid2" :style="{width:'100%',marginTop:state.skip?'10px':'auto'}"><button class="btn ghost" @click="emit(state.paused?'resume':'pause')">{{state.paused?'이어 하기':'잠깐 멈춤'}}</button><button class="btn ghost" @click="emit('stop')">그만하기</button></div><span class="stop">화면을 길게 눌러도 언제든 멈출 수 있어요</span><DimOverlay v-if="state.dim" :phase="state.paused?'멈춤':state.pace?paceLabel(state.pace):state.phase" :time="mmss(state.remainingSeconds)"/></main></template>
