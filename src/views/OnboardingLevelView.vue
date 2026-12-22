<script setup>
import {ref} from 'vue'
import {useRouter} from 'vue-router'
import {data,progress} from '../stores/frenzel.js'
import {applyLevel,startStep} from '../domain/frenzel.js'
import {db} from '../stores/db.js'
const router=useRouter(),go=p=>router.push(p)
const level=ref(progress.value.level)
const options=Object.entries(data.levels).map(([id,l])=>({id,title:l.title}))
function begin(){progress.value=applyLevel(progress.value,level.value,data);db.onboarded=true;go(level.value==='first'?'/frenzel/about':'/frenzel/'+startStep(level.value,data))}
</script>
<template><p class="muted">지금과 가장 가까운 상태를 골라 주세요. 언제든 다시 시작할 수 있어요.</p><div class="stack"><button v-for="o in options" :key="o.id" class="btn" :class="{selected:level===o.id}" :aria-pressed="level===o.id" @click="level=o.id">{{o.title}}</button></div><button class="btn primary" style="margin-top:24px" @click="begin">연습 시작</button></template>
