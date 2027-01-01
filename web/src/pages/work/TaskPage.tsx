import { useNavigate, useParams } from "@tanstack/react-router";
import { TaskDetail } from "./project/TaskDetail";
import { Notice } from "./project/ui";
import "../../styles/projects.css";

export { TaskDetail };

/** 작업 상세 전체 화면. 닫으면 앱 안의 앞 화면으로, 없으면 프로젝트 목록으로. */
export function TaskPage() {
  const { ws, id } = useParams({ from: "/w/$ws/tasks/$id" });
  const navigate = useNavigate();
  const close = () => {
    // 앱 안에서 온 경우만 뒤로 간다. 주소창으로 바로 연 경우(앞 화면이 앱 밖)는 프로젝트 목록으로.
    const idx = (window.history.state as { __TSR_index?: number } | null)?.__TSR_index ?? 0;
    if (idx > 0) window.history.back();
    else void navigate({ to: "/w/$ws/projects", params: { ws }, search: {} });
  };
  return (
    <>
      <TaskDetail key={id} ws={ws} id={id} onClose={close} />
      <Notice />
    </>
  );
}
