import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { StudentIdService } from '@/lib/student-id-service';

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized: Valid session required.' },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, status, onboarding_completed')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || profile.role !== 'student') {
      return NextResponse.json(
        { error: 'Forbidden: Only student accounts can register a Student ID.' },
        { status: 403 }
      );
    }

    if (profile.status === 'suspended' || profile.onboarding_completed === false) {
      return NextResponse.json(
        { error: 'Forbidden: Complete onboarding with an active account first.' },
        { status: 403 }
      );
    }

    // Bind strictly to authenticated user ID; ignore any client-submitted userId
    const studentIdCode = await StudentIdService.getOrAssignStudentId(user.id);
    return NextResponse.json({ success: true, student_id_code: studentIdCode });
  } catch (err: unknown) {
    console.error('[POST /api/student/register-id Error]:', err);
    return NextResponse.json(
      { error: 'Failed to assign Student ID.' },
      { status: 500 }
    );
  }
}
