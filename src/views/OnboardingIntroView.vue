<script setup>
import {useRouter} from 'vue-router'
const router=useRouter(),go=p=>router.push(p)
</script>
<template><div class="card hero"><div class="eyebrow">집에서 천천히</div><h2>보이지 않는 움직임을<br>그림으로 익혀요</h2><p>프렌젤과 숨참기의 기초를 물 밖에서 차분히 연습합니다.</p></div><button class="btn primary" @click="go('/onboarding/safety')">시작하기</button></template>
