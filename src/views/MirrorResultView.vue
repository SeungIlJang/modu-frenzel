<script setup>
import {ref} from 'vue'
import {useRouter,onBeforeRouteLeave} from 'vue-router'
import mirror from '../data/mirror-hints.json' with {type:'json'}
import {clip,clearClip} from '../stores/mirror.js'
import {shareClip,downloadClip,clearClipCache} from '../services/camera.js'
const router=useRouter(),message=ref(''),busy=ref(false)
// Nothing is kept: leaving this screen drops the clip from memory and any shared copy from the cache.
onBeforeRouteLeave(()=>{clearClip();clearClipCache()})
async function share(){
  busy.value=true;message.value=''
  try{
    const r=await shareClip(clip.value.blob,clip.value.at)
    if(r==='unsupported'){downloadClip(clip.value.blob,clip.value.at);message.value='이 브라우저는 공유 창이 없어 파일로 내려받았어요.'}
    else if(r==='shared')message.value='공유 창을 닫았어요. 저장하거나 보낸 곳에만 남아요.'
  }catch{message.value='공유하지 못했어요. 다시 눌러 주세요.'}
  busy.value=false
}
</script>
<template>
<template v-if="clip">
<div class="card"><video class="clip" :src="clip.url" controls playsinline aria-label="방금 찍은 거울 영상"></video><p class="muted">{{clip.seconds}}초 · {{mirror.result.kept}}</p></div>
<button class="btn primary" :disabled="busy" @click="share">공유하거나 저장하기</button>
<p class="muted">{{mirror.result.share}}</p>
<p v-if="message" role="status">{{message}}</p>
<div class="grid2" style="margin-top:12px"><button class="btn" @click="router.push('/mirror')">다시 찍기</button><button class="btn" @click="router.push('/frenzel')">지우고 나가기</button></div>
</template>
<div v-else class="card"><p>남아 있는 영상이 없어요. 영상은 화면을 떠나면 지워져요.</p><button class="btn primary" @click="router.push('/mirror')">거울로 돌아가기</button></div>
<p class="muted" style="margin-top:16px">{{mirror.notice}}</p>
</template>
<style scoped>.clip{width:100%;max-height:60vh;border-radius:12px;background:#000;display:block;margin-bottom:8px}</style>
