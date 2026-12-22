<script setup>
import {useRouter} from 'vue-router'
const router=useRouter(),go=p=>router.push(p)
import safety from '../data/safety.json'
</script>
<template><div v-for="(item,i) in safety" :key="i" class="card warning"><strong>{{item}}</strong></div><button class="btn primary" @click="go('/settings')">돌아가기</button></template>
