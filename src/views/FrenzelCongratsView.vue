<script setup>
import {useRouter} from 'vue-router'
import {data} from '../stores/frenzel.js'
const router=useRouter(),go=p=>router.push(p)
</script>
<template><div class="card hero"><div class="eyebrow">확인 시험 통과</div><h2>차분하게 해냈어요</h2><p>세 자세에서 모두 됐다고 스스로 확인했어요. 물에서는 다시 연습이 필요합니다. 실제 잠수에서는 강사의 안내를 따르세요.</p></div><div class="card"><p>이제 7단계 다지기와 반복 연습으로 작은 움직임에 익숙해져 보세요.</p><p class="muted">{{data.notice}}</p></div><div class="grid2"><button class="btn" @click="go('/frenzel')">단계 목록으로</button><button class="btn primary" @click="go('/frenzel/7')">다지기로</button></div></template>
