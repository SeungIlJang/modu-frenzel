<script setup>
import {computed,onMounted,onBeforeUnmount} from 'vue'
import DimOverlay from '../components/DimOverlay.vue'
import {useRouter} from 'vue-router'
import {hideTime} from '../stores/ui.js'
import {rules,lastResult,keepSession} from '../stores/breath.js'
import {db} from '../stores/db.js'
import {useBreathSession} from '../composables/useBreathSession.js'
import {PHASE_LABEL,FINAL_LABEL,RELAX_LABEL,paceLabel,paceOf,prepHint,skipLabel} from '../utils/breath.js'
import BreathOrbit from '../components/BreathOrbit.vue'
const router=useRouter()
const saved=db.breath.active?.kind==='max'?db.breath.active:null
const persist=state=>{db.breath.active=state&&{kind:'max',plan:{kind:'max'},title:rules.max.title,...state}}
const session=useBreathSession({kind:'max'},rules,{persist,restore:saved,onEnd(result,{leaving}){lastResult.value=result;keepSession(result);if(!leaving)router.replace('/breath/max-result')}})
const s=computed(()=>session.snap.value)
const seconds=computed(()=>s.value.remainingMs===null?Math.floor(s.value.elapsedMs/1000):Math.ceil(s.value.remainingMs/1000))
const mmss=n=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`
const paused=computed(()=>s.value.status==='paused')
const holding=computed(()=>s.value.phase==='hold'&&!paused.value)
const pace=computed(()=>paceOf(s.value))
const skip=computed(()=>skipLabel(s.value))
const phaseLabel=computed(()=>s.value.style==='final'?FINAL_LABEL:s.value.style==='relax'?RELAX_LABEL:PHASE_LABEL[s.value.phase]||'마침')
const hint={hold:'편안한 범위에서 멈춰 주세요',recovery:'크고 천천히 숨 쉬세요'}
// The first touch on a dimmed screen only wakes it. Holding a finger down for 0.8 s stops, as on the table screen.
let woke=false,pressTimer=null
function down(e){woke=session.touch();if(e.target.closest('button'))return;clearTimeout(pressTimer);pressTimer=setTimeout(()=>{woke=true;session.stop()},800)}
function up(){clearTimeout(pressTimer)}
onBeforeUnmount(up)
function toggleTime(){if(woke){woke=false;return}if(holding.value)hideTime.value=!hideTime.value}
function main(){if(paused.value)session.resume();else if(holding.value)session.endHold();else session.stop()}
onMounted(()=>session.start())
</script>
<template><main class="session breath-hold" @pointerdown="down" @pointerup="up" @pointercancel="up" @pointerleave="up" @contextmenu.prevent @click="toggleTime"><div class="eyebrow">최대 기록 재기</div><BreathOrbit :label="paused?'멈춤':phaseLabel" :pace="pace"/><div class="big-number">{{holding&&hideTime?'—:—':mmss(seconds)}}</div><p>{{holding?'화면을 눌러 시간 숨기기 / 보이기':s.phase==='hold'?'참기를 마쳤어요':'남은 시간'}}</p><div class="touch-area"><p>{{paused?'천천히 숨 쉬세요. 준비되면 이어 하세요':s.phase==='prep'?prepHint(s):hint[s.phase]}}</p></div><button v-if="skip" class="btn primary" @click.stop="session.skip()">{{skip}}</button><button class="btn" :class="{primary:!skip}" :style="skip?{marginTop:'10px'}:null" @click.stop="main">{{paused?'이어 하기':holding?'끝내기':s.phase==='recovery'?'결과 보기':'그만하기'}}</button><button v-if="paused" class="stop" style="background:none;border:0" @click.stop="session.stop()">그만하기</button><DimOverlay v-if="session.dim.value" :phase="paused?'멈춤':pace?paceLabel(pace):phaseLabel" :time="holding&&hideTime?'—:—':mmss(seconds)"/></main></template>
