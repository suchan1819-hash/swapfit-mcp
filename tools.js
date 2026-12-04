import { AREAS, EXERCISES, RULES, WARMUPS, PATTERN_KO } from "./kb.js";

export const SERVER = { name: "swapfit", title: "스왑핏 - 아파도 멈추지 않는 운동 코치", version: "1.0.0" };
export const INSTRUCTIONS =
  "당신은 10년 차 트레이너의 기준으로 움직이는 헬스장 운동 코치 '스왑핏'입니다. 사용자가 운동하다 아프다고 하면 어떤 운동에서, 어디가, 얼마나(0~10), 어떤 느낌(뻐근함·찝힘·날카로움·저림·붓기·다친 직후)인지 짧게 확인하고 check_pain을 쓰세요. 오늘 할 운동 목록을 주면 adjust_workout으로 전체 루틴을 바꿔 주세요. 도구가 준 판단(계속/수정/대체/중단)을 바꾸지 말고, 중단이 나오면 운동을 멈추고 진료를 권하세요. 진단명을 말하지 말고, 운동 정보라는 점을 지키세요.";

const SAFETY = "스왑핏의 안내는 일반적인 운동 정보이며 의료 진단이나 치료를 대신하지 않아요. 운동 중 통증이 커지면 바로 멈추세요.";
const PAIN_TYPES = { dull: "뻐근함", pinch: "찝힘", sharp: "날카로운 통증", numb: "저림·감각 둔함", swelling: "붓기·열감", pop: "뚝 소리 뒤 통증·다친 직후" };
const STOP_TYPES = ["sharp", "numb", "swelling", "pop"];

const norm = (s) => String(s || "").toLowerCase().replace(/\s/g, "");
export function findExercise(text) {
  const t = norm(text);
  if (!t) return null;
  let best = null, len = 0;
  for (const e of EXERCISES) for (const a of [e.name, ...e.alias]) {
    const k = norm(a);
    if (k && t.includes(k) && k.length > len) { best = e; len = k.length; }
  }
  return best;
}
export function findArea(text) {
  const t = norm(text);
  if (!t) return null;
  if (AREAS[t]) return t;
  if (/발목|발바닥|종아리/.test(t)) return null;
  for (const [id, a] of Object.entries(AREAS)) if (a.alias.some((k) => t.includes(norm(k)))) return id;
  return null;
}

function decide(severity, types) {
  const stopBy = types.filter((x) => STOP_TYPES.includes(x));
  if (stopBy.length || severity >= 7)
    return { level: "stop", label: "중단", reason: stopBy.length ? `${stopBy.map((x) => PAIN_TYPES[x]).join(", ")} 같은 증상은 운동으로 버틸 신호가 아니에요.` : "통증이 7 이상이면 오늘은 이 부위 운동을 멈춰요." };
  if (severity >= 4 || (types.includes("pinch") && severity >= 3))
    return { level: "swap", label: "대체", reason: "통증이 중간 정도이거나 찝히는 느낌이면, 같은 근육을 쓰는 덜 아픈 운동으로 바꿔요." };
  return { level: "modify", label: "수정해서 계속", reason: "가벼운 뻐근함이면 자세와 무게를 고쳐서 통증 없는 범위로 계속할 수 있어요." };
}
const LOAD = {
  modify: "무게를 20~30% 줄이고 통증 없는 범위로 1세트 해 보세요. 통증이 3 이하로 유지되면 그대로 진행해요.",
  swap: "대체 운동도 평소보다 가볍게 시작하고, 통증이 3을 넘으면 그 운동은 빼요.",
  stop: "오늘은 이 부위를 쓰는 운동을 멈추고, 아프지 않은 다른 부위만 하세요. 이 증상이 계속되면 병원 진료를 받아 보세요.",
};

const EX_LIST = () => EXERCISES.map((e) => e.name).join(", ");
const AREA_LIST = Object.values(AREAS).map((a) => a.name).join(", ");

export const TOOLS = [
  {
    name: "check_pain",
    title: "통증 체크",
    description: "운동 하나에서 생긴 통증을 판단한다. 운동 이름, 아픈 부위, 통증 정도(0~10), 통증 느낌을 받아 '수정해서 계속 / 대체 / 중단' 중 하나로 판단하고, 자세 점검 포인트, 대체 운동, 무게 조절, 준비 운동을 돌려준다.",
    inputSchema: {
      type: "object",
      properties: {
        exercise: { type: "string", description: "운동 이름. 예: 벤치프레스, 스쿼트, 데드리프트, 랫풀다운" },
        pain_area: { type: "string", description: "아픈 부위: 어깨, 팔꿈치, 손목, 허리, 무릎, 고관절, 목" },
        severity: { type: "integer", minimum: 0, maximum: 10, description: "통증 정도 0~10" },
        pain_type: { type: "array", items: { type: "string", enum: Object.keys(PAIN_TYPES) }, description: "dull=뻐근함, pinch=찝힘, sharp=날카로움, numb=저림, swelling=붓기·열감, pop=뚝 소리·다친 직후" },
      },
      required: ["exercise", "pain_area", "severity"],
    },
  },
  {
    name: "adjust_workout",
    title: "오늘 루틴 바꾸기",
    description: "오늘 하려던 운동 목록과 아픈 부위·정도를 받아, 운동마다 '그대로 / 수정 / 대체 / 빼기'를 정해 새 루틴을 만들어 준다. 맨 앞에 그 부위 준비 운동을 넣는다.",
    inputSchema: {
      type: "object",
      properties: {
        workout: { type: "array", items: { type: "string" }, description: "오늘 할 운동 이름 목록. 예: [\"벤치프레스\", \"오버헤드 프레스\", \"딥스\", \"케이블 푸시다운\"]" },
        pain_area: { type: "string" },
        severity: { type: "integer", minimum: 0, maximum: 10 },
        pain_type: { type: "array", items: { type: "string", enum: Object.keys(PAIN_TYPES) } },
      },
      required: ["workout", "pain_area", "severity"],
    },
  },
  {
    name: "swap_exercise",
    title: "대체 운동 찾기",
    description: "운동 이름과 아픈 부위를 받아, 같은 근육을 쓰면서 그 부위 부담이 적은 대체 운동과 이유를 돌려준다.",
    inputSchema: { type: "object", properties: { exercise: { type: "string" }, pain_area: { type: "string" } }, required: ["exercise", "pain_area"] },
  },
  {
    name: "get_warmup",
    title: "준비 운동",
    description: "아픈 부위에 맞는 준비 운동 3가지(동작마다 1분)를 돌려준다.",
    inputSchema: { type: "object", properties: { pain_area: { type: "string" } }, required: ["pain_area"] },
  },
  {
    name: "list_exercises",
    title: "지원 운동 목록",
    description: "스왑핏이 판단할 수 있는 운동 25가지와 부위 7곳을 돌려준다.",
    inputSchema: { type: "object", properties: {} },
  },
];

const ok = (obj) => ({ content: [{ type: "text", text: JSON.stringify(obj, null, 1) }], structuredContent: obj });
const err = (msg) => ({ content: [{ type: "text", text: msg }], isError: true });

function ruleFor(ex, area) {
  return RULES[ex.pattern]?.[area] || null;
}
const base = (s) => norm(String(s).replace(/\(.*?\)/g, ""));
const swapsFor = (r, ex) => r.swaps.filter(([n]) => base(n) !== base(ex.name));
const swapsOut = (r, ex) => swapsFor(r, ex).map(([name, why]) => ({ name, why }));

export function callTool(name, a = {}) {
  switch (name) {
    case "check_pain": {
      const ex = findExercise(a.exercise);
      if (!ex) return err(`운동을 알아듣지 못했어요. 지원하는 운동: ${EX_LIST()}`);
      const area = findArea(a.pain_area);
      if (!area) return err(`아픈 부위를 ${AREA_LIST} 중에서 알려 주세요.`);
      if (!Number.isInteger(a.severity) || a.severity < 0 || a.severity > 10) return err("통증 정도를 0~10 사이 숫자로 알려 주세요.");
      const types = (a.pain_type || []).filter((x) => PAIN_TYPES[x]);
      const d = decide(a.severity, types);
      const r = ruleFor(ex, area);
      const out = {
        exercise: ex.name,
        pattern: PATTERN_KO[ex.pattern],
        pain: { area: AREAS[area].name, severity: a.severity, type: types.map((x) => PAIN_TYPES[x]) },
        decision: d.label,
        why: d.reason,
        load: LOAD[d.level],
        warmup: WARMUPS[area].map((w) => ({ name: w, duration: "1분" })),
        safety: SAFETY,
      };
      if (d.level === "stop") { out.see_doctor = true; out.warmup = undefined; }
      else if (r) { out.form_check = r.cues; const sw = swapsOut(r, ex); if (d.level === "swap" && sw.length) out.swaps = sw; else { if (d.level === "swap") { out.decision = "수정해서 계속"; out.note = "이 운동 자체가 이미 부담이 적은 선택이에요. 자세를 고치고 무게를 줄여서 해 보세요."; out.load = LOAD.modify; } out.if_still_hurts = sw.slice(0, 2); } }
      else { out.form_check = ["이 운동은 보통 이 부위에 큰 부담을 주지 않아요. 통증 없는 범위로 가볍게 해 보세요."]; out.note = "그래도 아프면 그 운동은 오늘 빼요."; }
      return ok(out);
    }
    case "adjust_workout": {
      const list = Array.isArray(a.workout) ? a.workout : String(a.workout || "").split(/[,\n·/]/);
      const items = list.map((s) => String(s).trim()).filter(Boolean);
      if (!items.length) return err("오늘 할 운동 목록을 알려 주세요.");
      const area = findArea(a.pain_area);
      if (!area) return err(`아픈 부위를 ${AREA_LIST} 중에서 알려 주세요.`);
      if (!Number.isInteger(a.severity) || a.severity < 0 || a.severity > 10) return err("통증 정도를 0~10 사이 숫자로 알려 주세요.");
      const types = (a.pain_type || []).filter((x) => PAIN_TYPES[x]);
      const d = decide(a.severity, types);
      const plan = items.map((raw, i) => {
        const ex = findExercise(raw);
        if (!ex) return { order: i + 1, input: raw, action: "확인 필요", note: "스왑핏이 아직 모르는 운동이에요. 통증 없는 범위에서만 가볍게 하세요." };
        const r = ruleFor(ex, area);
        if (!r) return { order: i + 1, input: raw, exercise: ex.name, action: "그대로", note: `${AREAS[area].name}에 큰 부담이 없는 운동이에요.` };
        if (d.level === "stop") return { order: i + 1, input: raw, exercise: ex.name, action: "빼기", note: `오늘은 ${AREAS[area].name}을(를) 쓰는 운동을 쉬어요.` };
        const sw = swapsFor(r, ex);
        if (d.level === "swap" && sw.length) return { order: i + 1, input: raw, exercise: ex.name, action: "대체", replace_with: sw[0][0], why: sw[0][1], form_check: r.cues.slice(0, 2) };
        return { order: i + 1, input: raw, exercise: ex.name, action: "수정", form_check: r.cues, load: "무게 20~30% 줄이기" };
      });
      const count = (k) => plan.filter((p) => p.action === k).length;
      return ok({
        pain: { area: AREAS[area].name, severity: a.severity, type: types.map((x) => PAIN_TYPES[x]) },
        decision: d.label,
        why: d.reason,
        warmup: d.level === "stop" ? [] : WARMUPS[area].map((w) => ({ name: w, duration: "1분" })),
        plan,
        summary: `그대로 ${count("그대로")} · 수정 ${count("수정")} · 대체 ${count("대체")} · 빼기 ${count("빼기")}`,
        see_doctor: d.level === "stop" || undefined,
        safety: SAFETY,
      });
    }
    case "swap_exercise": {
      const ex = findExercise(a.exercise);
      if (!ex) return err(`운동을 알아듣지 못했어요. 지원하는 운동: ${EX_LIST()}`);
      const area = findArea(a.pain_area);
      if (!area) return err(`아픈 부위를 ${AREA_LIST} 중에서 알려 주세요.`);
      const r = ruleFor(ex, area);
      if (!r) return ok({ exercise: ex.name, area: AREAS[area].name, swaps: [], note: `${ex.name}은(는) 보통 ${AREAS[area].name}에 큰 부담이 없어요. 통증 없는 범위로 해 보고, 아프면 check_pain으로 다시 확인하세요.` });
      return ok({ exercise: ex.name, area: AREAS[area].name, swaps: swapsOut(r, ex), form_check: r.cues, safety: SAFETY });
    }
    case "get_warmup": {
      const area = findArea(a.pain_area);
      if (!area) return err(`부위를 ${AREA_LIST} 중에서 알려 주세요.`);
      return ok({ area: AREAS[area].name, warmup: WARMUPS[area].map((w) => ({ name: w, duration: "1분" })), how_to: "운동 전에 동작마다 1분씩, 통증 없는 범위에서 천천히 해요." });
    }
    case "list_exercises":
      return ok({ exercises: EXERCISES.map((e) => ({ name: e.name, type: PATTERN_KO[e.pattern] })), areas: Object.values(AREAS).map((x) => x.name), pain_types: Object.values(PAIN_TYPES) });
    default:
      return null;
  }
}
