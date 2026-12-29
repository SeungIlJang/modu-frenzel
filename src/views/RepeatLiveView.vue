<script setup>
import {computed,onMounted,onBeforeUnmount,ref} from 'vue'
import {useRouter} from 'vue-router'
import {App} from '@capacitor/app'
import DimOverlay from '../components/DimOverlay.vue'
import {repeatRules,repeatSetup,repeatLog,lastRepeat} from '../stores/frenzel.js'
import {createRepeatCounter,countOn,logEntry,planOf,planTotal,limitPlan,splitDone} from '../domain/repeat.js'
import {createGuide} from '../services/guide.js'
import {localDate} from '../utils/date.js'
const router=useRouter()
const s=repeatSetup,full=planOf(s,repeatRules),goal=planTotal(full)
const before=countOn(repeatLog.value,localDate())
// Stop at the daily rest point if this session would cross it (docs/TABLE_RULES.md, 반복 연습).
const stopAt=before<repeatRules.dailyRestAt?Math.min(goal,repeatRules.dailyRestAt-before):goal
const plan=limitPlan(full,stopAt)
const counter=createRepeatCounter({parts:plan,mode:s.mode})
const guide=createGuide()
const count=ref(0),status=ref('ready'),dim=ref(false),part=ref(0)
let timer=null,ended=false,lastTouch=Date.now()
function refresh(){count.value=counter.count();part.value=counter.part();status.value=counter.status();if(guide.mode==='dim'&&!dim.value&&status.value==='running'&&Date.now()-lastTouch>10000)dim.value=true;if(counter.goalReached())finish()}
function finish(leaving=false){if(ended)return;ended=true;counter.finish();clearInterval(timer);guide.end();const n=counter.count();/* one log line per tempo that was actually done */if(n>0)repeatLog.value=[...repeatLog.value,...splitDone(plan,n).map(p=>logEntry({count:p.count,posture:s.posture,tempo:p.tempo,mode:s.mode}))];lastRepeat.value={count:n,goal,stoppedForRest:stopAt<goal&&n>=stopAt};if(!leaving)router.replace('/repeat/result')}
function pause(){if(counter.pause()){guide.clear();refresh()}}
function resume(){if(counter.resume()){lastTouch=Date.now();guide.update(counter.schedule());refresh()}}
function tapScreen(){lastTouch=Date.now();if(dim.value){dim.value=false;return}if(counter.tap()){guide.cueNow('tick');refresh()}}
const onVisibility=()=>{if(document.visibilityState==='hidden'){if(guide.mode==='dim')pause()}else refresh()}
const subs=[]
onMounted(()=>{counter.start();guide.begin(counter.schedule(),{onInterrupt:()=>pause()});timer=setInterval(refresh,200);refresh();document.addEventListener('visibilitychange',onVisibility);if(guide.native)App.addListener('resume',refresh).then(h=>subs.push(h)).catch(()=>{})})
onBeforeUnmount(()=>{document.removeEventListener('visibilitychange',onVisibility);subs.forEach(h=>h.remove());finish(true)})
const now=computed(()=>plan[part.value]||plan[0]),next=computed(()=>plan[part.value+1])
const label0=t=>repeatRules.tempos[t].label
const orbitStyle=computed(()=>({animationDuration:now.value.seconds+'s',animationPlayState:status.value==='running'&&s.mode==='auto'?'running':'paused'}))
const label=computed(()=>status.value==='paused'?'잠시 쉼':s.mode==='auto'?'박자에 맞춰 한 번':'부드럽게')
</script>
<template><main class="session" @click="tapScreen"><div class="row" style="width:100%"><span class="eyebrow">프렌젤 반복 · {{repeatRules.postures[s.posture]}}</span><span class="pill">{{plan.length>1?`${part+1} / ${plan.length}구간 · `:''}}{{label0(now.tempo)}}</span></div><div class="orbit" :style="orbitStyle"><span>{{label}}</span></div><div class="big-number">{{count}}</div><p>{{s.mode==='auto'?`목표 ${stopAt}번 · 박자마다 한 번씩 해요`:'화면 어디든 눌러 한 번 세기'}}</p><p v-if="plan.length>1" class="muted">{{next?`다음 구간 · ${label0(next.tempo)} ${next.count}번`:'마지막 구간이에요'}}</p><div class="touch-area"><p>세게 하지 말고, 아프면 바로 멈추세요</p></div><div class="grid2" style="width:100%"><button class="btn" @click.stop="status==='paused'?resume():pause()">{{status==='paused'?'계속하기':'일시정지'}}</button><button class="btn primary" @click.stop="finish()">마치기</button></div><DimOverlay v-if="dim" :phase="label" :time="String(count)"/></main></template>
