# 자리 비움 알리미 (Absence Notifier) 개발 문서

이 문서는 **자리 비움 알리미** 애플리케이션의 개발 계획, 구현 과정, 주요 코드 메커니즘 및 다른 컴퓨터에서 실행하는 방법을 정리한 설명서입니다. 나중에 프로젝트를 참고하거나 이관할 때 유용하게 활용할 수 있습니다.

---

## 1. 프로젝트 개요 (Overview)

자리 비움 알리미는 사용자가 자리를 비울 때 모니터 화면에 복귀 예정 시간과 상태를 띄워두는 반응형 웹 유틸리티 앱입니다.
단순한 텍스트 출력을 넘어, 대기하는 사람들에게 유용한 정보(경과 시간)를 직관적으로 제공하고 눈길을 사로잡는 아름다운 시각 효과를 적용하여 프리미엄 사용자 경험을 제공하도록 설계되었습니다.

### 주요 기능
- **직관적인 일정/상태 표시**: 화면 중앙에 웅장하고 볼드한 타이포그래피(Outfit 글꼴)로 현재 상태 표시.
- **실시간 카운트다운 & 복귀 예정 시각**: 남은 시간(분:초)을 실시간 카운트다운하고 친절한 한국어 문구(예: `오후 1시 30분 복귀`)로 안내.
- **SVG 원형 프로그레스 링**: 남은 시간 비율에 따라 테두리 게이지가 실시간으로 소멸되는 시각 효과.
- **초과(Overtime) 시간 측정**: 카운트다운이 0에 도달하면 경과 시간(예: `+02:15`)으로 자동 전환 및 색상 변경.
- **자체 합성 알림음 (Web Audio API)**: 시간 종료 시 브라우저 오디오 오실레이터를 통해 맑은 이중톤 차임벨(`E5`, `A5`)을 동적으로 합성하여 재생.
- **화면 꺼짐 방지 (Wake Lock)**: 알림 화면 활성화 시 컴퓨터 화면이 자동으로 절전 모드나 보호기로 들어가는 것을 차단.
- **콘트롤 인터페이스 자동 숨김**: 화면 몰입도를 높이기 위해 3초 동안 마우스 움직임이 없으면 수정 버튼과 소리 아이콘이 투명하게 사라짐.

---

## 2. 개발 계획 (Implementation Plan)

### 요구사항 분석
1. **사용자 입력**: 일정/상태(텍스트 입력), 복귀 시간(직관적인 오전/오후 단추 선택 및 시간/분 숫자 입력), 기타 문구(텍스트 입력).
2. **원클릭 프리셋**: 자주 사용하는 상황(점심 식사, 회의 중, 짧은 자리 비움)에 대한 빠른 설정 단추 제공.
3. **화면 디자인**: 확인 버튼 클릭 시, 눈이 편안하면서도 화려한 움직이는 메쉬 그라데이션 애니메이션 구현.
4. **글자 크기**: 핵심인 '일정' 텍스트를 가장 거대하고 세련된 그라데이션 스타일 텍스트로 연출.

### 설계 구조
- Single Page Application (SPA) 방식으로 페이지 전환 없이 CSS/JS 상태 변경으로 화면을 제어.
- 로컬 파일 더블 클릭으로 브라우저에서 즉시 완벽히 실행될 수 있도록 설계.
- `localStorage`를 활용해 이전에 입력했던 상태 텍스트, 안내 문구, 무음 설정을 저장하여 다음 접속 시 자동으로 불러오도록 지원.

---

## 3. 개발 과정 (Development Process)

### 1단계: 기본 스타일 및 디자인 시스템 구축 (`style.css`)
- **타이포그래피**: Google Fonts를 통해 `Outfit`(헤더 및 대형 문구용), `Inter`(기본 정보용), `Share Tech Mono`(타이머 숫자용)를 가져와 적용했습니다.
- **메쉬 배경**: 절대 위치를 가진 3개의 컬러 블롭(Blob)에 `radial-gradient`를 부여하고 흐림 필터(`blur(100px)`)를 건 뒤, `@keyframes float-blob` 애니메이션을 할당하여 느리게 회전하며 떠다니는 몽환적인 그라데이션 효과를 만들었습니다.
- **글래스모피즘(Glassmorphism)**: 입력 카드와 안내 박스 등에 `backdrop-filter: blur()`, 투명도 테두리, 미세한 입체 그림자를 주어 뒤의 움직이는 배경이 유리에 굴절되는 것처럼 표현했습니다.
- **유연한 폰트 스케일링**: 메인 텍스트가 화면 크기에 맞게 자동 조절되도록 `font-size: clamp()` 단위를 적극 사용하여 반응형 화면에 대응했습니다.

### 2단계: 마크업 및 구조 설계 (`index.html`)
- 화면 가독성을 높이기 위해 시각적 흐름(설정 창 $\rightarrow$ 알림 화면)에 맞게 HTML 구조를 구축했습니다.
- SVG `<circle>` 엘리먼트를 활용해 프로그레스 링을 그리고 그 위에 시간 텍스트를 오버레이하여 원형 위젯을 완성했습니다.
- 오디오 볼륨 표시와 수정 버튼을 플로팅 레이아웃으로 설정했습니다.

### 3단계: 로직 구현 및 고급 기능 탑재 (`app.js`)
- **로컬 실행 보장**: 로컬 파일 더블 클릭(`file://` 프로토콜) 시 브라우저 보안 CORS 에러를 유발하는 `type="module"` 형식을 제거하고 표준 스크립트로 작동되게 변경했습니다. 이벤트 핸들러 또한 인라인 HTML 속성 대신 자바스크립트의 `addEventListener`로 분리해 정밀 바인딩했습니다.
- **날짜 연산**: 타겟 시간 설정 시, 현재 시각보다 이전 시각(예: 밤 11시 50분에 설정한 오전 12시 10분)을 입력하면 날짜를 다음 날(tomorrow)로 자동 설정하도록 오차 계산 예외 처리를 적용했습니다.
- **웹 오디오 합성**: 차임 사운드 파일 유실이나 로딩 딜레이 문제를 막기 위해 브라우저의 `AudioContext`를 통해 오실레이터 주파수를 직접 조절하여 맑은 벨소리를 동적으로 생성했습니다.
- **절전 모드 잠금**: `navigator.wakeLock` API를 호출하여 화면 유지를 요청하고, 설정 화면으로 복귀 시 잠금을 해제해 자원을 낭비하지 않도록 메모리를 관리했습니다.

---

## 4. 소스 코드 요약 및 설명 (Key Snippets)

### A. 동적 사운드 생성 (Web Audio API)
외부 파일 없이 자바스크립트로 직접 구현한 맑은 딩동 벨소리입니다.
```javascript
function playChime() {
  if (isMuted) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    
    const playTone = (freq, startTime, duration) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      
      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(0.2, startTime + 0.05); // 볼륨 증가 (어택)
      gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration); // 볼륨 소멸 (디케이)
      
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      osc.start(startTime);
      osc.stop(startTime + duration);
    };
    
    playTone(659.25, now, 0.8);      // 미(E5) 음
    playTone(880.00, now + 0.18, 1.2); // 라(A5) 음
  } catch (err) {
    console.error(err);
  }
}
```

### B. 화면 절전 방지 (Wake Lock API)
모니터가 도중에 대기 화면으로 꺼지지 않게 잠금 처리하는 브라우저 표준 API 연동 부분입니다.
```javascript
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      console.log('절전 방지 작동 시작');
    }
  } catch (err) {
    console.warn('절전 방지 작동 실패:', err);
  }
}

function releaseWakeLock() {
  if (wakeLock !== null) {
    wakeLock.release().then(() => {
      wakeLock = null;
      console.log('절전 방지 해제');
    });
  }
}
```

---

## 5. 다른 컴퓨터에서 실행하는 방법 (Run on Other Computers)

이 프로젝트는 표준 웹 사양에 맞게 작성되었으므로 다른 컴퓨터에서 여러 방법으로 실행이 가능합니다.

### 방법 1: 로컬 더블 클릭 실행 (가장 빠름)
Node.js 설치 없이 바로 열어서 사용하는 가장 간편한 방식입니다.
1. `index.html`, `style.css`, `app.js` 파일을 동일한 폴더에 넣고 이동합니다.
2. 타겟 컴퓨터에서 `index.html` 파일을 더블 클릭하여 크롬(Chrome), 엣지(Edge), 사파리(Safari) 등의 브라우저로 엽니다.
> **참고**: 일부 보안 정책이 엄격한 환경에서는 로컬 오프라인 주소(`file://`)로 실행할 경우 화면 절전 방지(Wake Lock) 기능이 지원되지 않을 수 있습니다. 모든 고급 기능을 온전히 실행하려면 아래의 서버 방식을 추천합니다.

---

### 방법 2: Node.js 및 Vite 사용 실행 (추천)
개발에 사용된 표준 방식이며 모바일 브라우저 연동이나 고급 기능 테스트에 최적입니다.

**준비 사항**:
- 컴퓨터에 [Node.js](https://nodejs.org)가 설치되어 있어야 합니다.

**실행 방법**:
1. 프로젝트 폴더 전체(`package.json` 포함)를 다른 컴퓨터로 복사합니다.
2. 폴더 내에서 터미널(또는 명령 프롬프트, PowerShell)을 열고 아래 명령어를 입력하여 필요한 라이브러리를 설치합니다.
   ```bash
   npm install
   ```
3. 설치가 끝나면 개발용 로컬 웹 서버를 실행합니다.
   ```bash
   npm run dev
   ```
4. 화면에 나타나는 로컬 웹 주소(`http://localhost:5173`)로 접속합니다.

---

### 방법 3: 간단한 파이썬(Python) 웹 서버 사용 실행
Node.js가 설치되어 있지 않지만 파이썬이 설치되어 있는 컴퓨터에서 웹 페이지로 실행하는 깔끔한 방법입니다.
1. 프로젝트 폴더가 있는 위치로 터미널(CMD)을 이동합니다.
2. 아래 파이썬 명령어를 입력해 포트 8000번으로 웹 서버를 엽니다:
   - **Python 3**:
     ```bash
     python -m http.server 8000
     ```
   - **Python 2**:
     ```bash
     python -m SimpleHTTPServer 8000
     ```
3. 브라우저 주소창에 `http://localhost:8000`을 입력해 접속합니다.
