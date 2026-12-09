import { handleApiError } from '@/lib/api/error-handler';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/middleware';
import { DEFAULT_BOT_REPO, isBotRepo, readBotRepo, writeBotRepo } from '@/lib/bot/bot-repo';
import { BOT_DIR } from '@/lib/bot/bot-update';

/** GET /api/bot/bot-repo — GitHub repo bot updates come from. Admin-only. */
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ detail: 'Administratorrechte erforderlich' }, { status: 403 });
    }
    return NextResponse.json({ repo: readBotRepo(BOT_DIR), defaultRepo: DEFAULT_BOT_REPO });
  } catch (error) {
    return handleApiError(error);
  }
}

/** PUT /api/bot/bot-repo { repo: "owner/name" } — switch the source of bot updates (empty = original repo). Admin-only. */
export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ detail: 'Administratorrechte erforderlich' }, { status: 403 });
    }
    const body = await request.json().catch(() => ({}));
    const raw = typeof body.repo === 'string' ? body.repo.trim() : '';
    const repo = raw === '' ? DEFAULT_BOT_REPO : raw;
    if (!isBotRepo(repo)) {
      return NextResponse.json({ detail: 'Ungültiges Repo – erwartet wird „Besitzer/Name“, z. B. andreas13xxx/kleinanzeigen-bot' }, { status: 400 });
    }
    writeBotRepo(BOT_DIR, repo);
    return NextResponse.json({ repo: readBotRepo(BOT_DIR), defaultRepo: DEFAULT_BOT_REPO });
  } catch (error) {
    return handleApiError(error);
  }
}
