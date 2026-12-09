// Shared helper utilities for Server Actions.
// Keep this file WITHOUT "use server" so helpers are not exposed as public endpoints.

import { z } from "zod";

export type FieldErrors<T = Record<string, unknown>> = Partial<
  Record<keyof T & string, string[]>
>;

export type ActionResult<
  TData = undefined,
  TInput = Record<string, unknown>,
> =
  | {
      ok: true;
      data: TData;
      message?: string;
    }
  | {
      ok: false;
      message: string;
      fieldErrors?: FieldErrors<TInput>;
    };

export function actionSuccess<TData = undefined>(
  data?: TData,
  message?: string
): ActionResult<TData, never> {
  return {
    ok: true,
    data: data as TData,
    ...(message !== undefined ? { message } : {}),
  };
}

export function actionError<TInput = Record<string, unknown>>(
  message: string,
  fieldErrors?: FieldErrors<TInput>
): ActionResult<never, TInput> {
  return {
    ok: false,
    message,
    ...(fieldErrors ? { fieldErrors } : {}),
  };
}

export function formDataToObject(
  formData: FormData
): Record<string, FormDataEntryValue | FormDataEntryValue[]> {
  const result: Record<string, FormDataEntryValue | FormDataEntryValue[]> = {};

  for (const [key, value] of formData.entries()) {
    const existing = result[key];
    if (existing === undefined) {
      result[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      result[key] = [existing, value];
    }
  }

  return result;
}

export function validateActionInput<TSchema extends z.ZodType>(
  schema: TSchema,
  input: FormData | unknown,
  errorMessage = "Periksa kembali data yang kamu masukkan."
):
  | { ok: true; data: z.infer<TSchema> }
  | { ok: false; message: string; fieldErrors: FieldErrors<z.infer<TSchema>> } {
  const raw = input instanceof FormData ? formDataToObject(input) : input;
  const parsed = schema.safeParse(raw);

  if (!parsed.success) {
    const { fieldErrors } = z.flattenError(parsed.error);
    return {
      ok: false,
      message: errorMessage,
      fieldErrors: fieldErrors as FieldErrors<z.infer<TSchema>>,
    };
  }

  return { ok: true, data: parsed.data };
}
