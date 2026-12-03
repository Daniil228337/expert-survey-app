import type { SurveyObject } from "@/types/survey";

export interface WizardValidationError {
  field: string;
  code: string;
  message: string;
}

/** Мгновенная валидация шага 2 (Б1 §10). Бэкенд проверяет повторно. */
export function validateStep2(values: {
  name: string;
  objects: SurveyObject[];
  instructionText: string;
}): WizardValidationError[] {
  const errors: WizardValidationError[] = [];

  const name = values.name.trim();
  if (name.length === 0) {
    errors.push({ field: "name", code: "REQUIRED", message: "Название обязательно" });
  } else if (name.length > 200) {
    errors.push({ field: "name", code: "MAX_LENGTH", message: "Название — не более 200 символов" });
  }

  if (values.objects.length < 2) {
    errors.push({ field: "objects", code: "MIN_2", message: "Минимум 2 объекта" });
  }

  values.objects.forEach((object, index) => {
    const objectName = object.name.trim();
    if (objectName.length === 0) {
      errors.push({
        field: `objects[${index}].name`,
        code: "REQUIRED",
        message: "Название объекта не может быть пустым",
      });
    } else if (objectName.length > 100) {
      errors.push({
        field: `objects[${index}].name`,
        code: "MAX_LENGTH",
        message: "Название объекта — не более 100 символов",
      });
    }
    if (object.description.length > 500) {
      errors.push({
        field: `objects[${index}].description`,
        code: "MAX_LENGTH",
        message: "Описание объекта — не более 500 символов",
      });
    }
  });

  if (values.instructionText.length > 2000) {
    errors.push({
      field: "instructionText",
      code: "MAX_LENGTH",
      message: "Инструкция — не более 2000 символов",
    });
  }

  return errors;
}