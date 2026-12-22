<script setup>
// Development only (not registered in production builds): every scene, plus per-part state switches.
import {computed,reactive,ref,watch} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import AnatomyDiagram from '../components/AnatomyDiagram.vue'
import anatomyScenes from '../data/anatomy-scenes.json'
import {STATE_VALUES,resolveScene} from '../utils/anatomy.js'
import {selectedAnatomyScene,theme} from '../stores/ui.js'
const route=useRoute(),router=useRouter()
const anatomySceneKeys=Object.keys(anatomyScenes)
const tongue=ref(route.query.tongue||'t')
const overrides=reactive({})
if(route.query.scene&&anatomyScenes[route.query.scene])selectedAnatomyScene.value=route.query.scene
watch(selectedAnatomyScene,v=>{for(const k of Object.keys(overrides))delete overrides[k];router.replace({query:{...route.query,scene:v}})})
const base=computed(()=>resolveScene(anatomyScenes[selectedAnatomyScene.value],{tongue:tongue.value}))
const isSection=computed(()=>base.value.figure==='section')
function setPart(key,value){if(value===base.value[key])delete overrides[key];else overrides[key]=value}
</script>
<template><p class="muted">개발용 · 장면과 부위별 상태를 한 곳에서 확인합니다. 배포 빌드에는 들어가지 않습니다.</p>
<div class="card"><AnatomyDiagram :scene="selectedAnatomyScene" :tongue="tongue" :overrides="{...overrides}"/></div>
<div class="card"><h3>장면</h3><div class="choice scenes"><button v-for="key in anatomySceneKeys" :key="key" class="btn" :class="{selected:selectedAnatomyScene===key}" @click="selectedAnatomyScene=key">{{anatomyScenes[key].title}}</button></div></div>
<div class="card"><h3>고른 혀 위치(“고른 위치” 장면용)</h3><div class="choice"><button v-for="t in ['t','k','back']" :key="t" class="btn" :class="{selected:tongue===t}" @click="tongue=t">{{t}}</button></div></div>
<div v-if="isSection" class="card"><h3>부위별 상태</h3>
 <div v-for="(values,key) in STATE_VALUES" :key="key" class="part-row"><strong>{{key}}</strong><div class="choice"><button v-for="v in values" :key="v" class="btn small" :class="{selected:(overrides[key]??base[key])===v}" @click="setPart(key,v)">{{v}}</button></div></div>
</div>
<div class="card"><h3>화면 모드</h3><div class="choice"><button class="btn" :class="{selected:theme==='dark'}" @click="theme='dark'">어둡게</button><button class="btn" :class="{selected:theme==='light'}" @click="theme='light'">밝게</button></div></div>
</template>
<style scoped>.scenes .btn{flex:0 0 auto;width:auto;min-height:40px;padding:6px 12px;white-space:nowrap}.part-row{padding:8px 0;border-bottom:1px solid var(--line)}.part-row .btn{min-height:40px;padding:6px 10px}</style>
