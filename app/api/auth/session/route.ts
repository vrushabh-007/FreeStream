import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

// GET /api/auth/session - Get current logged-in user
export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ authenticated: false, user: null });
    }

    const user = await prisma.user.findUnique({
      where: { id: sessionUser.userId },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        profiles: true,
      },
    });

    if (!user) {
      // Clear token if user record was deleted
      const response = NextResponse.json({ authenticated: false, user: null });
      response.cookies.delete("token");
      return response;
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar: user.profiles[0]?.avatar || "",
        settings: user.profiles[0]?.settings ? JSON.parse(user.profiles[0].settings) : {},
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE /api/auth/session - Logout
export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set("token", "", {
    httpOnly: true,
    expires: new Date(0),
    path: "/",
  });
  return response;
}
