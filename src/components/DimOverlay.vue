<script setup>
// Dark cover for the keep-awake ("dim") mode: the screen stays on but shows only faint text, to save power and
// keep the room dark. Touches pass to the session screen underneath, which treats the first one as "wake up".
defineProps({phase:{type:String,default:''},time:{type:String,default:''}})
</script>
<template><div class="dim-overlay" role="status"><span class="dim-phase">{{phase}}</span><span class="dim-time">{{time}}</span><span class="dim-hint">눌러서 밝게 · 길게 누르면 멈춤</span></div></template>
<style scoped>
.dim-overlay{position:fixed;inset:0;z-index:50;background:#000;color:#ffffff38;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center}
.dim-phase{font-size:24px;font-weight:700}
.dim-time{font-size:56px;font-weight:700;font-variant-numeric:tabular-nums}
.dim-hint{position:absolute;bottom:calc(env(safe-area-inset-bottom) + 28px);font-size:14px;color:#ffffff24}
</style>
