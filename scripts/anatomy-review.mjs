// Builds docs/ANATOMY_REVIEW.md from the scene data, the label texts and the review notes, so the review sheet
// always matches what the app draws. Images come from: node scripts/shots.mjs self docs/anatomy scripts/anatomy-routes.json
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
const read = f => JSON.parse(readFileSync(f, 'utf8'))
const scenes = read('src/data/anatomy-scenes.json'), labels = read('src/data/anatomy-labels.json'), notes = read('scripts/anatomy-review-notes.json')
const steps = read('src/data/frenzel-steps.json').steps
const usedIn = id => steps.filter(s => s.scenes.includes(id)).map(s => `${s.number}단계`).join(', ') || '단계 밖(미리보기·거울)'
const img = (name, theme) => existsSync(`docs/anatomy/${name}-${theme}.png`) ? `<img src="anatomy/${name}-${theme}.png" width="260" alt="${name} ${theme}">` : ''
let md = `# 해부 그림 검토 요청

프리다이빙 강사님께 검토를 부탁드리는 문서입니다.

- 각 장면에는 앱의 그림(어두운 화면과 밝은 화면), 그 장면이 보여 주려는 것, 확인받고 싶은 점이 있습니다.
- 그림은 360px 너비 휴대폰 화면에서 찍은 그대로입니다.
- 그림 아래 번호 목록과 기호 설명도 앱에 나오는 그대로입니다.

## 그림을 읽는 법

| 표시 | 뜻 |
|---|---|
| 점선 화살표 | 공기가 지나는 길 |
| 빗금 친 면 | 갇힌 공기 |
| 동그라미 안의 + | 높아진 압력 |
| 굵은 화살표 | 혀뿌리가 미는 힘 |
| 굵은 막대(가운데 짧은 선) | 막힌 곳 |
| 흰 점선 | 움직이기 전 자리 |

색만으로 구분하지 않도록 모양도 모두 다르게 했습니다.

## 정확성에 확신이 없는 부분

1. **처음 그림의 벽을 없앤 것.**
   - 처음 단면도에는 코안과 코 뒤 공간 사이, 입안과 목 안쪽 사이에 벽이 있었습니다.
   - 해부학 자료에서는 둘 다 이어진 공간이라 벽을 없앴습니다.
   - 연결 모습이 자연스러운지 확인 부탁드립니다.
2. **'가운데(K)' 이름.**
   - 앱의 가운데 막기는 혀 몸통이 단단한 입천장에 닿는 위치입니다.
   - 음성학의 K 소리는 혀 뒤가 연구개에 닿는 소리라서 'K'라는 이름이 오해를 줄 수 있습니다.
3. **뒤쪽 막기에서 연구개의 상태.**
   - 혀 뒤가 연구개에 닿아도 연구개 뒤쪽으로 코 뒤 공간이 열려 있다고 그렸습니다.
4. **움직임의 크기.**
   - 혀뿌리, 목울대, 고막이 움직이는 폭은 눈에 띄게 과장했습니다.
5. **확인 시험 자세.**
   - 머리를 낮춘 자세를 물 밖에서 대신하는 방법이 적절한지 봐 주세요.
6. **밖에서 보이는 신호.**
   - 콧방울이 부푸는 것을 신호로 넣었습니다. 강습에서 실제로 보는 신호인지 확인 부탁드립니다.

해부학 근거는 [ANATOMY_REFERENCES.md](ANATOMY_REFERENCES.md)에 있습니다.

`
for (const [id, s] of Object.entries(scenes)) {
  md += `## ${s.title}\n\n쓰는 곳: ${usedIn(id)}\n\n${img(id, 'dark')} ${img(id, 'light')}\n\n**보여 주려는 것.** ${s.caption}\n\n`
  const names = (s.labels || []).map(l => labels[l]?.text).filter(Boolean)
  if (names.length) md += `**이름표.** ${names.join(' · ')}\n\n`
  if (id.startsWith('sequence-') && id !== 'sequence-1') {
    md += `가운데·뒤쪽으로 막은 경우:\n\n${img(id + '-k', 'dark')} ${img(id + '-back', 'dark')}\n\n`
  }
  const ask = notes[id]?.ask || []
  if (ask.length) md += `**확인받고 싶은 점.**\n\n${ask.map(a => `- ${a}`).join('\n')}\n\n`
}
writeFileSync('docs/ANATOMY_REVIEW.md', md)
console.log('docs/ANATOMY_REVIEW.md', Object.keys(scenes).length, 'scenes')
