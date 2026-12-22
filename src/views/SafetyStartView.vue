<script setup>
import {useRoute,useRouter} from 'vue-router'
import {safetyAccepted} from '../stores/ui.js'
import {sessionScreenMode} from '../services/guide.js'
const route=useRoute(),router=useRouter()
const dim=sessionScreenMode()==='dim'
function continueTraining(){safetyAccepted.value=true;router.push(route.query.to||'/breath/types')}
</script>
<template><div class="card warning"><strong>훈련 전 안전 확인</strong><p>물 밖에서 앉거나 누워서 연습하세요. 숨을 참기 전 빠르게 몰아쉬지 마세요. 불편하거나 아프면 바로 멈추세요.</p></div><p class="muted">{{dim?'화면을 켠 채 어둡게 진행해요. 화면이 꺼지거나 다른 앱으로 가면 멈춰요.':'화면을 꺼도 안내가 이어져요.'}} 무음 모드에서도 안내 소리가 나요.</p><button class="btn primary" @click="continueTraining">확인하고 시작</button></template>
