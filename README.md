# 모두의 프다-프렌젤연습

프리다이빙 기초인 프렌젤 이퀄라이징과 물 밖 숨참기를 집에서 연습하는 앱입니다. 앱 ID `com.moduseries.frenzel`.

- 서버, 로그인, 운영 비용이 없습니다. 기록과 영상은 기기에만 둡니다(`public/privacy.html`).
- 안전이 기능보다 먼저입니다. 숨참기는 물 밖에서 앉거나 누워서만 하고, 멈추기는 한 번이면 됩니다. 표는 최대 기록을 넘지 않습니다.
- 앱은 귀가 열렸는지 알 수 없고, 판정하는 것처럼 보이지 않게 만들었습니다.
- 이 앱은 강습을 대신하지 않고, 의학적 조언이 아닙니다.

## 준비

Node 22.12 이상이 필요합니다.

```powershell
npm ci
```

## 자주 쓰는 명령

| 할 일 | 명령 |
|---|---|
| 개발 서버 | `npm run dev` |
| 테스트(순수 함수, 문구, 데이터 형태) | `npm test` |
| 배포 빌드(`dist/`, `ota-version.json` 포함) | `npm run build` |
| 네이티브 프로젝트에 반영 | `npx cap sync` |
| 아이콘·스플래시 다시 만들기(`resources/icon.svg` → Android·iOS) | `npm run assets` |
| 라이브 업데이트 파일 만들기(`dist/ota/`) | `npm run ota:publish` |
| 화면 흐름 확인(Edge headless, 스크린샷) | `node scripts/shots.mjs self .shots/<폴더> scripts/<이름>-routes.json` |

화면 흐름 파일: `routes.json`(모든 화면), `breath-routes.json`, `frenzel-routes.json`, `records-routes.json`, `mirror-routes.json`(가짜 카메라), `anatomy-routes.json`. 모두 `scripts/fixtures/sample-db.json`의 예시 기록으로 시작합니다. 두 폴더의 스크린샷 비교는 `node scripts/compare-shots.mjs <전> <후> <차이 폴더>`.

개발 모드에서만 `#/anatomy-preview`가 열립니다. 모든 해부 장면을 보고 부위별 상태를 하나씩 바꿔 볼 수 있습니다. 배포 빌드에는 들어가지 않습니다.

## 폴더

- `src/domain/` 규칙과 계산(표, 숨참기 엔진, 프렌젤 단계, 반복, 기록, 저장 형식, 거울, 알림, 라이브 업데이트). 화면과 기기에 의존하지 않고 테스트합니다.
- `src/data/` 글과 규칙 데이터(단계 설명, 표 규칙, 안내 문구, 거울 안내, 라이선스 목록).
- `src/services/` 기기 기능(안내 소리, 카메라, 알림, 라이브 업데이트). `src/stores/` 화면이 함께 쓰는 상태와 저장.
- `src/views/` 화면, `src/components/` 공통 부품. `android/`, `ios/` 네이티브 프로젝트.
- `docs/` 설계와 검토 문서(아래).

## 배포

### 웹사이트, 개인정보처리방침, 라이브 업데이트

GitHub Pages 하나로 합니다. `main`에 푸시하면 `.github/workflows/deploy.yml`이 테스트, 빌드, `ota/` 생성 후 올립니다.

1. GitHub에 `modu-frenzel` 저장소를 만들고 이 폴더를 올립니다. 저장소 설정 → Pages → Source를 "GitHub Actions"로 둡니다.
2. 주소가 `package.json`의 `homepage`(`https://seungiljang.github.io/modu-frenzel/`)와 다르면 그 값을 고칩니다. 앱이 업데이트를 확인하는 주소이고, 앱에 빌드되어 들어가므로 스토어 빌드 전에 맞춰야 합니다.
3. 개인정보처리방침 주소는 `<homepage>privacy.html`입니다. 스토어 등록 양식에 이 주소를 넣습니다. 앱 안에서는 설정 → 개인정보처리방침으로 엽니다.

### 라이브 업데이트

- 스토어 앱은 시작할 때 자기 번들의 `ota-version.json`과 사이트의 `ota/latest.json`을 비교해, 다르면 zip을 받습니다(`@capgo/capacitor-updater`, 자동 업데이트 끔). zip은 SHA-256으로 확인합니다.
- 받은 새 버전은 홈 화면에 있고 멈춘 숨참기가 없을 때만 바로 적용합니다. 숨참기·반복 중이거나 거울 화면이면 다음 실행 때 적용합니다. 새 버전이 시작에 실패하면 플러그인이 이전 버전으로 되돌립니다.
- 상태는 설정 맨 아래 버전 줄에 나옵니다("최신 버전이에요", "업데이트 실패: …").
- 바꿀 수 있는 것은 화면 코드와 데이터뿐입니다. 권한, 플러그인, 아이콘, 앱 버전은 스토어 업데이트가 필요합니다. 웹 코드가 새 네이티브 플러그인을 쓰게 되면 `package.json`의 `liveUpdate.nativeApi`를 올리고 새 앱을 스토어에 올립니다. 그래야 예전 앱이 실행할 수 없는 번들을 받지 않습니다.

### 버전

`package.json`의 `version`이 앱에 보이는 버전입니다(홈 맨 아래, 설정 맨 아래). 내보낼 때마다 올리고, APK를 새로 만들 때는 `android/app/build.gradle`의 `versionName`(같은 값)과 `versionCode`도 함께 올립니다. 테스트가 두 값이 같은지 확인합니다.

### Android

Android Studio(SDK 36)가 필요합니다. `android/local.properties`에 SDK 위치를 적고 `android` 폴더에서 `./gradlew assembleDebug`를 실행하면 `app/build/outputs/apk/debug/app-debug.apk`가 나옵니다. 2026-12-22에 테스트용 APK 빌드까지 확인했고, 실제 휴대폰 실행은 아직 확인하지 않았습니다.

```powershell
npm run build
```

```powershell
npx cap sync android
```

```powershell
npx cap open android
```

Android Studio에서 Build → Generate Signed App Bundle로 AAB를 만듭니다. `allowBackup`은 꺼 두었습니다(기록이 구글 백업으로 나가지 않음).

### iOS

macOS와 Xcode가 필요합니다. Windows에서는 빌드할 수 없어 확인하지 못했습니다. `npx cap sync ios` 후 `npx cap open ios`, Signing & Capabilities에서 팀을 고르고 Archive 합니다. Background Modes(Audio)는 `Info.plist`에 들어 있습니다.

## 기기에서 확인할 것

자동 확인은 웹(Edge)에서만 했습니다. 아래 문서의 순서대로 실제 Android와 iPhone에서 확인해 주세요.

1. 안내 소리와 화면 꺼짐: `docs/GUIDE_AUDIO.md`의 기기 확인 11단계(화면을 끈 채 안내, 전화가 올 때, 무음 스위치, 배터리 최적화).
2. 저장: `docs/DATA_SHAPE.md`의 "저장 확인"(앱을 닫았다 열기, 참는 중 앱 종료 후 이어 하기, 기록 지우기, 재설치).
3. 거울과 알림: `docs/MIRROR_REMINDER.md`의 8단계(권한 순서, 백그라운드에서 카메라 꺼짐, 공유와 사진 저장, 캐시, 알림 시각).
4. 라이브 업데이트:
   1. 스토어 빌드(또는 내부 테스트 빌드)를 설치하고 한 번 엽니다. 설정 맨 아래에 "최신 버전이에요".
   2. 화면 문구 하나를 바꿔 `main`에 푸시하고 배포가 끝나길 기다립니다.
   3. 앱을 완전히 닫았다 엽니다. 홈에서 "새 버전 받는 중…" 뒤 앱이 다시 뜨고 바뀐 문구가 보입니다. 버전 줄의 해시가 바뀝니다.
   4. 숨참기 도중에 받게 되면 다음 실행 때 적용되는지 봅니다.
5. 아이콘과 스플래시: 홈 화면 아이콘(Android는 원·둥근 사각형 등 런처 모양마다), 시작 화면이 어두운 배경에 마크로 보이는지.

## 검토 문서

강사나 전문가 검토가 필요한 문서입니다.

- `docs/FRENZEL_TEXT_REVIEW.md` 프렌젤 0~7단계 설명 글과 확인 항목 전체, 검토할 점.
- `docs/ANATOMY_REVIEW.md` 해부 그림 장면별 이미지와 확인 질문. 근거 자료는 `docs/ANATOMY_REFERENCES.md`.
- `docs/TABLE_RULES.md` 숨참기 표 규칙(최대 기록 대비 비율, 쉬는 시간, 안내 시점)과 반복 연습 규칙.
- `src/data/mirror-hints.json` 거울에서 볼 곳 네 가지 문구.
- 안내 음성(`public/audio/voice/*.wav`) 16개는 사람이 직접 들어 보고 발음을 확인해야 합니다.

## 그 밖의 문서

`docs/PLAN.md` 구현 계획, `docs/DESIGN.md` 디자인과 만든 것, `docs/DATA_SHAPE.md` 데이터 형태와 저장, `docs/GUIDE_AUDIO.md` 안내 소리, `docs/MIRROR_REMINDER.md` 거울과 알림, `docs/LICENSES.md` 출처와 라이선스.
