<script setup>
import {useRouter} from 'vue-router'
const router=useRouter(),go=p=>router.push(p)
</script>
<template><div class="card"><h2>화면을 찾을 수 없어요</h2><p>다시 홈에서 시작해 주세요.</p></div><button class="btn primary" @click="go('/')">홈으로</button></template>
