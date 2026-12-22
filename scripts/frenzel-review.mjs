// Builds docs/FRENZEL_TEXT_REVIEW.md from src/data/frenzel-steps.json, so the instructor reviews exactly the text the
// app shows. Questions for the instructor live in scripts/frenzel-review-notes.json. Usage: node scripts/frenzel-review.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
const read = f => JSON.parse(readFileSync(f, 'utf8'))
const data = read('src/data/frenzel-steps.json'), scenes = read('src/data/anatomy-scenes.json'), notes = read('scripts/frenzel-review-notes.json')
const repeat = read('src/data/repeat-rules.json')
const img = id => existsSync(`docs/anatomy/${id}-light.png`) ? `<img src="anatomy/${id}-light.png" width="180" alt="${id}">` : ''
let md = `# 프렌젤 익히기 글 검토 요청

프리다이빙 강사님께 검토를 부탁드리는 문서입니다. 앱의 0~7단계에 나오는 글을 그대로 옮겼습니다(\`src/data/frenzel-steps.json\`에서 자동 생성).

- 글은 이 앱을 위해 새로 썼습니다. 교재·블로그·영상의 문장을 가져오지 않았습니다.
- 각 단계에는 같은 내용을 다르게 설명한 글이 2~3개 있습니다. 사용자가 "아직이에요"나 "다른 설명 보기"를 누르면 다음 설명이 나옵니다.
- 사용자가 확인 항목을 모두 체크하고 "됐어요"를 누르면 다음 단계가 열립니다. **앱은 귀가 열렸는지 판단하지 않습니다.**
- 그림은 해부 그림 검토 문서(\`docs/ANATOMY_REVIEW.md\`)와 같습니다.

## 모든 단계에 나오는 안내

${data.safety.map(s => `- ${s}`).join('\n')}
- ${data.notice}

## 프렌젤 한눈에 보기 (처음 배우는 사람이 0단계 전에 보는 화면)

**${data.intro.lead}**

${data.intro.analogy}

${data.intro.parts.map((p, i) => `${i + 1}. **${p.label}** — ${p.text}`).join('\n')}

**${data.intro.whyTitle}**

${data.intro.why.map(w => `- ${w}`).join('\n')}

${data.intro.note}

## 수준별 시작 단계

| 처음 고르는 수준 | 시작 단계 | 처음부터 열린 단계 |
|---|---|---|
${Object.values(data.levels).map(l => `| ${l.title} | ${l.start}단계 | 0~${l.unlocked}단계 |`).join('\n')}

## 확인받고 싶은 점

${notes.general.map((q, i) => `${i + 1}. ${q}`).join('\n')}
`
for (const s of data.steps) {
  md += `\n## ${s.number}단계 · ${s.title}\n\n**한 줄 요점:** ${s.goal}\n\n${s.scenes.map(id => img(id)).join(' ')}\n\n그림: ${s.scenes.map(id => scenes[id]?.title || id).join(', ')}\n\n**쉬운 이름:** ${s.nick}\n\n**쉽게 말하면:** ${s.easy}\n\n**왜 필요해요?** ${s.why}\n\n### 따라 하기\n\n${s.how.map((h, i) => `${i + 1}. ${h}`).join('\n')}\n\n**${s.feelTitle || '이런 느낌이면 맞아요'}:** ${s.feel.join(' / ')}\n\n**주의:** ${s.wrong}\n\n### 잘 안 되면 (다른 설명)\n\n`
  s.explanations.forEach((e, i) => { md += `${i + 1}. ${e}\n` })
  if (s.number === 3) {
    md += `\n### 혀 위치 (고른 값은 4·5단계 그림에 쓰임)\n\n| 위치 | 설명 |\n|---|---|\n`
    for (const l of Object.values(data.locks)) md += `| ${l.label} | ${l.text} |\n`
  }
  if (s.tests) {
    md += `\n### 세 자세 (모두 스스로 표시하면 축하 화면)\n\n| 자세 | 설명 |\n|---|---|\n`
    for (const t of s.tests) md += `| ${t.label} | ${t.text} |\n`
  }
  if (s.checks.length) md += `\n### 스스로 확인 (모두 체크해야 "됐어요")\n\n${s.checks.map(c => `- ${c}`).join('\n')}\n`
  const q = notes.steps[String(s.number)]
  if (q?.length) md += `\n### 이 단계에서 확인받고 싶은 점\n\n${q.map(x => `- ${x}`).join('\n')}\n`
}
md += `\n## 반복 연습\n\n- 박자: ${Object.values(repeat.tempos).map(t => `${t.label} ${t.seconds}초`).join(', ')}. 박자마다 한 번씩 혀뿌리를 올립니다.\n- 하루 ${repeat.dailyRestAt}번이 되면 그 자리에서 멈추고 쉬라고 안내합니다.\n- 장기 목표는 누적 ${repeat.lifetimeGoal.toLocaleString()}번입니다.\n`
writeFileSync('docs/FRENZEL_TEXT_REVIEW.md', md)
console.log('docs/FRENZEL_TEXT_REVIEW.md written')
