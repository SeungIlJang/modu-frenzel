# 데이터 형태와 교체 지점

저장하는 것은 모두 한 객체 `{schemaVersion, data}`에 있고 `@capacitor/preferences`로 이 기기에만 둔다(`src/domain/storage.js`, `src/stores/db.js`). 형식을 바꿀 때는 `SCHEMA_VERSION`을 올리고 `MIGRATIONS`에 변환 함수를 더한다. 더 새로운 버전이 저장한 데이터는 덮어쓰지 않는다.

아래 표의 형태는 `tests/shapes.test.js`가 실제 반환값의 키와 비교한다.

| 데이터 | 현재 형태 | 출처 |
|---|---|---|
| 프렌젤 단계 | `{levels:{id:{title,start,unlocked}},safety[],notice,locks:{t,k,back:{label,text}},intro:{lead,analogy,parts[4]:{label,text},whyTitle,why[],note},steps:[{number,title,nick,goal,easy,why,scenes[],how[3~5],feelTitle?,feel[],wrong,explanations[2~3],checks[],tests?:[{id,label,scene,text}]}]}` | `src/data/frenzel-steps.json` |
| 프렌젤 진행 | `{level,unlocked,tongue('t'/'k'/'back'/null),tests:{exhale,belly,head},passedAt}` | `progress` (`src/stores/frenzel.js`). |
| 반복 연습 규칙 | `{tempos:{verySlow,slow,normal,fast,veryFast,fastest:{label,seconds}},goals[],mix:{maxParts,counts[]},postures{},dailyRestAt,lifetimeGoal}` | `src/data/repeat-rules.json` |
| 저장 데이터 | `{onboarded,safetyAcceptedAt,settings,frenzel,breath}` | `emptyData()` (`src/domain/storage.js`) |
| 저장 설정 | `{theme,reduceMotion,guide,reminder}` | `data.settings` |
| 저장 숨참기 | `{maxRecords,edits,sessions,active}` | `data.breath` |
| 숨참기 기록 요약 | `{date,kind,totalRounds,completedRounds,stoppedEarly,holds,contractions,startedAt,endedAt}` | `sessionSummary()` (`src/domain/records.js`) |
| 알림 설정 | `{enabled,hour(0-23),minute}` | `data.settings.reminder` |
| 거울 영상 | `{blob,url,seconds,at}` (메모리에만, 저장하지 않음) | `clip` (`src/stores/mirror.js`) |
| 거울 안내 | `{notice,permission:{title,body,denied,unavailable,busy},hints:[{id,label,look,why}],result:{kept,share}}` | `src/data/mirror-hints.json` |
| 멈춘 세션 | `{kind,plan,title,engine,savedAt}` | `data.breath.active` |
| 숨참기 표 규칙 | 키와 뜻은 `docs/TABLE_RULES.md` | `src/data/table-rules.json` |
| 숨참기 표 | `{kind,title,maxSeconds,rounds:[{restSeconds,holdSeconds}],edited}` | `tableFor(kind)` (`src/stores/breath.js`) |
| 숨참기 구간 | `[{phase(prep/rest/hold/recovery),round,ms(null=끝 열림),style('relax'=첫 준비의 이완 호흡/'final'=최종 호흡)?}]` | `buildSegments()` (`src/domain/breathEngine.js`) |
| 엔진 현재 위치 | `{status(ready/running/paused/finished/stopped),kind,index,phase,style('relax'/'final'/null),round,totalRounds,elapsedMs,remainingMs(null=끝 열림),next:{phase,style,round,ms}?,activeMs,contractions[]}` | `engine.snapshot()` |
| 안내 시각표 | `[{at(ms 시각),cue,round}]` | `engine.schedule()` |
| 숨참기 표시 상태 | `{title?,phase,remainingSeconds,round,totalRounds,next,contractions[],paused,holding,pace({step:inhale/exhale,seconds,deep?}, 준비 호흡 중이 아니면 null),skip('이완완료'/'준비완료'/null),hint,dim}` | `displayState()` (`src/utils/breath.js`) |
| 반복 연습 기록 | `{date(YYYY-MM-DD),count,posture('sit'/'lie'),tempo('verySlow'/'slow'/'normal'/'fast'/'veryFast'/'fastest'),mode('auto'/'tap')}` | `repeatLog` (`src/stores/frenzel.js`). |
| 숨참기 결과 | `{kind,totalRounds,completedRounds,stoppedEarly,status,holds:[{round,plannedSeconds(null=최대 기록),heldSeconds,ended(planned/user/interrupted/stopped/null)}],contractions:[{round,elapsedSeconds}],interruptions:[{reason,phase,round,atMs}],startedAt,endedAt}` | `engine.result()`. |
| 최대 기록 | `{seconds,date(YYYY-MM-DD),measured}` (`measured:false`는 직접 넣은 기록) | `maxRecord` (`src/stores/breath.js`). |

| 안내 목록 | `{cues:{id:{text,tone,vibrate[]}},tones[],ambient}` | `src/data/guide-cues.json` |
| 안내 설정 | `{voice,sound,vibrate,ambient,screen('auto'/'dim')}` | `guideSettings` (`src/stores/settings.js`). |
| 네이티브 안내 | 메서드와 이벤트는 `docs/GUIDE_AUDIO.md` | `SessionGuide` (`src/plugins/sessionGuide.js`) |
| 해부 장면 | `{title,caption,figure?,glottis?,palate?,tongue?(rest/t/k/back/chosen),root?,nose?,lips?,larynx?,flow?,trapped?(bool),pressure?(bool),ear?,inset?,pose?,labels[]}` | `src/data/anatomy-scenes.json` |
| 해부 이름표 | `{text,pin:[x,y] 또는 {by,값:[x,y]},to?,type?("tag")}` | `src/data/anatomy-labels.json` |

`BreathDisplay`는 표시 상태만 받아 그리고, 누르기(수축), 길게 누르기(중단), 멈춤·이어 하기 버튼을 이벤트로 알린다. 시간의 흐름, 구간 전환, 중단 처리는 `src/domain/breathEngine.js`가 실제 시각으로 계산하고, `src/composables/useBreathSession.js`가 화면과 잇는다. 안내 소리와 진동은 `src/services/guide.js`가 맡는다. `openCamera`, `scheduleReminder`, `saveRecord`는 현재 mock 함수다.

프렌젤 설명 글은 이 앱을 위해 새로 썼다. 강사 검토용 사본은 `docs/FRENZEL_TEXT_REVIEW.md`(`node scripts/frenzel-review.mjs`로 생성)이다.

## 저장 확인 (기기)

웹에서는 `localStorage`의 `CapacitorStorage.modu-frenzel`, Android는 SharedPreferences, iOS는 UserDefaults에 들어간다. 자동 확인(`scripts/records-routes.json`)은 웹에서 아래를 본다. 기기에서는 같은 순서로 손으로 확인한다.

1. 프렌젤 반복 10번을 마치고 앱을 완전히 닫았다가 연다 → 홈의 오늘 횟수와 누적 횟수가 남아 있다.
2. CO₂ 표를 시작해 참는 중에 앱을 완전히 닫는다(최근 앱 목록에서 밀어 닫기). 다시 열면 홈에 "멈춘 숨참기가 있어요"가 보인다. 이어 하기 → 회복 호흡 00:20에서 멈춘 채 시작한다. 끝내기 → 기록의 최근 숨참기에 남는다.
3. 설정 → 기록 모두 지우기 → 첫 실행 화면으로 돌아가고, 앱을 다시 열어도 첫 실행 화면이다.
4. 앱을 지웠다가 다시 설치하면 기록이 없다(서버에 올리지 않는다). Android는 `allowBackup="false"`라 구글 백업으로도 옮겨지지 않는다. iOS는 사용자가 하는 기기 전체 백업(iCloud·컴퓨터)에만 함께 들어간다.
