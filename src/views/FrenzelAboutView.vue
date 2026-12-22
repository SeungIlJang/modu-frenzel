<script setup>
// "What is Frenzel" in one screen, before the steps: the idea first, the parts and their names later.
import {useRouter} from 'vue-router'
import AnatomyDiagram from '../components/AnatomyDiagram.vue'
import FrenzelPump from '../components/FrenzelPump.vue'
import {data,progress} from '../stores/frenzel.js'
const router=useRouter(),go=p=>router.push(p)
const intro=data.intro
</script>
<template>
<section class="card hero"><div class="eyebrow">프렌젤, 한마디로</div><h2 class="lead">{{intro.lead}}</h2><p>{{intro.analogy}}</p></section>
<section class="card"><div class="eyebrow">이렇게 움직여요</div><FrenzelPump :parts="intro.parts"/></section>
<section class="card"><h3>{{intro.whyTitle}}</h3><ul class="why"><li v-for="(w,i) in intro.why" :key="i">{{w}}</li></ul></section>
<section class="card"><div class="eyebrow">실제 몸에서는</div><AnatomyDiagram scene="compare" :tongue="progress.tongue||'t'" fold-legend/></section>
<section class="card warning"><strong>{{data.safety[0]}}</strong><p>{{data.safety.slice(1).join(' ')}}</p></section>
<p class="muted">{{intro.note}}</p>
<button class="btn primary" @click="go('/frenzel/0')">0단계 시작하기</button>
<button class="btn ghost" style="margin-top:10px" @click="go('/frenzel')">단계 목록 보기</button>
<p class="muted" style="margin-top:16px">{{data.notice}}</p>
</template>
<style scoped>.lead{margin:6px 0 10px}.why{margin:0;padding-left:20px}.why li{margin:8px 0}</style>
