import { useEffect, useSyncExternalStore } from "react";

export type Lang = "ko" | "en";

const LS_LANG = "accord.lang";
const listeners = new Set<() => void>();

function detectInitialLang(): Lang {
  if (typeof window === "undefined") return "ko";
  try {
    const q = new URLSearchParams(window.location.search).get("lang");
    if (q === "en" || q === "ko") {
      localStorage.setItem(LS_LANG, q);
      return q;
    }
    const saved = localStorage.getItem(LS_LANG);
    if (saved === "en" || saved === "ko") return saved;
    const nav = (navigator.language || "").toLowerCase();
    if (nav && !nav.startsWith("ko")) return "en";
  } catch {
    /* ignore */
  }
  return "ko";
}

let currentLang: Lang = detectInitialLang();

export function getLang(): Lang {
  return currentLang;
}

export function setLang(next: Lang) {
  if (next === currentLang) return;
  currentLang = next;
  try {
    localStorage.setItem(LS_LANG, next);
    document.documentElement.lang = next;
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn());
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => currentLang,
    () => "ko",
  );
}

export function tr(ko: string, en: string): string {
  return currentLang === "en" ? en : ko;
}

/** Exact UI string dictionary (ko -> en). */
const EXACT: Record<string, string> = {
  // Navigation & shell
  "플래너": "Planner",
  "프로젝트": "Projects",
  "위키": "Wiki",
  "설정": "Settings",
  "개인": "Personal",
  "핵심": "Core",
  "테마": "Theme",
  "언어": "Language",
  "로그아웃": "Sign out",
  "잠김": "Locked",
  "취소": "Cancel",
  "만들기": "Create",
  "저장": "Save",
  "저장 중…": "Saving…",
  "닫기": "Close",
  "뒤로": "Back",
  "추가": "Add",
  "수정": "Edit",
  "지우기": "Delete",
  "삭제": "Delete",
  "적용": "Apply",
  "거절": "Reject",
  "되돌리기": "Revert",
  "복사": "Copy",
  "보내기": "Send",
  "남기기": "Save",
  "넣기": "Add",
  "이동": "Move",
  "복구": "Restore",
  "그만두기": "Cancel",
  "바꾸기": "Change",
  "없음": "None",
  "불러오는 중": "Loading…",
  "불러오는 중…": "Loading…",
  "+ 새 워크스페이스 만들기": "+ New workspace",
  "새 팀 워크스페이스 이름": "New team workspace name",
  "새 워크스페이스 이름": "New workspace name",
  "사이드바 펼치기": "Expand sidebar",
  "사이드바 접기": "Collapse sidebar",
  "라이트 모드로 전환": "Switch to light mode",
  "다크 모드로 전환": "Switch to dark mode",
  "로그아웃에 실패했어요.": "Failed to sign out.",
  "열 수 있는 워크스페이스가 없어요.": "No accessible workspaces.",
  "이 워크스페이스는 없거나 열 수 없어요": "This workspace does not exist or cannot be opened.",
  "잠금이 풀리면 이 공간의 자료를 열 수 있어요.": "Unlock this workspace to view its contents.",
  "잠금 풀기": "Unlock",
  "푸는 중…": "Unlocking…",
  "찾는 화면이 없어요.": "Page not found.",
  "주소가 바뀌었거나 지운 항목일 수 있어요.": "The URL may have changed or the item may have been deleted.",
  "오늘로 가기": "Go to Today",

  // Login & auth
  "에이전트엔 하네스가 있다. 이제 인간에게 필요하다.": "Agents have harnesses. Now humans need one.",
  "로그인": "Sign in",
  "새 계정": "Create account",
  "인증 방식": "Auth mode",
  "이메일": "Email",
  "메일": "Email",
  "비밀번호": "Password",
  "비밀번호 (8자 이상)": "Password (8+ chars)",
  "이름": "Name",
  "홍길동": "Alex Kim",
  "표시 이름": "Display name",
  "비밀번호로 로그인": "Sign in with password",
  "비밀번호를 입력해 주세요": "Enter your password",
  "계정 만들고 시작하기": "Create account & start",
  "또는": "or",
  "계정 만들기": "Create account",
  "비밀번호 없이 개발용으로 들어가기": "Enter dev mode (no password)",
  "Google로 계속하기": "Continue with Google",
  "Google 계정으로 들어가기": "Continue with Google",
  "초대를 받았다면 7일 안에 초대받은 주소로 Google에 로그인해 주세요.":
    "If invited, sign in with the invited email address within 7 days.",
  "허용된 Google 계정이 아니에요.": "This Google account is not allowed.",
  "Google 로그인을 마치지 못했어요. 다시 해 주세요.": "Google sign-in did not complete. Please try again.",
  "로그인 방법을 확인하고 있어요.": "Checking available sign-in methods…",
  "로그인 방법 다시 불러오기": "Retry loading sign-in options",
  "이 주소에서는 아직 로그인할 방법이 없어요.": "No sign-in methods are enabled on this server.",
  "소개": "About",
  "개인정보처리방침": "Privacy",
  "서비스 약관": "Terms",
  "이메일과 비밀번호를 확인해 주세요.": "Please check your email and password.",
  "로그인 시도가 많아요. 잠시 뒤 다시 시도해 주세요.": "Too many sign-in attempts. Please try again shortly.",
  "이미 가입된 이메일이에요. 로그인으로 들어가 주세요.": "Email already registered. Please sign in.",
  "입력값을 다시 확인해 주세요.": "Please check your input and try again.",
  "계정을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.": "Could not create account. Please try again shortly.",
  "로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.": "Could not sign in. Please try again shortly.",
  "이메일 형식이 올바르지 않아요.": "Invalid email address.",
  "비밀번호는 8자 이상이어야 해요.": "Password must be at least 8 characters.",
  "새 비밀번호는 8자 이상이어야 해요.": "New password must be at least 8 characters.",
  "현재 비밀번호가 맞지 않아요.": "Current password is incorrect.",
  "이름을 써 주세요.": "Please enter a name.",
  "이름을 저장했어요.": "Name saved.",
  "이름을 저장하지 못했어요.": "Failed to save name.",
  "비밀번호를 저장했어요.": "Password saved.",
  "비밀번호를 바꾸지 못했어요.": "Failed to update password.",
  "만들지 못했어요.": "Failed to create.",
  "바꾸지 못했어요.": "Failed to update.",
  "저장하지 못했어요.": "Failed to save.",
  "저장하지 못했어요": "Failed to save",
  "저장했어요.": "Saved.",

  // Planner top bar & periods
  "일간": "Day",
  "주간": "Week",
  "월간": "Month",
  "주요업무": "Backlog",
  "목표": "Goals",
  "원칙": "Principles",
  "기록": "Records",
  "주간 기준": "Weekly Focus",
  "주간 기준 책갈피": "Weekly Focus bookmark",
  "주간 기준 접기": "Hide Focus",
  "주간 계획": "Weekly Plan",
  "계획": "Plan",
  "돌아보기": "Review",
  "접기": "Hide",
  "접기 ›": "Hide ›",
  "펼치기": "Expand",
  "펼치기 ›": "Expand ›",
  "오늘": "Today",
  "전날": "Previous day",
  "다음 날": "Next day",
  "어제": "Yesterday",
  "이번 주": "This week",
  "지난주": "Last week",
  "다음 주": "Next week",
  "이번 달": "This month",
  "지난 달": "Last month",
  "지난달": "Last month",
  "이전 달": "Previous month",
  "다음 달": "Next month",
  "다가올 달": "Next month",
  "월요일": "Monday",
  "화요일": "Tuesday",
  "수요일": "Wednesday",
  "목요일": "Thursday",
  "금요일": "Friday",
  "토요일": "Saturday",
  "일요일": "Sunday",
  "월": "Mon",
  "화": "Tue",
  "수": "Wed",
  "목": "Thu",
  "금": "Fri",
  "토": "Sat",
  "일": "Sun",

  // Urgency & Recurrence
  "낮음": "Low",
  "보통": "Normal",
  "높음": "High",
  "긴급": "Urgent",
  "우선순위 없음": "No priority",
  "우선순위 낮음": "Priority: Low",
  "우선순위 보통": "Priority: Normal",
  "우선순위 높음": "Priority: High",
  "우선순위 긴급": "Priority: Urgent",
  "매일": "Daily",
  "평일(월–금)": "Weekdays (Mon–Fri)",
  "매주": "Weekly",
  "매월": "Monthly",
  "매년": "Yearly",
  "반복 없음": "No repeat",
  "반복": "Repeat",
  "반복 주기": "Repeat frequency",
  "반복 종료일": "Repeat end date",
  "종료": "Ends",
  "종료일 없음": "Never",
  "종료일 지정": "On date",
  "알림": "Reminder",
  "알림 없음": "No reminder",
  "정시": "At start time",
  "5분 전": "5 min before",
  "10분 전": "10 min before",
  "15분 전": "15 min before",
  "30분 전": "30 min before",
  "1시간 전": "1 hour before",

  // Day planner & ABC priority status
  "오늘의 우선업무": "Today's Priorities",
  "이날 우선업무": "Daily Priorities",
  "+ 못 끝낸 일": "+ Unfinished",
  "+ 상세": "+ Detail",
  "상태": "St",
  "진행상태": "Status",
  "우선업무": "Priority",
  "우선업무 추가": "Add priority",
  "우선업무 상세": "Priority details",
  "우선업무 상세 추가": "Add priority details",
  "우선업무 상세 고치기": "Edit priority details",
  "우선업무를 불러오지 못했어요.": "Failed to load priorities.",
  "할 일 입력 후 Enter… (예: B1 전화)": "Add task & press Enter… (e.g. B1 Call)",
  "타임박스": "Timebox",
  "타임박스 배치": "Timebox",
  "이 업무를 타임박스 일정에도 배치": "Also schedule this task in Timebox",
  "체크하면 저장할 때 우선업무와 연결된 일정 블록을 타임박스에 함께 만듭니다.":
    "When checked, saving also creates a linked schedule block in Timebox.",
  "연결 일정 빼기": "Remove linked block",
  "완료하면 다음 회차 우선업무가 자동으로 만들어져요.": "Completing this task automatically creates the next occurrence.",
  "반복 주기를 고르면 완료할 때마다 다음 회차가 자동 생성됩니다.": "Choose a repeat schedule to auto-create the next task upon completion.",
  "기본": "Basic",
  "순위": "Rank",
  "날짜": "Date",
  "연기일": "Defer date",
  "확인일": "Follow-up",
  "다시 보기": "Revisit",
  "대상": "Delegate",
  "멈춘 이유": "Blocked reason",
  "연기 사유": "Defer reason",
  "취소 사유": "Cancel reason",
  "위임 내용": "Delegation note",
  "진행 메모": "Progress note",
  "무엇을 할까요?": "What needs to be done?",
  "무엇을 할지": "What will you do?",
  "무엇을 할지 적어 주세요.": "Please enter a title.",
  "끝 시각이 시작 시각보다 늦어야 해요.": "End time must be after start time.",
  "끝 시각이 시작보다 늦어야 해요.": "End time must be after start time.",
  "반복 종료일을 골라 주세요.": "Please choose a repeat end date.",
  "위임 대상 (이름 또는 이메일)": "Delegate to (name or email)",
  "예: 상대방 자료 회신 대기": "e.g. Waiting for client files",
  "예: 우선순위 조정": "e.g. Priority shifted",
  "예: 중복으로 제외": "e.g. Duplicate item",
  "예: 초안 검토 후 회신 요청": "e.g. Review draft and reply",
  "현재 진행 상황이나 이슈 (선택)": "Current progress or notes (optional)",
  "메모 (선택 · [[김대리]] 처럼 적으면 위키 링크)": "Notes (optional · use [[Name]] for wiki links)",
  "경과 메모 남기기 (예: 김대리에게 1차 자료 전달 완료)": "Add progress note…",
  "이력을 불러오는 중…": "Loading history…",
  "이력을 불러오지 못했어요.": "Failed to load history.",
  "아직 기록된 변경·메모가 없어요.": "No activity or notes yet.",
  "+ 일정": "+ Plan",
  "+ 실제": "+ Actual",
  "지금": "Now",
  "종일": "All-day",
  "오늘의 기록": "Daily Notes",
  "이날의 기록": "Notes",
  "기록 ›": "All Notes ›",
  "기록사항 ›": "All Notes ›",
  "기록 남기기": "Save note",
  "첫 줄은 제목, 아래 줄은 본문으로 저장돼요.": "First line saves as title; lines below save as body.",
  "오늘 일어난 일, 아이디어, 회의 메모를 자유롭게 적어 두세요… (Ctrl+Enter 저장)": "Jot down notes, ideas, or meeting summaries… (Ctrl+Enter to save)",
  "오늘 남길 메모": "Daily note",
  "✓ 완료": "✓ Done",
  "• 진행 중": "• In progress",
  "‖ 멈춤 / 보류": "‖ Paused",
  "◎ 위임": "◎ Delegate",
  "→ 내일로 연기": "→ Defer to tomorrow",
  "→ 날짜·사유 지정 연기": "→ Defer to date…",
  "✕ 취소": "✕ Cancel",
  "○ 할 일로 되돌리기": "○ Reset to open",
  "상세 고치기": "Edit details",
  "타임박스에 배치": "Place in Timebox",
  "고치기": "Edit",
  "위임": "Delegate",
  "위임 대상": "Delegate to",
  "이름 또는 이메일": "Name or email",
  "확인 예정일 (선택)": "Follow-up date (optional)",
  "부탁한 내용 / 메모 (선택)": "Note (optional)",
  "예: 초안 검토 후 회신": "e.g. Review draft and reply",
  "왜 멈췄나요?": "Why is it paused?",
  "다시 볼 날짜 (선택)": "Revisit date (optional)",
  "멈춤 표시": "Mark paused",
  "취소 사유 (선택)": "Cancellation reason (optional)",
  "예: 중복 일정으로 제외": "e.g. Duplicate task",
  "연기할 날짜": "Defer to date",
  "연기 사유 (선택)": "Reason (optional)",
  "예: 회의 일정 변경": "e.g. Meeting rescheduled",
  "옮기기": "Move",
  "다른 날": "Other day",
  "오늘 확인할 미결": "Follow-ups due today",
  "해결": "Resolve",
  "해결함": "Resolved",
  "다시 열기": "Reopen",
  "미결": "Open",
  "확인": "Check",
  "멈춤": "Paused",
  "연기": "Deferred",
  "빈 칸을 끌어 일정을 잡아 보세요.": "Drag on an empty slot to schedule.",
  "기록된 상세 내용이 없어요.": "No details recorded for this slot.",

  // Event & Manual Activity dialogs
  "일정 추가": "Add event",
  "일정 고치기": "Edit event",
  "장소 (선택)": "Location (optional)",
  "메모 (선택)": "Notes (optional)",
  "우선업무로 만들기": "Add to Priorities",
  "우선업무에 추가됨": "Added to Priorities",
  "일정으로 만들기": "Create event",
  "실제 기록 추가": "Log actual time",
  "실제 기록 고치기": "Edit actual time",
  "무엇을 했나요? (예: 스폰서 계약 검토, 코드 리뷰)": "What did you work on? (e.g. Code review, spec draft)",
  "개인 시간 (시간 합계·프로젝트 합계에서 빼기)": "Personal time (exclude from project totals)",
  "역할 없음": "No role",
  "프로젝트 없음": "No project",
  "작업 없음": "No task",
  "프로젝트 먼저 고르기": "Select a project first",
  "프로젝트·작업에서 채움": "Inherited from project/task",
  "집중": "Focus",
  "중립": "Neutral",
  "딴짓": "Distract",

  // QuickCapture & CommandSearch
  "떠오르는 대로 적기": "Quick Capture",
  "한 줄에 하나씩 적어요. 정리는 나중에 미결함에서 해요.": "One item per line. Triage later in Inbox.",
  "Enter 저장 · Shift+Enter 줄바꿈 · Esc 닫기": "Enter to save · Shift+Enter newline · Esc to close",
  "미결함에 넣기": "Add to Inbox",
  "빠른 검색": "Quick Search",
  "목표·원칙": "Goals & Principles",
  "위키, 프로젝트, 작업, 일정, 목표, 원칙, 기록 검색 (⌘K)": "Search wiki, projects, tasks, events, goals, principles, records (⌘K)",
  "검색어를 입력하면 워크스페이스의 프로젝트·작업·일정·목표·원칙·기록을 한 번에 찾아요.":
    "Type to search across projects, tasks, events, goals, principles, wiki, and records.",
  "찾는 중…": "Searching…",
  "제목 없는 기록": "Untitled note",

  // Weekly Focus
  "역할마다 이번 주에 해야 할 가장 중요한 일은 무엇인가요?": "What matters most for each role this week?",
  "목표를 오른쪽 주간 판에 끌어 놓거나 요일을 고르면 DAY와 연동돼요": "Drag a weekly goal onto the week board or pick a day to link it to Day.",
  "점수 없이 사실만 모았어요 · 다음 주로 이어 갈 것은 직접 골라요": "Facts without scores · pick what carries over to next week.",
  "지난주 사실": "Last week",
  "이번 주 한 줄": "Weekly Focus",
  "이번 주 가장 중요한 한 가지": "One key focus for this week",
  "이번 주에 알게 된 것 한 줄": "One takeaway from this week",
  "이 주 주간 기준과 기록 · 주간 돌아보기에 남겨요": "Saved in Weekly Focus and Weekly Review.",
  "역할과 목표": "Roles & Weekly Goals",
  "지난주 복사": "Copy last week",
  "아직 없음": "None yet",
  "요일 ▾": "Day ▾",
  "목표 ▾": "Goal ▾",
  "목표 없음": "No goal",
  "프로젝트 ▾": "Project ▾",
  "→ 오늘": "→ Today",
  "담김": "Added",
  "+ 첫 역할 만들기": "+ Create first role",
  "원칙 · 역할 ›": "Principles & Roles ›",
  "아직 등록된 역할이 없어요. 역할(예: 개발자, 건강관리자)을 만들면 이번 주 핵심 목표를 정리할 수 있어요.":
    "No roles yet. Create roles (e.g. Developer, Health) to organize weekly focus goals.",
  "역할 이름 (예: 창업가)": "Role name (e.g. Founder)",
  "이번 주 이 역할의 가장 중요한 일": "Most important outcome for this role this week",
  "이번 주 목표": "Weekly Goals",
  "실제": "Actual",
  "끝낸 일": "Done",
  "합계": "Total",
  "다음 주로 이어 갈 목표": "Carry over to next week",
  "다음 주에 있음": "Already in next week",
  "이번 주 목표를 모두 끝냈어요.": "All weekly goals completed.",
  "고른 것을 다음 주 목표로": "Move selected to next week",

  // Week & Month
  "+ 추가": "+ Add",
  "할 일 · Enter": "Task · Enter",
  "일정": "Events",
  "예정일정": "Events",
  "기록사항": "Records",
  "이 날에 추가": "Add to this day",
  "우선업무 내용": "Priority title",
  "기록 제목": "Record title",
  "기록 내용 (선택)": "Record notes (optional)",

  // Principles, Goals, Backlog, Records, Inbox
  "판단이 흔들릴 때 돌아오는 나의 기준과 역할": "Core principles and roles that anchor your decisions",
  "원칙 문서": "Principles",
  "핵심 가치": "Core Values",
  "역할": "Roles",
  "역할 목록": "Roles",
  "새 역할": "New role",
  "역할 추가": "Add role",
  "역할 한 줄": "Role statement",
  "이 역할로 무엇을 지키고 싶나요?": "What do you want to uphold in this role?",
  "연결 가치": "Linked values",
  "이 역할의 일": "Linked items",
  "톤": "Tone",
  "역할 점과 표시 톤에 쓰여요": "Used for role dots and indicators.",
  "방향 메모": "Direction Notes",
  "방향 기록": "Direction Notes",
  "방향 기록 편집": "Edit Direction Note",
  "새 방향 기록": "New Direction Note",
  "탐색 중": "Exploring",
  "확인됨": "Confirmed",
  "아직 남긴 방향 기록이 없어요.": "No direction notes yet.",
  "방향은 실행 결정이 아니며, ‘확인됨’으로 바꿔도 목표나 업무가 자동으로 생기지 않아요.":
    "Direction notes are reflections, not commitments; marking Confirmed does not auto-create tasks.",
  "제목 (예: 올해 제품 집중 방향)": "Title (e.g. Product focus this year)",
  "삶·사업·제품에서 탐색 중인 방향, 바꾼 기준, 보류한 이유": "Directions you are exploring, changed criteria, or reasons for pausing…",
  "이전 버전": "History",
  "새로 쓰기": "New draft",
  "새 버전으로 저장": "Save new version",
  "가족": "Family",
  "회사": "Team",
  "관리 ›": "Manage ›",
  "연결 없음": "Unlinked",
  "아직 적은 원칙이 없어요. 첫 원칙을 적어 보세요.": "No principles written yet. Write your first one.",
  "중요한 결정을 내릴 때 지키고 싶은 기준, 하지 않을 일, 집중할 방향을 적어 두세요.": "Write the standards, non-negotiables, and direction you want to hold onto.",
  "저장하면 새 버전으로 쌓이고 예전 버전은 그대로 남아요.": "Saving appends a new version; previous versions are preserved.",
  "지키고 싶은 핵심 가치를 순서대로 적어 보세요.": "List the core values you want to uphold in priority order.",
  "+ 핵심 가치 추가": "+ Add core value",
  "목표와 주간 계획을 묶어 줄 역할을 만들어 보세요.": "Create roles to group your goals and weekly focus.",
  "+ 역할 만들기": "+ Add role",
  "새 가치": "New value",
  "이 가치가 뜻하는 것": "What this value means to you",
  "역할을 지우지 않고 보관하면 지난 기록과 시간은 그대로 남고, 새 계획·목표에서만 빠져요. 필요할 때 언제든 복구할 수 있어요.":
    "Archiving a role preserves past history while hiding it from new plans and goals. You can restore it anytime.",
  "목표설정": "Goals",
  "구체적 · 측정 가능한 · 행동 지향적 · 현실적 · 시의 적절한": "Specific · Measurable · Action-oriented · Realistic · Time-bound",
  "목표 리스트": "Goals",
  "목표 이름 · Enter": "Goal title · Enter",
  "진행": "Active",
  "달성": "Achieved",
  "보류": "On hold",
  "포기": "Dropped",
  "기한 없음": "No due date",
  "기한": "Due",
  "목표 문장": "Goal statement",
  "측정 기준": "Metric",
  "목표값": "Target",
  "현재값": "Current",
  "단위": "Unit",
  "가치와 원칙": "Values & Principles",
  "연결 역할": "Linked Roles",
  "미연결": "Unlinked",
  "+ 고르기": "+ Select",
  "중간단계": "Milestones",
  "+ 중간단계 추가": "+ Add milestone",
  "내용": "Details",
  "반영 위치": "Linked to",
  "반영 안 함": "Not linked",
  "반영해도 원래 단계와 연결된 채로 남아요": "Linked items stay connected to this milestone.",
  "진행 근거": "Evidence",
  "자세히 ›": "Details ›",
  "이 상태의 목표가 없어요.": "No goals with this status.",
  "아직 선택한 목표가 없어요": "No goal selected",
  "+ 새 목표 만들기": "+ New goal",
  "아직 날짜를 안 정한 중요한 일": "Important tasks not yet scheduled to a date",
  "주요업무 리스트": "Backlog",
  "끝냄": "Done",
  "하고 싶은 일": "Add a backlog task…",
  "아직 주요업무가 없어요. 날짜 없이 하고 싶은 일을 여기에 모아 보세요.": "No backlog items yet. Collect unscheduled priorities here.",
  "아직 끝낸 주요업무가 없어요.": "No completed backlog items yet.",
  "날짜 정하기": "Schedule date",
  "날짜 빼기": "Clear date",
  "프로젝트로 바꾸기": "Convert to project task",
  "목표와 연결": "Link to goal",
  "연결 풀기": "Unlink",
  "다시 진행": "Reopen",
  "✓ 끝냄": "✓ Mark done",
  "나에게 일어난 일을 적어 두고 다시 꺼내 보는 곳": "Capture notes and observations to revisit later",
  "그룹": "Groups",
  "내 그룹": "My groups",
  "그룹 편집": "Edit groups",
  "새 그룹": "New group",
  "미결함": "Inbox",
  "말한 원문": "Voice notes",
  "다시 볼 기록": "Follow-ups",
  "기타": "Other",
  "기타 (그룹 없음)": "Other (no group)",
  "그룹 없음": "No group",
  "찾기 · 모든 기록의 제목·내용·위치": "Search titles, body, and locations…",
  "첨부 추가": "Attach files",
  "다음 확인": "Next check",
  "이날 남긴 기록이 없어요.": "No records on this day.",
  "아직 남긴 기록이 없어요.": "No records yet.",
  "찾는 글이 들어간 기록이 없어요.": "No matching records.",
  "+ 기록 남기기": "+ Add record",
  "직접 적음": "Manual",
  "미결함에서": "From Inbox",
  "메일에서": "From Mail",
  "미결함 · 머릿속에 있는 것을 다 꺼내 놓고 하나씩 갈 곳을 정해요": "Inbox · dump everything on your mind and triage one by one",
  "떠오르는 대로 적기 · 한 줄에 하나 · Enter로 저장, 정리는 나중에": "Write freely · one item per line · Enter to save, triage later",
  "정리 안 함": "Untriaged",
  "기다리는 일": "Waiting",
  "나중에 다시": "Later",
  "미결함을 모두 정리했어요.": "Inbox zero!",
  "정리 시간": "Triage times",
  "프로젝트 작업으로": "Move to Project",
  "프로젝트 고르기": "Choose project",
  "오늘 우선업무로": "Move to Today",
  "DAY · 순위는 직접": "Day · set rank later",
  "주요업무로": "Move to Backlog",
  "날짜 없이 하고 싶은 일": "Unscheduled priority",
  "예정일정으로": "Schedule Event",
  "날짜·시간 정하기": "Pick date & time",
  "목표 중간단계로": "Add as Milestone",
  "목표 고르기": "Choose goal",
  "기다리는 일로": "Mark Waiting",
  "언제 다시 볼지": "Set follow-up date",
  "기록으로 남기기": "Save as Record",
  "그룹 골라 보관": "Archive in a group",
  "버리기": "Discard",
  "목록에서 빼요": "Remove from inbox",

  // Projects
  "프로젝트 찾기": "Find project",
  "프로젝트 빠르게 찾기": "Quick find project…",
  "프로젝트 트리": "Project tree",
  "프로젝트 목록": "Projects",
  "새 프로젝트": "New project",
  "+ 새 프로젝트": "+ New project",
  "새 묶음": "New group",
  "보드": "Board",
  "목록": "List",
  "CLI 활동": "CLI Activity",
  "+ 새 작업": "+ New task",
  "필터": "Filter",
  "담당": "Assignee",
  "+ 담당": "+ Assignee",
  "담당자 지정": "Assign",
  "담당자 바꾸기": "Change assignee",
  "담당 비우기": "Clear assignees",
  "우선순위 지정": "Set priority",
  "우선순위 바꾸기": "Change priority",
  "단계 바꾸기": "Change stage",
  "마감일 지정": "Set due date",
  "마감일 바꾸기": "Change due date",
  "마감일 비우기": "Clear due date",
  "Alt+화살표로 단계와 순서를 옮길 수 있어요.": "Use Alt+Arrow keys to move between stages and reorder.",
  "담당 없음": "Unassigned",
  "지정 안 함": "Unassigned",
  "전체": "All",
  "나": "Me",
  "라벨": "Label",
  "완료한 작업 숨기기": "Hide done tasks",
  "취소한 작업도 보기": "Include cancelled",
  "보관한 작업도 보기": "Include archived",
  "필터 지우기": "Clear filters",
  "프로젝트 완료 처리": "Mark project done",
  "진행으로 되돌리기": "Reopen project",
  "프로젝트 설정": "Project settings",
  "← 프로젝트로 돌아가기": "← Back to project",
  "할 일": "To Do",
  "작업": "Task",
  "검토": "Review",
  "완료": "Done",
  "구상": "Idea",
  "+ 작업 추가": "+ Add task",
  "작업 제목 · Enter로 추가": "Task title · Enter to add",
  "우선": "Prio",
  "우선순위": "Priority",
  "마감": "Due",
  "마감일": "Due date",
  "시작일": "Start date",
  "번호": "Key",
  "제목": "Title",
  "하위": "Sub",
  "묶음": "Group",
  "+ 하위 항목 추가": "+ Add sub-item",
  "열림": "Open",
  "다음 할 일": "Next task",
  "단계로 옮기기": "Move to stage",
  "↑ 위로 (Alt+↑)": "↑ Move up (Alt+↑)",
  "↓ 아래로 (Alt+↓)": "↓ Move down (Alt+↓)",
  "↑ 위로": "↑ Move up",
  "↓ 아래로": "↓ Move down",
  "맨 위로": "Move to top",
  "상세 열기": "Open details",
  "완료 열 접기": "Collapse Done column",
  "완료 열 펼치기": "Expand Done column",
  "아직 프로젝트가 없어요.": "No projects yet.",
  "아직 열 수 있는 프로젝트가 없어요.": "No projects yet.",
  "프로젝트를 불러오는 중…": "Loading projects…",
  "묶음 현황을 불러오는 중…": "Loading group overview…",
  "여기로 끌어 놓거나 아래에서 추가하세요.": "Drop a card here or add one below.",
  "필터에 맞는 작업이 없어요.": "No tasks match the current filter.",
  "새 작업": "New task",
  "보관": "Archived",
  "보관됨": "Archived",
  "보관하기": "Archive",
  "보관 풀기": "Unarchive",
  "취소됨": "Cancelled",
  "링크 복사": "Copy link",
  "링크를 복사했어요.": "Link copied.",
  "우선업무로 보내기": "Send to Day",
  "오늘 우선업무에 있음": "In Today's Priorities",
  "전체 화면으로 열기": "Open full page",
  "✕ 취소로 표시": "✕ Mark cancelled",
  "취소 되돌리기": "Restore task",
  "설명": "Description",
  "눌러서 설명을 적어 보세요.": "Click to add a description…",
  "하위 작업": "Subtasks",
  "+ 하위 작업": "+ Subtask",
  "하위 작업이 없어요.": "No subtasks yet.",
  "하위 작업 제목 · Enter": "Subtask title · Enter",
  "관계": "Relations",
  "이 일이 막고 있음 (후속)": "Blocks",
  "이 일을 막고 있음 (선행)": "Blocked by",
  "활동": "Activity",
  "댓글": "Comments",
  "변경": "Changes",
  "이전 활동 더 보기": "Load older activity",
  "아직 댓글이 없어요.": "No comments yet.",
  "변경 기록이 없어요.": "No changes recorded.",
  "아직 활동이 없어요.": "No activity yet.",
  "댓글 남기기 · @로 구성원 부르기": "Write a comment · @ to mention",
  "마일스톤": "Milestone",
  "공유": "Sharing",
  "이 공간의 구성원이 볼 수 있어요": "Visible to workspace members",
  "예상": "Estimate",
  "시간": "h",
  "단계": "Stages",
  "보드의 열 · 끌어서 순서 바꾸기": "Board columns · drag to reorder",
  "+ 단계 추가": "+ Add stage",
  "단계 이름": "Stage name",
  "이름·설명·한도 고치기": "Edit name, hint & WIP limit",
  "동시 한도": "WIP limit",
  "완료로 셈": "Counts as done",
  "표시만 해요. 넘어도 막지 않아요.": "Soft indicator only — does not block moves.",
  "공유와 공개": "Sharing & Visibility",
  "팀 전체 공개": "Workspace-wide",
  "지정 팀원만 공개": "Selected members only",
  "워크스페이스 모든 구성원이 이 프로젝트와 작업을 보고 고칠 수 있어요.":
    "All workspace members can view and edit this project and its tasks.",
  "선택한 팀원과 워크스페이스 소유자만 보고 고칠 수 있어요.":
    "Only selected members and workspace owners can view and edit.",
  "접근할 수 있는 팀원": "Members with access",
  "소유자 · 항상 접근": "Owner · always has access",
  "공유 설정을 저장했어요.": "Sharing settings saved.",
  "공유 설정을 불러오지 못했어요.": "Failed to load sharing settings.",
  "보관·삭제": "Archive & Delete",
  "이 프로젝트": "This project",
  "공용": "Workspace",
  "새 라벨 이름": "New label name",
  "아직 라벨이 없어요.": "No labels yet.",
  "새 문서 제목": "New document title",
  "+ 문서 만들기": "+ Create doc",
  "전체 위키 열기 ↗": "Open full Wiki ↗",
  "위키를 불러오는 중…": "Loading wiki…",
  "이 프로젝트에 연결된 마크다운 문서가 아직 없어요.": "No Markdown documents linked to this project yet.",
  "CLI 연동 토큰 설정": "Configure CLI token",
  "활동 기록을 불러오는 중…": "Loading activity…",
  "아직 수집된 Claude Code · Codex · Git 활동이 없어요. 설정에서 CLI 토큰을 발급해 연결해 보세요.":
    "No Claude Code, Codex, or Git activity recorded yet. Create a CLI token in Settings to connect.",

  // Wiki & Approval Queue
  "문서함": "Documents",
  "+ 새 문서": "+ New doc",
  "새 마크다운 문서": "New Markdown Document",
  "문서 제목": "Document title",
  "문서 경로": "Document path",
  "예: API 설계 메모": "e.g. API Architecture Notes",
  "L2 지식 (Entities · Guides · Personas)": "L2 Knowledge (Entities · Guides · Personas)",
  "L1 브리핑 (AI 세션 프롬프트)": "L1 Briefing (AI Session Prompt)",
  "L3 원본 기록 (append-only)": "L3 Chronicle (append-only)",
  "프로젝트 연결 없음": "No linked project",
  "문서를 선택해 주세요": "Select a document",
  "문서 · #태그 찾기": "Search docs & #tags",
  "위키 문서 찾기": "Search wiki documents",
  "위키 폴더 트리": "Wiki folder tree",
  "위키 도구": "Wiki tools",
  "문서 도구 모음": "Document toolbar",
  "문서 본문": "Document body",
  "문서 작업": "Document actions",
  "위키 문서함": "Wiki documents",
  "위키 지식 정보": "Wiki inspector",
  "편집": "Edit",
  "읽기": "Read",
  "그래프·정보": "Graph & Info",
  "정보 닫기": "Hide Info",
  "지식 그래프 · 정보": "Graph & Info",
  "지식 그래프 · 정보 닫기": "Hide Graph & Info",
  "승인함": "Approval Queue",
  "통합": "Unified",
  "분할": "Split",
  "승인 대기": "Pending",
  "반영 완료": "Applied",
  "되돌림 완료": "Reverted",
  "거절됨": "Rejected",
  "체크해 승인한 항목만 ledger와 위키에 반영됩니다. 반영 후에도 버튼 한 번으로 되돌릴 수 있어요.":
    "Only checked items are applied to your ledger and wiki. Any applied bundle can be reverted in one click.",
  "도착한 변경 제안이 없어요": "No pending proposals",
  "AI 신년계획 부트스트랩이나 MCP accord_propose_dream으로 제안을 올려 보세요.":
    "Stage a proposal from 1-Min AI Bootstrap or MCP accord_propose_dream.",
  "위키 문서": "Wiki doc",
  "신년 목표": "Goal",
  "프로젝트 생성": "New project",
  "역할 생성": "New role",
  "한도": "WIP",
  "막힘 ·": "Blocked ·",
  "막힘": "Blocked",
  "속성": "Properties",
  "속성 ▾": "Properties ▾",
  "속성 ▴": "Properties ▴",
  "속성▾": "Properties ▾",
  "속성▴": "Properties ▴",
  "속성 접기 ▴": "Hide properties ▴",
  "계층": "Layer",
  "분류": "Category",
  "예산": "Budget",
  "분량": "Size",
  "태그": "Tags",
  "L1 브리핑": "L1 Briefing",
  "L2 지식": "L2 Knowledge",
  "L3 원본": "L3 Chronicle",
  "L1 브리핑 (불변)": "L1 Briefing (immutable)",
  "L2 지식 (불변)": "L2 Knowledge (immutable)",
  "L3 원본 (불변)": "L3 Chronicle (immutable)",
  "일반": "General",
  "AI 신년계획 세팅": "AI 1-Min Bootstrap",
  "AI 대화 1분 신년계획": "1-Min AI Bootstrap",
  "AI 브리핑 프롬프트 복사": "Copy L1 Briefing Prompt",
  "AI 프롬프트 복사": "Copy AI Prompt",
  "L1 브리핑 복사": "Copy L1 Briefing",
  "+ L3 원본 기록": "+ Log L3 Entry",
  "+ L3 원본 기록 덧붙이기": "+ Append L3 Entry",
  "+ 원본 기록": "+ Log Entry",
  "+ 기록": "+ Log",
  ".md 가져오기": "Import .md",
  ".md 파일 가져오기": "Import .md Files",
  ".md ZIP 내보내기": "Export .md ZIP",
  "전체 위키 .zip 내려받기": "Export Wiki (.zip)",
  "로컬 볼트 동기화": "Sync Local Vault",
  "아직 문서가 없어요": "No documents yet",
  "아직 선택된 문서가 없어요": "No document selected",
  "문서를 불러오는 중…": "Loading documents…",
  "왼쪽에서 + 새 문서를 만들거나 .md 파일을 끌어다 놓아 보세요.":
    "Create a new doc on the left or drag and drop .md files here.",
  ".md 파일을 끌어다 놓거나 ⋯ 메뉴에서 AI 신년계획을 시작해 보세요.":
    "Drop .md files here or open the ⋯ menu to run 1-Min AI Bootstrap.",
  "맞는 문서가 없어요": "No matching documents",
  "그래프": "Graph",
  "연결": "Links",
  "목차": "Outline",
  "이력": "History",
  "전역": "Global",
  "로컬": "Local",
  "현재 문서": "Local",
  "노드를 눌러 이동하거나 끌어 배치할 수 있어요.": "Click a node to open it or drag to rearrange.",
  "이 문서를 가리키는 노트가 아직 없어요.": "No notes link to this document yet.",
  "연결된 프로젝트 작업이 없어요.": "No linked project tasks.",
  "목차가 없어요": "No outline",
  "문서에 제목(#)을 넣으면 자동으로 잡힙니다.": "Add Markdown headings (#) to generate an outline.",
  "깨진 링크가 없어요.": "No broken wikilinks.",
  "모든 문서가 연결되어 있어요.": "All documents are connected.",
  "개정 이력 (사람 vs AI)": "Revision History (Human vs AI)",
  "이력이 없어요.": "No revisions yet.",
  "사람": "Human",
  "복원": "Restore",
  "버전 이력": "Revision history",
  "백링크": "Backlinks",
  "나가는 링크": "Outgoing links",
  "원클릭 되돌리기": "One-click revert",
  "대기 중인 제안이 없어요.": "No pending proposals.",
  "코드를 복사했어요.": "Code copied.",
  "L1 브리핑 + ledger 프롬프트를 복사했어요.": "Copied L1 briefing + ledger prompt.",
  "L1 브리핑을 아직 불러오지 못했어요.": "L1 briefing is still loading.",
  "복사에 실패했어요.": "Failed to copy.",
  "문서를 지웠어요.": "Document deleted.",
  "L3 원본에 보관하고 정리 제안을 승인함에 올렸어요.": "Saved to L3 Chronicle and staged a proposal in Approval Queue.",
  "부트스트랩 분석에 실패했어요.": "Failed to parse bootstrap response.",
  "제안을 반영하지 못했어요.": "Failed to apply proposal.",
  "반영한 변경 묶음을 원래대로 되돌렸어요.": "Reverted the applied proposal bundle.",
  "되돌리기에 실패했어요.": "Failed to revert proposal.",
  "제안을 거절했어요.": "Proposal rejected.",
  "거절하지 못했어요.": "Failed to reject proposal.",
  "L3 원본 기록에 실패했어요.": "Failed to append L3 entry.",

  // ChronicleModals (Bootstrap & QuickEpisode)
  "AI 대화로 1분 만에 위키 + 신년 계획 세팅": "Bootstrap Wiki & Plan from AI Chats in 1 Min",
  "기존 AI 대화를 L3 원본 기록에 보관하고, L1 브리핑 · ledger · L2 위키 정리 제안을 승인함에 올립니다.":
    "Archives your AI chat summary into L3 Chronicle and stages L1 briefing, ledger, and L2 wiki updates in the Approval Queue.",
  "바로 덮어쓰지 않아요. 승인함에서 체크한 항목만 반영됩니다.":
    "Nothing is overwritten automatically. Only checked items in the Approval Queue are applied.",
  "정리 분석 중…": "Analyzing…",
  "L3 저장 및 제안 미리보기": "Save to L3 & Preview Proposal",
  "1단계 · 추출 프롬프트 복사": "Step 1 · Copy Extraction Prompt",
  "프롬프트 보기": "Show prompt",
  "프롬프트 복사": "Copy prompt",
  "추출 프롬프트를 복사했어요. ChatGPT·Claude·Gemini에 붙여넣어 보세요.":
    "Copied extraction prompt. Paste it into ChatGPT, Claude, or Gemini.",
  "프롬프트 복사에 실패했어요.": "Failed to copy prompt.",
  "2단계 · AI 답변 붙여넣기 (L3 원본 저장 → 승인함 미리보기)":
    "Step 2 · Paste AI Response (Archive to L3 → Stage Proposal)",
  "예시 채우기": "Fill sample",
  "예시 답변을 채웠어요. 바로 분석해 볼 수 있어요.": "Filled sample response. Ready to preview.",
  "AI가 정리해 준 Markdown 또는 JSON 답변을 여기에 그대로 붙여넣으세요…":
    "Paste the Markdown or JSON response from your AI chat here…",
  "비교 보기 방식": "Diff view mode",
  "L3 일일 원본 기록 덧붙이기": "Append L3 Daily Chronicle Entry",
  "오늘 날짜의 불변 원본 기록(30-Chronicle/YYYY-MM-DD.md) 끝에 시간순으로 추가합니다.":
    "Appends chronologically to today's append-only log (30-Chronicle/YYYY-MM-DD.md).",
  "기록 중…": "Logging…",
  "L3 원본에 추가": "Append to L3",
  "decision (결정)": "decision",
  "correction (교정·교훈)": "correction",
  "frustration (막힘·주의)": "frustration",
  "observation (관찰)": "observation",
  "session_summary (세션 요약)": "session_summary",
  "프로젝트 선택 (선택)": "Select project (optional)",
  "한 줄 제목 (예: Pure Blood 단일 바이너리 전환 확정)": "Short title (e.g. Shipped Approval Queue transaction lock)",
  "사실과 근거": "Facts & Context",
  "사실과 근거를 적어 주세요…": "Write concrete facts and context…",

  // Settings, SyncTokens & WorkspaceAdmin
  "워크스페이스 · 테마": "Workspace & Theme",
  "워크스페이스, Astryx 테마, 하루 일정과 에이전트 연결을 한곳에서 관리합니다.":
    "Manage workspace, Astryx theme, daily schedule, and agent connections in one place.",
  "내 계정": "Account",
  "하루와 화면": "Day & Display",
  "백업": "Backup",
  "백업 · 내보내기": "Backup & Export",
  "동기화 토큰": "Sync Tokens",
  "에이전트 · CLI / MCP": "Agent · CLI / MCP",
  "에이전트 · CLI / MCP 토큰": "Agent · CLI / MCP Tokens",
  "구성원": "Members",
  "구성원과 권한": "Members & Permissions",
  "CLI / MCP 연결": "CLI & MCP",
  "종류": "Type",
  "개인 · 나만 봄": "Personal · private to you",
  "공간 잠금": "Workspace Lock",
  "열림 · 구성원이 쓸 수 있어요": "Unlocked · members have access",
  "잠김 · 구성원 열람·수정 중지됨": "Locked · member access paused",
  "워크스페이스 잠그기": "Lock workspace",
  "Astryx 디자인 테마": "Astryx Theme",
  "Neutral · 미니멀 무채색": "Neutral · minimal monochrome",
  "Stone · 차분한 스톤": "Stone · calm stone",
  "화면 모드": "Appearance",
  "라이트": "Light",
  "다크": "Dark",
  "시스템": "System",
  "시스템 설정 따르기": "Follow system",
  "로컬 계정": "Local account",
  "Google 연결됨": "Google connected",
  "이름 저장": "Save name",
  "현재 비밀번호": "Current password",
  "새 비밀번호 (8자 이상)": "New password (8+ chars)",
  "비밀번호 변경": "Change password",
  "비밀번호 설정": "Set password",
  "근무 요일": "Work days",
  "근무 시간": "Work hours",
  "정리 시간 없음": "No triage times",
  "+ 시각": "+ Time",
  "정리 시간은 미결함을 정리하는 때예요. 근무 시간은 내 작업의 이번 주 빈 시간을 셀 때 써요.":
    "Triage times remind you to clear your inbox; work hours define your daily schedule window.",
  "외부 위키 주소": "External Wiki URL",
  "비워 두면 내장 위키를 사용해요": "Leave blank to use built-in Wiki",
  "위키 열기 ↗": "Open Wiki ↗",
  "위키 열기": "Open Wiki",
  "월간 보기": "Month view",
  "시작 화면": "Start page",
  "처음 열 때 이동할 화면": "Landing page when opening Accord",
  "오늘 (DAY)": "Today (Day)",
  "이번 주 (WEEK)": "This week (Week)",
  "이번 달 (MONTH)": "This month (Month)",
  "주 시작 요일": "Week starts on",
  "주간·월간·미니 달력에 적용": "Applies to Week, Month, and mini calendar",
  "사이드바": "Sidebar",
  "접어 두기": "Collapsed by default",
  "데이터 내보내기 · 인쇄": "Export & Print",
  "백업 · 이동": "Export",
  "JSON 전체 내보내기": "Export JSON",
  "CSV 내보내기": "Export CSV",
  "인쇄 / PDF": "Print / PDF",
  "JSON 파일로 내려받았어요.": "Downloaded JSON export.",
  "CSV 파일로 내려받았어요.": "Downloaded CSV export.",
  "내보내지 못했어요.": "Export failed.",
  "역할·가치·원칙·목표·주간 기준·업무·일정·기록을 한 번에 내려받습니다.":
    "Downloads roles, values, principles, goals, weekly focus, tasks, events, and records.",
  "Claude Code, Codex, Git 훅 및 MCP 클라이언트(`/api/mcp`)가 이 워크스페이스의 위키·작업·CLI 활동에 접근할 때 쓰는 전용 토큰입니다.":
    "Workspace-scoped tokens for Claude Code, Codex, Git hooks, and MCP clients (`/api/mcp`).",
  "예: Claude Code / MCP": "e.g. Claude Code / MCP",
  "읽기 + 쓰기": "Read + Write",
  "읽기 전용": "Read-only",
  "30일": "30 days",
  "90일": "90 days",
  "365일": "365 days",
  "토큰 발급": "Create token",
  "동기화 토큰을 발급했어요.": "Sync token created.",
  "동기화 토큰을 복사했어요.": "Sync token copied.",
  "토큰을 폐기했어요.": "Token revoked.",
  "토큰을 발급하지 못했어요.": "Failed to create token.",
  "토큰을 폐기하지 못했어요.": "Failed to revoke token.",
  "동기화 토큰 목록을 불러오지 못했어요.": "Failed to load sync tokens.",
  "활성": "Active",
  "폐기됨": "Revoked",
  "폐기": "Revoke",
  "미사용": "Never used",
  "초대 안내 복사": "Copy invite guide",
  "초대 안내 문구와 접속 주소를 복사했어요.": "Copied invite guide and sign-in URL.",
  "+ 초대": "+ Invite",
  "초대하기": "Send invite",
  "초대함": "Invited",
  "주인": "Owner",
  "구성원으로 바꾸기": "Change to Member",
  "주인으로 바꾸기": "Change to Owner",
  "나가기": "Leave",
  "내보내기": "Remove",
  "개인 워크스페이스는 나만 봐요. 함께 쓰려면 팀 워크스페이스를 만들어 초대해 주세요.":
    "Personal workspaces are private. Create a team workspace to invite collaborators.",
  "초대는 7일간 유효해요. 초대받은 사람이 해당 이메일 주소로 가입하거나 로그인하면 워크스페이스에 합류해요.":
    "Invites expire in 7 days. Invitees join automatically when signing up or signing in with that email.",
  "구성원을 불러오지 못했어요.": "Failed to load members.",
  "이 공간에 작성한 플래너·일정·기록, 프로젝트, 위키 문서는 구성원이 함께 볼 수 있습니다. 나만 볼 내용은 개인 워크스페이스에서 작성해 주세요.":
    "Planner items, projects, and wiki notes in this workspace are shared with all members. Use your Personal workspace for private notes.",

  // Errors & status helpers
  "다른 곳에서 먼저 바뀌어서 새로 불러왔어요.": "Updated elsewhere; refreshed with latest data.",
  "값이 올바르지 않아 저장하지 못했어요.": "Invalid input; could not save.",
  "설정 저장은 아직 준비 중이에요.": "Settings persistence is unavailable.",
  "설정을 불러오지 못했어요.": "Failed to load settings.",
  "찾을 수 없어요. 지워졌거나 열 수 없는 항목이에요.": "Not found. The item may have been deleted or is inaccessible.",
  "잠긴 워크스페이스라 열 수 없어요.": "This workspace is locked.",
  "내 값으로 다시 저장": "Overwrite with my changes",
};

const MONTHS_EN = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function translateDuration(s: string): string {
  return s
    .replace(/(\d+)시간\s*(\d+)분/g, "$1h $2m")
    .replace(/(\d+)시간/g, "$1h")
    .replace(/(\d+)분/g, "$1m");
}

/** Translate a single UI text fragment from Korean to English when lang === 'en'. */
export function translateText(raw: string): string {
  const lead = raw.match(/^\s*/)?.[0] ?? "";
  const trail = raw.match(/\s*$/)?.[0] ?? "";
  const trimmed = raw.trim();
  if (!trimmed || !/[가-힣]/.test(trimmed)) return raw;

  const hit = EXACT[trimmed];
  if (hit) return lead + hit + trail;

  let out = trimmed;

  // Dynamic patterns
  const patterns: [RegExp, (...args: string[]) => string][] = [
    [/^\+ 못 끝낸 일 (\d+)$/, (_, n) => `+ Unfinished (${n})`],
    [/^승인함 \((\d+)\)$/, (_, n) => `Approvals (${n})`],
    [/^선택 항목 반영 \((\d+)\/(\d+)\)$/, (_, a, b) => `Apply selected (${a}/${b})`],
    [/^선택한 (\d+)건을 ledger와 위키에 반영했어요\.$/, (_, n) => `Applied ${n} selected item(s) to ledger and wiki.`],
    [/^완료 · 보관함 \((\d+)\)$/, (_, n) => `Done & Archived (${n})`],
    [/^하위 항목 \((\d+)\)$/, (_, n) => `Sub-items (${n})`],
    [/^묶음 안 열린 작업 모아보기 \((\d+)\)$/, (_, n) => `Open tasks in group (${n})`],
    [/^프로젝트 위키 \((\d+)\)$/, (_, n) => `Project Wiki (${n})`],
    [/^CLI · 에이전트 활동 \((\d+)\)$/, (_, n) => `CLI & Agent Activity (${n})`],
    [/^지식 그래프 \((\d+)\)$/, (_, n) => `Knowledge Graph (${n})`],
    [/^백링크 \((\d+)\)$/, (_, n) => `Backlinks (${n})`],
    [/^연결된 작업 \((\d+)\)$/, (_, n) => `Linked Tasks (${n})`],
    [/^깨진 위키링크 \((\d+)\)$/, (_, n) => `Broken Wikilinks (${n})`],
    [/^고립된 문서 \((\d+)\)$/, (_, n) => `Orphan Notes (${n})`],
    [/^한도 (\d+)$/, (_, n) => `WIP ${n}`],
    [/^이전 완료 (\d+)건 더 보기$/, (_, n) => `Show ${n} more completed`],
    [/^완료 작업 모두 보관 \((\d+)건\)$/, (_, n) => `Archive all done (${n})`],
    [/^\+(\d+)건 더$/, (_, n) => `+${n} more`],
    [/^(\d+)건$/, (_, n) => `${n} items`],
    [/^(\d+)개 고름$/, (_, n) => `${n} selected`],
    [/^(\d+)개 역할$/, (_, n) => `${n} roles`],
    [/^(\d+)개 미결함에 넣기$/, (_, n) => `Add ${n} items to Inbox`],
    [/^미결함 (\d+)$/, (_, n) => `Inbox ${n}`],
    [/^작업 (\d+)$/, (_, n) => `${n} tasks`],
    [/^목표 (\d+)$/, (_, n) => `Goals ${n}`],
    [/^역할 (\d+)$/, (_, n) => `Roles ${n}`],
    [/^프로젝트 (\d+)$/, (_, n) => `Projects ${n}`],
    [/^목표 (\d+) · 역할 (\d+)$/, (_, g, r) => `Goals ${g} · Roles ${r}`],
    [/^(\d+)일 남음$/, (_, n) => `${n}d left`],
    [/^(\d+)일 지남$/, (_, n) => `${n}d overdue`],
    [/^(\d+)일째$/, (_, n) => `Day ${n}`],
    [/^(\d+)일 넘은 것 (\d+)$/, (_, d, n) => `${n} older than ${d}d`],
    [/^(\d{4})년 (\d{1,2})월$/, (_, y, m) => `${MONTHS_EN[Number(m)] ?? m} ${y}`],
    [/^(\d{4})년 (\d{1,2})월 ▾$/, (_, y, m) => `${MONTHS_EN[Number(m)] ?? m} ${y} ▾`],
    [/^(\d{1,2})월 (\d{1,2})일\s*[–-]\s*(\d{1,2})월 (\d{1,2})일$/, (_, m1, d1, m2, d2) => `${MONTHS_EN[Number(m1)]} ${d1} – ${MONTHS_EN[Number(m2)]} ${d2}`],
    [/^(\d{1,2})월 (\d{1,2})일\s*[–-]\s*(\d{1,2})일$/, (_, m1, d1, d2) => `${MONTHS_EN[Number(m1)]} ${d1}–${d2}`],
    [/^이번 주 · (\d{4})년 (\d+)주$/, (_, y, w) => `This week · ${y} W${w}`],
    [/^지난주 · (\d{4})년 (\d+)주$/, (_, y, w) => `Last week · ${y} W${w}`],
    [/^다음 주 · (\d{4})년 (\d+)주$/, (_, y, w) => `Next week · ${y} W${w}`],
    [/^(\d{4})년 (\d+)주$/, (_, y, w) => `${y} W${w}`],
    [/^이번 주 · (\d+)주$/, (_, w) => `This week · W${w}`],
    [/^지난주 · (\d+)주$/, (_, w) => `Last week · W${w}`],
    [/^다음 주 · (\d+)주$/, (_, w) => `Next week · W${w}`],
    [/^(\d+)주$/, (_, w) => `W${w}`],
    [/^계획\s+(.+?)\s*·\s*완료\s+(.+)$/, (_, p, d) => `Planned ${translateDuration(p)} · Done ${d}`],
    [/^계획\s+(.+)$/, (_, p) => `Planned ${translateDuration(p)}`],
    [/^실제\s+(.+)$/, (_, a) => `Actual ${translateDuration(a)}`],
    [/^완료\s+(.+)$/, (_, d) => `Done ${d}`],
    [/^이날 기록 (\d+)건$/, (_, n) => `${n} notes on this day`],
    [/^그날 기록 (\d+)건$/, (_, n) => `${n} records on this day`],
    [/^이월 (\d+)회$/, (_, n) => `Deferred ×${n}`],
    [/^확인 (\d{2}\/\d{2})$/, (_, md) => `Check ${md}`],
    [/^막힘 (\d+)$/, (_, n) => `Blocked ${n}`],
    [/^막힘 · (.+)$/, (_, rest) => `Blocked · ${rest}`],
    [/^필터 · (.+)$/, (_, rest) => `Filter · ${rest}`],
    [/^묶기 · (.+)$/, (_, rest) => `Group · ${EXACT[rest] ?? rest}`],
    [/^구성원과 권한 · (.+)$/, (_, rest) => `Members & Permissions · ${rest}`],
    [/^팀 · (\d+)명$/, (_, n) => `Team · ${n} members`],
    [/^본인 · (.+)$/, (_, email) => `You · ${email}`],
    [/^권한 (읽기 전용|읽기\+쓰기) · 발급 (.+?) · 만료 (.+?) · 마지막 사용 (.+)$/, (_, sc, c, e, l) =>
      `Scope ${sc === "읽기 전용" ? "Read-only" : "Read+Write"} · Created ${c} · Expires ${e} · Last used ${EXACT[l] ?? l}`],
    [/^✓ (.+)$/, (_, rest) => `✓ ${EXACT[rest] ?? rest}`],
    [/^• (.+)$/, (_, rest) => `• ${EXACT[rest] ?? rest}`],
    [/^↻ (.+)$/, (_, rest) => `↻ ${EXACT[rest] ?? rest}`],
    [/^진행 (\d+)$/, (_, n) => `Active ${n}`],
    [/^달성 (\d+)$/, (_, n) => `Achieved ${n}`],
    [/^보류 (\d+)$/, (_, n) => `On hold ${n}`],
    [/^포기 (\d+)$/, (_, n) => `Dropped ${n}`],
    [/^끝냄 (\d+)$/, (_, n) => `Done ${n}`],
    [/^전체 (\d+)$/, (_, n) => `All ${n}`],
    [/^탐색 중 (\d+)$/, (_, n) => `Exploring ${n}`],
    [/^확인됨 (\d+)$/, (_, n) => `Confirmed ${n}`],
    [/^(\d{1,2})월 (\d{1,2})일 추가$/, (_, m, d) => `Add to ${MONTHS_EN[Number(m)]} ${d}`],
    [/^Day · (\d{4})년 (\d{1,2})월 (\d{1,2})일 ([월화수목금토일]요일)$/, (_, y, m, d, wd) => `Day · ${EXACT[wd] ?? wd}, ${MONTHS_EN[Number(m)]} ${d}, ${y}`],
    [/^(\d{4})년 (\d{1,2})월 (\d{1,2})일 ([월화수목금토일]요일)$/, (_, y, m, d, wd) => `${EXACT[wd] ?? wd}, ${MONTHS_EN[Number(m)]} ${d}, ${y}`],
    [/^(\d{4})년 (\d{1,2})월 (\d{1,2})일$/, (_, y, m, d) => `${MONTHS_EN[Number(m)]} ${d}, ${y}`],
    [/^오늘 \((\d{2}\.\d{2})\)$/, (_, md) => `Today (${md})`],
    [/^내일 \((\d{2}\.\d{2})\)$/, (_, md) => `Tomorrow (${md})`],
    [/^다음 주 월 \((\d{2}\.\d{2})\)$/, (_, md) => `Next Mon (${md})`],
    [/^음 (\d+\.\d+)$/, (_, md) => `Lunar ${md}`],
    [/^(L[123]) · 불변$/, (_, layer) => `${layer} · Immutable`],
    [/^([\d,]+) \/ ([\d,]+)자$/, (_, a, b) => `${a} / ${b} chars`],
    [/^(.+)에서 참조 · 눌러서 생성$/, (_, src) => `Referenced in ${src} · click to create`],
    [/^(작업|할 일|위키 문서|신년 목표|프로젝트 생성|프로젝트|역할 생성|역할)\s*\/\s*(.+)$/, (_, kind, rest) => `${EXACT[kind] ?? kind} / ${rest}`],
    [/^(.+) 워크스페이스는 잠겨 있어요$/, (_, name) => `${name} workspace is locked`],
    [/^「(.+)」에 맞는 항목이 없어요\.$/, (_, q) => `No results for "${q}".`],
    [/^"(.+)"에 맞는 항목이 없어요\.$/, (_, q) => `No items matching "${q}".`],
  ];

  for (const [re, fn] of patterns) {
    if (re.test(out)) {
      out = out.replace(re, (...args) => fn(...args.slice(0, -2)));
      return lead + out + trail;
    }
  }

  // Duration-only fragments like "5시간 30분", "/ 5시간", "5시간 30분 / 5시간"
  if (/^(\/\s*)?\d+시간(\s*\d+분)?(\s*\/\s*\d+시간(\s*\d+분)?)?$/.test(out) || /^(\/\s*)?\d+분$/.test(out)) {
    return lead + translateDuration(out) + trail;
  }

  return raw;
}

const origTextMap = new WeakMap<Text, string>();
const origAttrMap = new WeakMap<Element, Map<string, string>>();
const ATTRS = ["placeholder", "title", "aria-label"] as const;
type TranslatableAttr = (typeof ATTRS)[number];

function shouldSkipSubtree(el: Element | null): boolean {
  if (!el) return true;
  const tag = el.tagName;
  if (tag === "SCRIPT" || tag === "STYLE" || tag === "CODE" || tag === "PRE") return true;
  if (el.closest("[data-no-i18n='true'], .wk-prose, pre, code")) return true;
  return false;
}

function shouldSkipTextParent(el: Element | null): boolean {
  if (!el) return true;
  if (el.tagName === "TEXTAREA") return true;
  return shouldSkipSubtree(el);
}

function applyAttribute(el: Element, attr: TranslatableAttr, lang: Lang) {
  const val = el.getAttribute(attr);
  if (val === null) return;
  let map = origAttrMap.get(el);
  if (lang === "en") {
    if (!map) { map = new Map(); origAttrMap.set(el, map); }
    if (!map.has(attr) || /[가-힣]/.test(val)) map.set(attr, val);
    const next = translateText(map.get(attr)!);
    if (val !== next) el.setAttribute(attr, next);
  } else if (map?.has(attr)) {
    const orig = map.get(attr)!;
    if (val !== orig) el.setAttribute(attr, orig);
  }
}

function applyNode(node: Node, lang: Lang) {
  if (node.nodeType === Node.TEXT_NODE) {
    const t = node as Text;
    if (shouldSkipTextParent(t.parentElement)) return;
    if (lang === "en") {
      if (!origTextMap.has(t)) origTextMap.set(t, t.data);
      const src = origTextMap.get(t)!;
      const next = translateText(src);
      if (t.data !== next) t.data = next;
    } else if (origTextMap.has(t)) {
      const orig = origTextMap.get(t)!;
      if (t.data !== orig) t.data = orig;
    }
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as Element;
  if (shouldSkipSubtree(el)) return;

  // Translate placeholder / title / aria-label even on TEXTAREA before skipping its text children.
  for (const attr of ATTRS) {
    applyAttribute(el, attr, lang);
  }
  if (el.tagName === "TEXTAREA") return;

  for (let child = el.firstChild; child; child = child.nextSibling) {
    applyNode(child, lang);
  }
}

/** Reactive DOM i18n bridge: zero overhead in Korean, instant lossless Korean<->English switching in English. */
export function I18nBridge() {
  const lang = useLang();

  useEffect(() => {
    document.documentElement.lang = lang;
    const root = document.body;
    if (!root) return;

    let applying = false;
    const run = (target: Node) => {
      if (applying) return;
      applying = true;
      try { applyNode(target, lang); }
      finally { applying = false; }
    };

    run(root);
    if (lang !== "en") return;

    const mo = new MutationObserver((mutations) => {
      if (applying) return;
      applying = true;
      try {
        for (const m of mutations) {
          if (m.type === "characterData" && m.target.nodeType === Node.TEXT_NODE) {
            const t = m.target as Text;
            if (!shouldSkipTextParent(t.parentElement)) {
              if (/[가-힣]/.test(t.data)) origTextMap.set(t, t.data);
              const next = translateText(t.data);
              if (t.data !== next) t.data = next;
            }
          } else if (m.type === "attributes" && m.target.nodeType === Node.ELEMENT_NODE && m.attributeName) {
            const el = m.target as Element;
            if (!shouldSkipSubtree(el) && (ATTRS as readonly string[]).includes(m.attributeName)) {
              applyAttribute(el, m.attributeName as TranslatableAttr, lang);
            }
          } else if (m.type === "childList") {
            m.addedNodes.forEach((n) => applyNode(n, lang));
          }
        }
      } finally {
        applying = false;
      }
    });

    mo.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "title", "aria-label"],
    });
    return () => mo.disconnect();
  }, [lang]);

  return null;
}
