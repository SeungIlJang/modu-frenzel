<script setup>
import {computed,nextTick,ref,watch} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import AnatomyDiagram from '../components/AnatomyDiagram.vue'
import scenes from '../data/anatomy-scenes.json'
import {getSteps,getStep} from '../services/content.js'
import {data,progress} from '../stores/frenzel.js'
import {canFinish,finishStep,nextExplanation,isOpen,setTest,setTongue,stepState,TONGUES} from '../domain/frenzel.js'
import {localDate} from '../utils/date.js'
const route=useRoute(),router=useRouter(),go=p=>router.push(p),steps=getSteps()
const stepChecks=ref([]),sceneIndex=ref(0),explanation=ref(0),stillCount=ref(0)
const explanationCard=ref(null),sceneTabs=ref(null),pictureOpen=ref(true)
const activeStep=computed(()=>getStep(route.params.n)||steps[0])
const open=computed(()=>isOpen(progress.value,activeStep.value.number))
const ready=computed(()=>canFinish(progress.value,activeStep.value,stepChecks.value,data))
const scene=computed(()=>activeStep.value.scenes[sceneIndex.value])
// What still keeps "됐어요" off, so a greyed-out button is never a puzzle.
const missing=computed(()=>{
  const s=activeStep.value
  if(!open.value)return '앞 단계를 마치면 열려요. 미리 읽어 보는 것은 괜찮아요.'
  if(s.number===3&&!progress.value.tongue)return '편한 혀 위치를 하나 골라 주세요.'
  if(s.tests&&!s.tests.every(t=>progress.value.tests[t.id]))return '세 자세를 모두 표시하면 누를 수 있어요.'
  if(!s.checks.every((_,i)=>stepChecks.value[i]))return '"스스로 확인"을 모두 표시하면 누를 수 있어요.'
  return ''
})
watch(()=>route.path,()=>{stepChecks.value=[];sceneIndex.value=0;explanation.value=0;stillCount.value=0;pictureOpen.value=true})
watch(sceneIndex,()=>nextTick(()=>{const el=sceneTabs.value?.querySelector('.selected'),box=sceneTabs.value;if(el)box.scrollTo({left:el.offsetLeft-box.clientWidth/2+el.clientWidth/2,behavior:'smooth'})}))
// "아직이에요" sits far below the text it changes, so bring the change into view.
function reveal(el){el?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
function another(){explanation.value=nextExplanation(activeStep.value,explanation.value);stillCount.value++}
function notYet(){another();reveal(explanationCard.value)}
function done(){const r=finishStep(progress.value,activeStep.value,stepChecks.value,data,localDate());if(!r.next)return;progress.value=r.progress;go(r.next==='congrats'?'/frenzel/congrats':r.next==='list'?'/frenzel':'/frenzel/'+r.next)}
function showTest(t){sceneIndex.value=activeStep.value.scenes.indexOf(t.scene);pictureOpen.value=true}
</script>
<template>
<nav class="stepper" aria-label="단계 이동"><button v-for="s in steps" :key="s.number" :class="[stepState(progress,s.number),{here:s.number===activeStep.number}]" :aria-label="`${s.number}단계 ${s.title}`" :aria-current="s.number===activeStep.number?'step':undefined" @click="go('/frenzel/'+s.number)">{{s.number}}</button></nav>
<div class="eyebrow">{{activeStep.number}}단계 · {{activeStep.nick}}</div>
<h2 class="title">{{activeStep.title}}</h2>
<p>{{activeStep.goal}}</p>
<p v-if="!open" class="pill locked-note">미리보기 · 앞 단계를 마치면 열려요</p>

<!-- The picture stays at the top of the screen while the words scroll under it. -->
<div class="picture" :class="{closed:!pictureOpen}">
<div class="picture-bar"><div ref="sceneTabs" class="scene-tabs" role="tablist" aria-label="그림 고르기"><button v-for="(id,i) in activeStep.scenes" :key="id" role="tab" class="chip" :class="{selected:i===sceneIndex}" :aria-selected="i===sceneIndex" @click="sceneIndex=i;pictureOpen=true">{{scenes[id].title}}</button></div><button class="chip fold" :aria-expanded="pictureOpen" @click="pictureOpen=!pictureOpen">{{pictureOpen?'접기':'그림 보기'}}</button></div>
<AnatomyDiagram v-show="pictureOpen" :scene="scene" :tongue="progress.tongue||'t'" part="art"/>
</div>
<AnatomyDiagram class="picture-text" :scene="scene" :tongue="progress.tongue||'t'" part="text" fold-legend/>

<section class="card hero"><div class="eyebrow">쉽게 말하면</div><p class="easy">{{activeStep.easy}}</p><p class="why"><strong>왜 필요해요?</strong> {{activeStep.why}}</p><button v-if="activeStep.number===0" class="btn small ghost" @click="go('/frenzel/about')">프렌젤 한눈에 보기</button></section>

<section class="card"><div class="eyebrow">따라 하기</div><ol class="how"><li v-for="(h,i) in activeStep.how" :key="i"><span class="num">{{i+1}}</span><span>{{h}}</span></li></ol>
<div class="feel"><strong>{{activeStep.feelTitle||'이런 느낌이면 맞아요'}}</strong><ul><li v-for="(f,i) in activeStep.feel" :key="i">{{f}}</li></ul></div>
<p class="wrong"><strong>주의</strong> {{activeStep.wrong}}</p></section>

<section v-if="activeStep.number===3" class="card"><h3>편한 혀 위치</h3><div class="choice"><button v-for="t in TONGUES" :key="t" class="btn" :class="{selected:progress.tongue===t}" :aria-pressed="progress.tongue===t" @click="progress=setTongue(progress,t)">{{data.locks[t].label}}</button></div><p v-if="progress.tongue">{{data.locks[progress.tongue].text}}</p><p v-else class="muted">하나를 고르면 다음 단계 그림이 그 위치로 바뀌어요.</p></section>

<section v-if="activeStep.tests" class="card"><h3>세 자세 통과 표시</h3><p class="muted">스스로 됐다고 느낀 자세만 표시해요.</p><div v-for="t in activeStep.tests" :key="t.id" class="check"><input :checked="progress.tests[t.id]" type="checkbox" :aria-label="t.label" @change="progress=setTest(progress,t.id,$event.target.checked)"><span><strong>{{t.label}}</strong><br>{{t.text}}<br><button class="btn small ghost" style="margin-top:6px" @click="showTest(t)">그림 보기</button></span></div></section>

<section ref="explanationCard" class="card reveal"><div class="eyebrow">잘 안 되면 · 설명 {{explanation+1}} / {{activeStep.explanations.length}}</div><p>{{activeStep.explanations[explanation]}}</p><p v-if="stillCount>=activeStep.explanations.length" class="muted">설명을 모두 봤어요. 오늘은 여기까지 하고 쉬어도 괜찮아요. 앞 단계로 돌아가거나 강사에게 물어보는 것도 좋아요.</p><button class="btn small ghost" @click="another">다른 설명 보기</button></section>

<section v-if="activeStep.checks.length" class="card"><h3>스스로 확인</h3><label v-for="(c,i) in activeStep.checks" :key="i" class="check"><input v-model="stepChecks[i]" type="checkbox"><span>{{c}}</span></label></section>

<section class="card warning"><strong>{{data.safety[0]}}</strong><p>{{data.safety.slice(1).join(' ')}}</p></section>
<p v-if="missing" class="muted">{{missing}}</p>
<div class="grid2"><button class="btn" @click="notYet">아직이에요</button><button class="btn primary" :disabled="!ready" @click="done">됐어요</button></div>
<p class="muted" style="margin-top:16px">{{data.notice}}</p>
</template>
<style scoped>
.stepper{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin:-6px 0 16px}
.stepper button{height:36px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--muted);font-weight:700;padding:0}
.stepper .done{background:var(--surface-2);color:var(--air)}
.stepper .now{border-color:var(--air);color:var(--air)}
.stepper .here{background:var(--air);border-color:var(--air);color:var(--bg)}
.title{margin:2px 0 6px;font-size:24px}
.locked-note{display:inline-block;margin:0 0 4px}
.easy{font-size:17px;margin:8px 0 12px}
.why{margin:0 0 4px;color:var(--muted)}.why strong{color:var(--ink)}
.hero .btn{margin-top:10px}
.picture{position:sticky;top:0;z-index:5;margin:0 -18px;padding:calc(env(safe-area-inset-top) + 8px) 18px 10px;background:var(--bg);border-bottom:1px solid var(--line);--anatomy-max:min(36dvh,300px)}
.picture.closed{padding-bottom:8px}
.picture-bar{display:flex;gap:8px;align-items:center;margin-bottom:8px}
.picture.closed .picture-bar{margin-bottom:0}
.picture-text{margin:10px 0 4px}
.fold{color:var(--ink)}
.scene-tabs{flex:1;min-width:0;display:flex;gap:8px;overflow-x:auto;padding:2px 0;scrollbar-width:none;position:relative}
.scene-tabs::-webkit-scrollbar{display:none}
.chip{flex:none;min-height:40px;padding:6px 14px;border-radius:100px;border:1px solid var(--line);background:transparent;color:var(--muted);font-weight:700;font-size:var(--font-small)}
.chip.selected{border-color:var(--air);color:var(--air);box-shadow:inset 0 0 0 1px var(--air)}
.how{list-style:none;margin:10px 0 16px;padding:0;display:grid;gap:12px}
.how li{display:flex;gap:12px;align-items:flex-start}
.num{display:inline-grid;place-items:center;flex:none;width:26px;height:26px;border-radius:50%;background:var(--air);color:var(--bg);font-weight:700;font-size:14px}
.feel{border-top:1px solid var(--line);padding-top:14px}
.feel ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}
.feel li{padding-left:24px;position:relative}
.feel li::before{content:'✓';position:absolute;left:2px;color:var(--air);font-weight:700}
.wrong{margin:14px 0 0;color:var(--muted)}.wrong strong{color:var(--warm);margin-right:4px}
</style>
