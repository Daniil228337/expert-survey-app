import { call } from "@/services/tauri";
import type { PublishInfo, ServerStatus } from "@/types/survey";

export const publishToServer = (surveyId: string) =>
  call<PublishInfo>("publish_to_server", { surveyId });

export const unpublish = (surveyId: string) =>
  call<void>("unpublish", { surveyId });

export const getServerStatus = () => call<ServerStatus>("get_server_status");