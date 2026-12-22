<script setup>
import {ref,computed,nextTick,onBeforeUnmount,onMounted} from 'vue'
import {useRouter} from 'vue-router'
import {App} from '@capacitor/app'
import {Capacitor} from '@capacitor/core'
import mirror from '../data/mirror-hints.json' with {type:'json'}
import {MAX_CLIP_SECONDS,cameraProblem,secondsLeft} from '../domain/mirror.js'
import {openCamera,stopCamera,startRecording,recordingSupported} from '../services/camera.js'
import {setClip} from '../stores/mirror.js'
const router=useRouter()
// intro → starting → live; off = camera turned off because the app was hidden; problem = denied/unavailable/busy
const state=ref('intro'),problem=ref(''),video=ref(null),hint=ref(mirror.hints[0].id),left=ref(MAX_CLIP_SECONDS)
let stream=null,rec=null,startedAt=0,timer=null,subs=[]
const current=computed(()=>mirror.hints.find(h=>h.id===hint.value))
const recording=ref(false)
async function start(){
  state.value='starting'
  try{
    stream=await openCamera()
    state.value='live'
    await nextTick()
    if(video.value){video.value.srcObject=stream;await video.value.play().catch(()=>{})}
  }catch(e){problem.value=cameraProblem(e);state.value='problem';stopCamera(stream);stream=null}
}
function turnOff(next='off'){
  clearInterval(timer)
  stopCamera(stream);stream=null
  if(video.value)video.value.srcObject=null
  if(state.value==='live'||state.value==='starting')state.value=next
}
function record(){
  if(!stream||recording.value)return
  rec=startRecording(stream);startedAt=Date.now();recording.value=true;left.value=MAX_CLIP_SECONDS
  timer=setInterval(()=>{left.value=secondsLeft(startedAt,Date.now());if(left.value<=0)finish()},250)
}
async function finish(){
  if(!rec)return
  clearInterval(timer)
  const r=rec;rec=null;recording.value=false
  const seconds=Math.min(MAX_CLIP_SECONDS,Math.max(1,Math.floor((Date.now()-startedAt)/1000)))
  const blob=await r.stop()
  turnOff()
  if(blob.size){setClip(blob,seconds);router.push('/mirror/result')}
}
// The camera never stays on in the background: hidden → stop (a clip being recorded is kept).
function onHidden(){if(rec)finish();else turnOff()}
const onVisibility=()=>{if(document.visibilityState==='hidden')onHidden()}
onMounted(()=>{
  document.addEventListener('visibilitychange',onVisibility)
  if(Capacitor.isNativePlatform())App.addListener('appStateChange',s=>{if(!s.isActive)onHidden()}).then(h=>subs.push(h)).catch(()=>{})
})
onBeforeUnmount(()=>{document.removeEventListener('visibilitychange',onVisibility);subs.forEach(h=>h.remove());if(rec){rec.stop();rec=null}turnOff()})
const canRecord=recordingSupported()
const mmss=s=>`0:${String(s).padStart(2,'0')}`
</script>
<template>
<div v-if="state==='intro'||state==='starting'" class="card"><h3>{{mirror.permission.title}}</h3><p>{{mirror.permission.body}}</p><button class="btn primary" :disabled="state==='starting'" @click="start">카메라 켜기</button></div>
<div v-else-if="state==='problem'" class="card warning" role="alert"><strong>카메라를 쓸 수 없어요</strong><p>{{mirror.permission[problem]}}</p><div class="grid2"><button class="btn" @click="router.push('/frenzel')">프렌젤로 돌아가기</button><button class="btn primary" @click="start">다시 시도</button></div></div>
<div v-else-if="state==='off'" class="card"><strong>카메라를 껐어요</strong><p class="muted">앱을 벗어나면 카메라는 바로 꺼져요.</p><button class="btn primary" @click="start">카메라 다시 켜기</button></div>
<div v-if="state==='live'" class="mirror-frame"><video ref="video" class="mirror-video" autoplay muted playsinline aria-label="전면 카메라 거울"></video><p class="mirror-look">{{current.look}}</p><span v-if="recording" class="mirror-rec" role="status">● 녹화 중 · {{mmss(left)}} 남음</span></div>
<h2>지금 볼 곳</h2>
<div class="grid2 hint-grid" role="group" aria-label="지금 볼 곳"><button v-for="h in mirror.hints" :key="h.id" class="btn" :class="{selected:hint===h.id}" :aria-pressed="hint===h.id" @click="hint=h.id">{{h.label}}</button></div>
<div class="card" style="margin-top:12px"><p><strong>{{current.look}}</strong></p><p class="muted">{{current.why}}</p></div>
<template v-if="state==='live'">
<button v-if="!recording" class="btn primary" :disabled="!canRecord" @click="record">짧은 영상 찍기 (최대 {{MAX_CLIP_SECONDS}}초)</button>
<button v-else class="btn primary" @click="finish">녹화 끝내기</button>
<p v-if="!canRecord" class="muted">이 기기에서는 영상을 찍을 수 없어요. 거울로만 볼 수 있어요.</p>
</template>
<p class="muted" style="margin-top:16px">{{mirror.notice}}</p>
</template>
<style scoped>
.mirror-frame{position:relative;border-radius:18px;overflow:hidden;background:#000;aspect-ratio:3/4;margin-bottom:16px}
.mirror-video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1);display:block}
.mirror-look{position:absolute;left:10px;right:10px;bottom:10px;margin:0;padding:8px 10px;border-radius:12px;background:rgba(0,0,0,.6);color:#fff;font-size:var(--font-small)}
.mirror-rec{position:absolute;top:10px;left:10px;padding:4px 10px;border-radius:100px;background:rgba(0,0,0,.6);color:#fff;font-size:var(--font-small)}
.hint-grid .selected{border-color:var(--air);color:var(--air)}
</style>
