import { NextResponse } from "next/server"

export async function GET(): Promise<NextResponse> {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production"
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  throw new Error("Synthetic exception from /api/debug/exception")
}
