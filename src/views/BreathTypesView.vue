<script setup>
import {useRouter} from 'vue-router'
const router=useRouter(),go=p=>router.push(p)
import {holdKind} from '../stores/ui.js'
</script>
<template><p class="muted">물 밖에서, 앉거나 누워서 진행해 주세요.</p><button v-for="o in [{id:'max',title:'최대 기록 재기',sub:'편안한 범위에서 멈추기'},{id:'co2',title:'CO₂ 표',sub:'쉬는 시간을 조금씩 줄이기'},{id:'o2',title:'O₂ 표',sub:'참는 시간을 조금씩 늘리기'},{id:'prep',title:'준비 호흡만',sub:'천천히 호흡 고르기'}]" :key="o.id" class="card row" style="width:100%;text-align:left;color:var(--ink)" @click="holdKind=o.id;go(o.id==='max'?'/breath/max':'/breath/table/'+o.id)"><span class="stage-dot">○</span><span style="flex:1"><strong>{{o.title}}</strong><br><small class="muted">{{o.sub}}</small></span><span>›</span></button></template>
