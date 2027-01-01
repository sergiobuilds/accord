# human-harness Specification

## Purpose

Accord의 1번 기둥인 인간 하네스는 AI를 전혀 쓰지 않아도 완전한 가치 중심 플래너로 작동하며, 3-기둥 UI(플래너 · 프로젝트 · 위키) 안에서 AI를 연결했을 때 인간의 판단·핵심 가치·원칙과 역할을 최상위 기준으로 고정한다.

## Requirements

### Requirement: Top-Down Value-Centered Planner Cascade
The system SHALL organize personal and team execution top-down from 10 Core Values, Principles and unlimited Roles, SMART Goals (what, due date, why, steps), foldable Weekly Focus, and Daily/Weekly/Monthly execution (`DAY`, `WEEK`, `MONTH` with ABC priorities `✓•‖◎→✕`, 10-minute `Plan | Do` timeboxing, and Daily Records).

#### Scenario: Operating Accord completely without AI
- **WHEN** a user runs Accord with no external AI tokens, MCP clients, or bootstrap imports
- **THEN** all planner views (`DAY`, `WEEK`, `MONTH`, Weekly Focus, Major Tasks, SMART Goals, Core Values, Principles & Roles, Records, Backlog/Inbox) and project/wiki views operate with zero AI dependency and zero server LLM API keys

### Requirement: Human-Only Priority and Deferral Renegotiation
The system SHALL allow only humans to assign task priorities (`A/B/C`, `1/2/3`) and SHALL NOT automatically demote or hide unfinished tasks without explicit user choice.

#### Scenario: Reviewing unfinished tasks from previous days
- **WHEN** tasks planned on an earlier date remain open
- **THEN** the planner surfaces them with their factual carry count and lets the user explicitly choose to carry forward, reschedule, move to backlog/inbox, or cancel
