<script setup>
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {getSteps} from '../services/content.js'
import {progress} from '../stores/frenzel.js'
import {stepState} from '../domain/frenzel.js'
const router=useRouter(),go=p=>router.push(p)
const steps=getSteps()
const label={done:'마친 단계',now:'지금 단계',locked:'미리보기 · 잠김'}
const rows=computed(()=>steps.map(s=>({...s,state:stepState(progress.value,s.number)})))
const doneCount=computed(()=>rows.value.filter(r=>r.state==='done').length)
const current=computed(()=>rows.value.find(r=>r.state==='now')||rows.value.at(-1))
</script>
<template>
<button class="card hero about" @click="go('/frenzel/about')"><span><span class="eyebrow">처음이라면 여기부터</span><br><strong>프렌젤 한눈에 보기</strong><br><small class="muted">주사기에 빗댄 1분 설명</small></span><span aria-hidden="true">›</span></button>
<div class="card"><div class="row"><strong>{{steps.length}}단계 중 {{doneCount}}단계 마침</strong><button class="btn small primary" @click="go('/frenzel/'+current.number)">{{current.number}}단계 이어 하기</button></div><div class="progress" style="margin-top:12px"><i :style="{width:doneCount/steps.length*100+'%'}"></i></div></div>
<p class="muted">한 동작씩 익혀요. 잠긴 단계도 미리 볼 수 있습니다.</p>
<button v-for="step in rows" :key="step.number" class="card row step" :class="step.state" @click="go('/frenzel/'+step.number)"><span class="stage-dot">{{step.state==='done'?'✓':step.number}}</span><span style="flex:1"><strong>{{step.title}}</strong><br><small class="muted">{{step.nick}} · {{label[step.state]}}</small></span><span aria-hidden="true">›</span></button>
<button class="btn ghost" @click="go('/mirror')">거울로 확인하기</button>
</template>
<style scoped>
.about,.step{width:100%;color:var(--ink);text-align:left}
.about{display:flex;justify-content:space-between;align-items:center;gap:12px}
.step.now{border-color:var(--air)}.step.now .stage-dot{background:var(--air);color:var(--bg)}
.step.locked strong{color:var(--muted)}
</style>
