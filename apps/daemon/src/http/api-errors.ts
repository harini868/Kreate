import type { ApiError, ApiErrorCode, ApiErrorResponse } from '@open-design/contracts';
import type { Response } from 'express';

export function createCompatApiError(
  code: ApiErrorCode,
  message: string,
  init: Omit<ApiError, 'code' | 'message'> = {},
): ApiError {
  return { code, message, ...init };
}

export function createCompatApiErrorResponse(
  code: ApiErrorCode,
  message: string,
  init: Omit<ApiError, 'code' | 'message'> = {},
): ApiErrorResponse {
  return { error: createCompatApiError(code, message, init) };
}

export function sendApiError(
  res: Response,
  status: number,
  code: ApiErrorCode,
  message: string,
  init: Omit<ApiError, 'code' | 'message'> = {},
): Response<ApiErrorResponse> {
  // TEMPORARY DEBUG LOGGING — remove once the FK constraint bug is found.
  return res
    .status(status)
    .json(createCompatApiErrorResponse(code, message, init));
}
