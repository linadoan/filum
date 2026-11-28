import { NextResponse } from 'next/server';
import { joinWaitlist } from '@/lib/join';

// Plain POST endpoint (stable across deployments, unlike server actions in an old open tab).
export async function POST(request: Request) {
  const formData = await request.formData();
  const result = await joinWaitlist(formData);
  return NextResponse.json(result);
}
