<script setup>
import {computed,ref} from 'vue'
import BarChart from '../components/BarChart.vue'
import LineChart from '../components/LineChart.vue'
import {db} from '../stores/db.js'
import {frenzelTotal,frenzelByDay,activityDates,calendarMonth,streak} from '../domain/records.js'
import {localDate,shortDate} from '../utils/date.js'
import {format} from '../utils/format.js'
const today=localDate()
const total=computed(()=>frenzelTotal(db))
const days=computed(()=>frenzelByDay(db.frenzel.repeatLog,today,14))
const holds=computed(()=>db.breath.maxRecords.map((r,i)=>({key:`${r.date}#${i}`,date:r.date,value:r.seconds,measured:r.measured})))
const dates=computed(()=>activityDates(db))
const [ty,tm]=today.split('-').map(Number)
const month=ref({y:ty,m:tm})
const weeks=computed(()=>calendarMonth(dates.value,month.value.y,month.value.m))
const practicedInMonth=computed(()=>weeks.value.flat().filter(c=>c?.practiced).map(c=>c.day))
function shift(n){const d=new Date(month.value.y,month.value.m-1+n,1);month.value={y:d.getFullYear(),m:d.getMonth()+1}}
const sessions=computed(()=>[...db.breath.sessions].reverse().slice(0,10))
const kindName={co2:'CO₂ 표',o2:'O₂ 표',prep:'준비 호흡',max:'최대 기록 재기'}
const showDays=ref(false)
</script>
<template><div class="card hero"><div class="eyebrow">프렌젤 누적</div><h2>{{total.toLocaleString()}}번</h2><p class="muted">연속 {{streak(dates,today)}}일 연습했어요</p></div><h2>날짜별 횟수</h2><div class="card"><p class="muted" style="margin-top:0">최근 14일 · 막대를 누르면 횟수가 보여요</p><BarChart :items="days.map(d=>({key:d.date,value:d.count}))" unit="번" :label="shortDate"/><button class="btn small ghost" style="margin-top:8px" @click="showDays=!showDays">{{showDays?'목록 닫기':'목록으로 보기'}}</button><template v-if="showDays"><div v-for="d in days.filter(d=>d.count).reverse()" :key="d.date" class="row" style="padding:6px 0"><span>{{shortDate(d.date)}}</span><strong>{{d.count}}번</strong></div><p v-if="!days.some(d=>d.count)" class="muted">최근 14일 동안 반복 연습 기록이 없어요.</p></template></div><h2>최대 기록 변화</h2><div v-if="holds.length" class="card"><LineChart :items="holds" :format="format" :label="k=>shortDate(k.split('#')[0])"/></div><div v-for="r in [...holds].reverse()" :key="r.key" class="card row"><span>{{shortDate(r.date)}}<small v-if="r.measured===false" class="muted"> · 직접 넣음</small></span><strong>{{format(r.value)}}</strong></div><div v-if="!holds.length" class="card muted">아직 최대 기록이 없어요.</div><h2>훈련 달력</h2><div class="card"><div class="row"><button class="btn small ghost" aria-label="이전 달" @click="shift(-1)">‹</button><strong>{{month.y}}년 {{month.m}}월</strong><button class="btn small ghost" aria-label="다음 달" @click="shift(1)">›</button></div><table class="calendar"><thead><tr><th v-for="d in ['일','월','화','수','목','금','토']" :key="d">{{d}}</th></tr></thead><tbody><tr v-for="(w,i) in weeks" :key="i"><td v-for="(c,j) in w" :key="j" :class="{practiced:c?.practiced,today:c?.date===today}" :aria-label="c?`${c.day}일${c.practiced?' 연습함':''}`:undefined">{{c?.day}}<span v-if="c?.practiced" class="mark" aria-hidden="true">●</span></td></tr></tbody></table><p class="muted">{{practicedInMonth.length?`${month.m}월 · ${practicedInMonth.join('일, ')}일에 연습했어요`:`${month.m}월에는 아직 연습 기록이 없어요`}}</p></div><h2>최근 숨참기 연습</h2><div v-for="(s,i) in sessions" :key="i" class="card row"><span>{{shortDate(s.date)}} · {{kindName[s.kind]}}</span><strong>{{s.kind==='prep'?'완료':s.kind==='max'?format(s.holds[0]?.heldSeconds||0):`${s.completedRounds}/${s.totalRounds}회차`}}</strong></div><div v-if="!sessions.length" class="card muted">아직 숨참기 연습 기록이 없어요.</div></template>
<style scoped>
.calendar{width:100%;border-collapse:collapse;text-align:center;margin-top:8px;font-variant-numeric:tabular-nums}.calendar th{font-size:12px;color:var(--muted);font-weight:600;padding:4px 0}.calendar td{height:40px;position:relative;font-size:14px;color:var(--muted)}.calendar td.practiced{color:var(--ink);font-weight:700}.calendar td.today{outline:1px solid var(--line);border-radius:10px}.calendar .mark{display:block;font-size:8px;line-height:1;color:var(--air)}
</style>
