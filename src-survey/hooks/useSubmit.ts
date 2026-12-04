import { useCallback, useState } from "react";
import type { ExpertResponseWire, SurveyPayload } from "../types";

function sanitize(value: string): string {
  const cleaned = value.trim().replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, "_");
  return cleaned === "" ? "expert" : cleaned;
}

export function useSubmit(payload: SurveyPayload) {
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (expertName: string, ranking: string[], startedAt: string) => {
      setSubmitting(true);
      setError(null);
      try {
        if (payload.mode !== "offline") {
          throw new Error("Серверный режим появится на следующем этапе разработки");
        }

        const now = new Date();
        const started = new Date(startedAt);
        const duration = Number.isNaN(started.getTime())
          ? 0
          : Math.max(0, Math.round((now.getTime() - started.getTime()) / 1000));

        const response: ExpertResponseWire = {
          schema_version: 1,
          survey_uuid: payload.surveyId,
          method_id: payload.config.method,
          config_version: payload.configVersion,
          expert: { name: expertName.trim() },
          submitted_at: now.toISOString(),
          judgments: { ranking },
          metadata: {
            mode: payload.mode,
            user_agent: navigator.userAgent,
            duration_seconds: duration,
          },
        };

        const blob = new Blob([JSON.stringify(response, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `response_${sanitize(payload.config.name)}_${sanitize(expertName)}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        setDone(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Не удалось сохранить файл ответа");
      } finally {
        setSubmitting(false);
      }
    },
    [payload]
  );

  return { submit, submitting, done, error };
}