<script setup>
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {startTraining} from '../utils/training.js'
import {data,repeatRules,repeatSetup,repeatLog} from '../stores/frenzel.js'
import {countOn,shouldRest} from '../domain/repeat.js'
import {localDate} from '../utils/date.js'
const router=useRouter(),start=to=>startTraining(router,to)
const today=computed(()=>countOn(repeatLog.value,localDate()))
</script>
<template><div class="card"><h3>오늘 목표 횟수</h3><div class="choice"><button v-for="n in repeatRules.goals" :key="n" class="btn" :class="{selected:repeatSetup.goal===n}" @click="repeatSetup.goal=n">{{n}}번</button></div></div><div class="card"><h3>박자</h3><div class="choice"><button v-for="(t,id) in repeatRules.tempos" :key="id" class="btn" :class="{selected:repeatSetup.tempo===id}" @click="repeatSetup.tempo=id">{{t.label}}</button></div><p class="muted">한 번에 {{repeatRules.tempos[repeatSetup.tempo].seconds}}초씩이에요.</p></div><div class="card"><h3>자세</h3><div class="choice"><button v-for="(label,id) in repeatRules.postures" :key="id" class="btn" :class="{selected:repeatSetup.posture===id}" @click="repeatSetup.posture=id">{{label}}</button></div></div><div class="card"><h3>세는 방식</h3><div class="choice"><button class="btn" :class="{selected:repeatSetup.mode==='auto'}" @click="repeatSetup.mode='auto'">박자에 맞춰 자동</button><button class="btn" :class="{selected:repeatSetup.mode==='tap'}" @click="repeatSetup.mode='tap'">내가 눌러 세기</button></div></div><div v-if="shouldRest(today,repeatRules)" class="card warning"><strong>오늘 {{today}}번 했어요</strong><p>충분히 했어요. 오늘은 쉬는 것을 권해요.</p></div><div class="card warning"><strong>{{data.safety[0]}}</strong><p>{{data.safety.slice(1).join(' ')}}</p></div><button class="btn primary" @click="start('/repeat/live')">연습 시작</button></template>
