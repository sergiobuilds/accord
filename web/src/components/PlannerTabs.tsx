import { useNavigate } from "@tanstack/react-router";
import { Button } from "@astryxdesign/core/Button";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Tab, TabList } from "@astryxdesign/core/TabList";

export type PlannerTab = "day" | "week" | "month" | "compass" | "major" | "goals" | "mission" | "records";

const CALENDAR_TABS: [PlannerTab, string][] = [
  ["day", "일간"],
  ["week", "주간"],
  ["month", "월간"],
];

const HARNESS_TABS: [PlannerTab, string][] = [
  ["major", "주요업무"],
  ["goals", "목표"],
  ["mission", "원칙"],
  ["records", "기록"],
];

/** 왼쪽: 일간/주간/월간 단일 드롭다운 전환, 오른쪽: 주요업무·목표·원칙·기록 + 주간 기준 책갈피 토글. */
export function PlannerTabs({
  ws,
  active,
  compassOpen,
  onToggleCompass,
}: {
  ws: string;
  active: PlannerTab;
  compassOpen?: boolean;
  onToggleCompass?: () => void;
}) {
  const navigate = useNavigate();
  const isCalendar = active === "day" || active === "week" || active === "month";
  const currentCalLabel = CALENDAR_TABS.find(([k]) => k === active)?.[1] ?? "일간";
  const go = (next: PlannerTab) => void navigate({ to: `/w/$ws/${next}`, params: { ws } });

  return (
    <div className="accord-planner-bar">
      <div className="accord-planner-cal">
        <DropdownMenu
          button={{
            label: currentCalLabel,
            variant: isCalendar ? "secondary" : "ghost",
            size: "sm",
          }}
          hasChevron
          placement="below"
          alignment="start"
          presentation="popover"
          menuWidth={128}
          items={CALENDAR_TABS.map(([key, label]) => ({
            id: key,
            label,
            endContent: active === key ? <span className="hint">✓</span> : undefined,
            onClick: () => go(key),
          }))}
        />
      </div>
      <div className="accord-planner-right">
        <div className="accord-planner-links">
          <TabList
            size="sm"
            overflow="auto"
            value={isCalendar ? "__none__" : active}
            onChange={(next) => { if (next !== "__none__") go(next as PlannerTab); }}
          >
            {HARNESS_TABS.map(([key, label]) => (
              <Tab key={key} value={key} label={label} />
            ))}
          </TabList>
        </div>
        {isCalendar && onToggleCompass ? (
          <div className="accord-planner-compass-btn">
            <Button
              type="button"
              size="sm"
              variant={compassOpen ? "secondary" : "ghost"}
              label={compassOpen ? "주간 기준 접기" : "주간 기준"}
              onClick={onToggleCompass}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
