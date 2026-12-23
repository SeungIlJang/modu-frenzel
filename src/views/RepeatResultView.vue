<script setup>
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {data,repeatRules,repeatLog,lastRepeat} from '../stores/frenzel.js'
import {countOn,totalCount,shouldRest} from '../domain/repeat.js'
import {localDate} from '../utils/date.js'
const router=useRouter(),go=p=>router.push(p)
const date=localDate()
const today=computed(()=>countOn(repeatLog.value,date))
const total=computed(()=>totalCount(repeatLog.value))
const todays=computed(()=>repeatLog.value.filter(e=>e.date===date))
</script>
<template><div class="card hero"><div class="eyebrow">오늘의 반복</div><div class="big-number">{{today}}</div><p v-if="lastRepeat">이번에 {{lastRepeat.count}}번{{lastRepeat.stoppedForRest?` · 오늘 ${repeatRules.dailyRestAt}번이 되어 멈췄어요`:''}}</p><p>누적 {{total.toLocaleString()}}번 · {{(repeatRules.lifetimeGoal/10000)}}만 번을 향해</p><div class="progress"><i :style="{width:Math.min(100,total/repeatRules.lifetimeGoal*100)+'%'}"></i></div></div><div v-if="shouldRest(today,repeatRules)" class="card warning"><strong>오늘은 {{today}}번 했어요. 충분해요.</strong><p>오늘은 쉬고 내일 이어 가요.</p></div><div v-if="todays.length" class="card"><h3>오늘 한 자세</h3><p v-for="(e,i) in todays" :key="i">{{repeatRules.postures[e.posture]}} · {{repeatRules.tempos[e.tempo]?.label}} · {{e.count}}번</p></div><div class="card warning"><strong>목이나 귀가 아프면 쉬어 주세요.</strong><p>{{data.safety[2]}}</p></div><button class="btn primary" @click="go('/')">홈으로</button></template>
