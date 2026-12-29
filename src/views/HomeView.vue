<script setup>
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {db} from '../stores/db.js'
import {progress,repeatSetup,repeatRules} from '../stores/frenzel.js'
import {rules,keepSession} from '../stores/breath.js'
import {holdKind} from '../stores/ui.js'
import {frenzelTotal,activityDates,streak,currentMax} from '../domain/records.js'
import {countOn,planOf,planTotal} from '../domain/repeat.js'
import {createBreathEngine,buildSegments} from '../domain/breathEngine.js'
import {localDate} from '../utils/date.js'
import {format} from '../utils/format.js'
const router=useRouter(),go=p=>router.push(p)
const today=localDate()
const total=computed(()=>frenzelTotal(db))
const todayCount=computed(()=>countOn(db.frenzel.repeatLog,today))
const days=computed(()=>streak(activityDates(db),today))
const max=computed(()=>currentMax(db))
const active=computed(()=>db.breath.active)
function continueSession(){if(active.value.kind!=='max')holdKind.value=active.value.kind;go(active.value.kind==='max'?'/breath/max-live':'/breath/live')}
// Ends a session that was left unfinished when the app closed: it counts as stopped at the last saved moment.
function endSession(){const a=active.value;const e=createBreathEngine({kind:a.kind,segments:buildSegments(a.plan,rules),rules,restore:a.engine,now:()=>a.savedAt});e.stop();keepSession(e.result());db.breath.active=null}
import {update} from '../stores/update.js'
import {updateBanner} from '../domain/liveUpdate.js'
import {checkNow,applyNow} from '../services/liveUpdate.js'
const banner=computed(()=>updateBanner(update))
</script>
<template><div v-if="banner" class="card update" :class="banner.tone" role="status"><strong>{{banner.title}}</strong><p v-if="banner.detail">{{banner.detail}}</p><div v-if="banner.tone==='busy'" class="progress"><i :class="{moving:update.percent===null}" :style="{width:(update.percent??35)+'%'}"></i></div><button v-if="banner.action==='apply'" class="btn primary" @click="applyNow">지금 적용</button><button v-if="banner.action==='retry'" class="btn" @click="checkNow">다시 확인</button></div><div v-if="active" class="card warning"><strong>멈춘 숨참기가 있어요</strong><p>앱이 닫히기 전에 하던 {{active.title||'숨참기'}}예요. 이어 하면 회복 호흡부터 다시 시작해요.</p><div class="grid2"><button class="btn" @click="endSession">끝내기</button><button class="btn primary" @click="continueSession">이어 하기</button></div></div><div class="card hero"><div class="eyebrow">오늘 할 연습</div><h2>천천히, 몸의 감각부터</h2><p v-if="todayCount" class="muted">오늘 프렌젤 {{todayCount}}번 했어요</p><div class="grid2"><button class="btn" @click="go('/repeat')">프렌젤 {{planTotal(planOf(repeatSetup,repeatRules))}}번</button><button class="btn" @click="go('/breath/types')">숨참기 한 세트</button></div></div><div class="card"><div class="row"><h3>프렌젤 단계</h3><strong>{{progress.unlocked}} / 7</strong></div><div class="progress"><i :style="{width:(progress.unlocked/7*100)+'%'}"></i></div><button class="btn ghost" style="margin-top:12px" @click="go('/frenzel/'+progress.unlocked)">이어서 익히기</button></div><div class="grid2"><div class="card"><div class="eyebrow">누적 횟수</div><h2>{{total.toLocaleString()}}번</h2></div><div class="card"><div class="eyebrow">연속 일수</div><h2>{{days}}일</h2></div></div><div class="card"><div class="eyebrow">최대 기록</div><h2>{{max?format(max.seconds):'기록 없음'}}</h2></div><button class="btn ghost" @click="go('/guide')">사용법 보기</button><p v-if="update.name" class="muted" style="text-align:center;font-size:13px">버전 {{update.name}}<template v-if="update.status==='current'"> · 최신 버전이에요</template></p></template>
<style scoped>.update{border-color:var(--air)}.update p{margin:6px 0 12px}.update.problem{border-color:var(--warm)}.update.problem strong{color:var(--warm)}.update .progress i{transition:width .3s}.moving{animation:slide 1.4s ease-in-out infinite}@keyframes slide{0%{margin-left:0}50%{margin-left:65%}100%{margin-left:0}}</style>
