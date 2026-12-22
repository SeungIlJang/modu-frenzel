<script setup>
import {computed} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import './stores/ui.js'
const route=useRoute(),router=useRouter(),go=p=>router.push(p)
const path=computed(()=>route.path)
const showTabs=computed(()=>!route.meta.session&&route.meta.tabs!==false)
</script>
<template>
<RouterView v-if="route.meta.session"/>
<main v-else class="shell"><header class="top"><div><div class="brand">모두의 프다-프렌젤연습</div><h1>{{route.meta.title}}</h1></div><button v-if="path==='/'" class="btn small ghost" aria-label="설정" @click="go('/settings')">⚙</button></header><RouterView/></main>
<nav v-if="showTabs" class="tabs" aria-label="주 메뉴"><a href="#/" :class="{active:path==='/'}">⌂<br>홈</a><a href="#/frenzel" :class="{active:path.startsWith('/frenzel')}">◎<br>프렌젤</a><a href="#/breath/types" :class="{active:path.startsWith('/breath')}">◌<br>숨참기</a><a href="#/records" :class="{active:path==='/records'}">▤<br>기록</a></nav>
</template>
