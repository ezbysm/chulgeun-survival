# chulgeun-survival 🏢 퇴근 서바이벌

> **오늘 사무실 불을 끄고 나갈 사람은?**
> 가장 늦게 퇴근하는 사람이 당첨되는 도트 그래픽 랜덤 뽑기 게임

![퇴근 서바이벌 진행 화면](docs/images/02-play.png)

룰렛 대신 돌리는 팀용 뽑기예요. 이름을 넣고 `업무 시작`을 누르면 09:00부터 사무실 시계가 흘러가요. 팀원들은 퇴근을 시도하다가 "이것만 보고 가", "잠깐만요!" 같은 이벤트에 붙잡혀 다시 자리에 앉아요. 마지막까지 남은 사람이 **오늘의 막퇴자**로 당첨돼요.

## 특징

- **도트 그래픽 사무실**: 최대 20명이 책상에 앉아 일하는 모습을 픽셀 아트로 그려요
- **시간 따라 바뀌는 창밖**: 아침 → 한낮 → 노을 → 밤 → 심야
- **퇴근 메모**: 퇴근한 자리에 "칼퇴 완료 18:02" 같은 메모가 남아요
- **말풍선 이벤트**: 혼잣말("아 집에 가고 싶다"), 퇴근 시도, 붙잡힘, 부르는 사람
- **비 오는 창밖**: "비가 온다" 이벤트 동안 창밖에 비가 내리고 빗소리가 나요
- **복도로 퇴근**: 퇴근하는 사람은 자기 줄 책상 뒤 통로를 지나 오른쪽 복도로 걸어가, 유리 자동문을 지나 엘리베이터를 타요
- **진짜로 붙잡혀요**: 퇴근 시도를 하면 실제로 엘리베이터로 향하거나 앞에서 기다리다가, 붙잡히면 그 자리에서 돌아서 자리로 돌아와요
- **점심시간**: 12시가 되면 전원 식사하러 나갔다가 13시쯤 돌아와요. 가끔 점심 먹고 **도망**가는 사람이 생겨요 (오후 반차, 병원 갑니다…)
- **긴박해지는 BGM**: 낮에는 느긋한 칩튠, 17시부터 단조로 바뀌고 18시 이후 드럼과 아르페지오, 3명 남으면 멜로디, 결승전은 최고 템포
- **이벤트 맛 선택**: 순한맛 / 매운맛 / RTL맛 (regression FAIL, timing violation…)
- **결과 화면**: 막퇴자 자리에만 스탠드 불이 켜지고, 퇴근 순위와 결정적 순간을 보여줘요

## 스크린샷

| 시작 | 결과 |
|---|---|
| ![시작 화면](docs/images/01-start.png) | ![결과 화면](docs/images/03-result.png) |

![창밖 타임라인](docs/images/04-window-timeline.png)

## 사용법

1. 참가자 이름을 입력해요 (쉼표로 여러 명 한 번에)
2. 이벤트 맛과 게임 속도를 골라요
3. `업무 시작`을 누르고 다 같이 지켜봐요
4. 결과 화면에서 `결과 캡처`로 팀 채널에 공유해요

## 실행

```bash
npm install
npm run dev      # 개발 서버 (http://localhost:5173)
npm test         # 게임 엔진 테스트 (결정성, 공정성, 플레이 시간)
npm run build    # dist/ 에 정적 파일 생성
```

빌드 결과물(`dist/`)은 정적 파일이라 GitHub Pages나 사내 웹 서버의 아무 경로에나 그대로 올리면 돼요.

### GitHub Pages 배포

`.github/workflows/pages.yml`이 푸시할 때마다 테스트, 빌드 후 GitHub Pages에 올려요. 처음 한 번만 설정이 필요해요.

1. 저장소 **Settings → Pages → Build and deployment → Source**를 `GitHub Actions`로 바꿔요
2. **Actions** 탭에서 `Deploy to GitHub Pages` 워크플로를 다시 실행하거나(Re-run) 새로 푸시해요
3. `https://<계정>.github.io/chulgeun-survival/` 에서 바로 플레이해요

- `스페이스바`: 일시정지 / 계속
- 결과 화면 하단의 `SEED`로 같은 판을 재현할 수 있어요. 같은 참가자 순서와 이벤트 맛으로 `?seed=XXXXXXXX`를 붙여 열면 똑같이 진행돼요.

## 프로젝트 구조

```
chulgeun-survival/
├── index.html
├── src/
│   ├── main.ts            # 진입점, 1440×1024 화면을 창 크기에 맞춰 scale
│   ├── style.css
│   ├── audio.ts           # WebAudio 8비트 효과음 + BGM (에셋 없음)
│   ├── storage.ts         # 참가자, 설정 localStorage 저장
│   ├── game/              # 순수 게임 로직 (DOM 없음, 테스트 대상)
│   │   ├── engine.ts      # 1스텝 = 게임 1분, 시드 기반 결정적 시뮬레이션
│   │   ├── events.ts      # 퇴근 시도 / 붙잡힘 / 혼잣말 / 돌발 상황 대사와 맛별 가중치
│   │   ├── rng.ts, time.ts, josa.ts
│   │   └── engine.test.ts
│   ├── render/pixel.ts    # 창문, 책상, 문, 걷는 캐릭터 도트 SVG (목업에서 이식)
│   └── ui/                # scene.ts (사무실 씬), app.ts (시작/진행/결과 화면)
├── scripts/sim.ts         # 밸런스 확인용 시뮬레이터 (npx vite-node scripts/sim.ts)
└── docs/
    ├── DESIGN.md          # 화면, 컴포넌트, 이벤트, 색과 폰트 스펙
    ├── images/            # 컨셉 이미지
    ├── mockup/            # 브라우저에서 바로 열리는 정적 목업 (+폰트)
    └── design-source/     # 원본 디자인 캔버스 소스 (참고용)
```

## 로드맵

- [x] 시작 화면: 참가자 입력, 설정 저장 (localStorage)
- [x] 게임 루프: 게임 시계, 이벤트 스케줄러, 시드 기반 랜덤
- [x] 책상, 창문 도트 렌더링과 상태 전환 애니메이션
- [x] 말풍선과 이벤트 로그
- [x] 결과 화면과 캡처
- [x] 효과음과 결승전 연출
- [ ] 팀별 커스텀 이벤트 대사 (JSON)

## 크레딧

- 폰트: [Do Hyeon](https://fonts.google.com/specimen/Do+Hyeon), [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) (SIL Open Font License)
