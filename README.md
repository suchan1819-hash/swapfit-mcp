# 스왑핏(SwapFit) MCP 서버

헬스장에서 운동 중 아플 때, 10년 차 트레이너의 기준으로 '수정해서 계속 / 대체 / 중단'을 판단하고 대체 운동·자세 점검·무게 조절·준비 운동을 알려 주는 MCP 서버.

- 전송: Streamable HTTP (`POST /mcp`, JSON-RPC 2.0), 외부 의존성 없음
- 로컬: `node node.js` → http://localhost:8787/mcp · 테스트: `node test.js`
- 지식 베이스: `kb.js` (운동 25 · 부위 7 · 판단 규칙 · 대체표 · 준비 운동)
- 재현성: 판단은 규칙 기반이라 같은 입력 → 같은 결과. 개인정보 미수집·미저장

| 도구 | 하는 일 |
|---|---|
| check_pain | 운동·부위·통증 정도·느낌 → 판단, 자세 점검, 대체 운동, 무게 조절, 준비 운동 |
| adjust_workout | 오늘 운동 목록 → 운동별 그대로·수정·대체·빼기 |
| swap_exercise | 대체 운동과 이유 |
| get_warmup | 부위별 준비 운동 3가지(1분씩) |
| list_exercises | 지원 운동·부위 목록 |

## 배포 (Be My Agent Builder)
- 방식: MCP Server → Git 소스 빌드, Dockerfile 경로 `Dockerfile`, 컨테이너 포트 `8000`
- 엔드포인트: `POST /mcp` (MCP Streamable HTTP, JSON-RPC 2.0)
