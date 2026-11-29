import { NextResponse } from 'next/server';

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
};

export function jsonOk<T>(data: T, status = 200, cors = false) {
  return NextResponse.json(data, {
    status,
    headers: cors ? CORS_HEADERS : undefined,
  });
}

export function jsonError(message: string, status = 400, cors = false) {
  return NextResponse.json(
    { ok: false, error: message },
    {
      status,
      headers: cors ? CORS_HEADERS : undefined,
    }
  );
}

export function corsPreflight() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}
