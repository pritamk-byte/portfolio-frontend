import { NextResponse } from 'next/server';

const BLOCKED_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '169.254.169.254',
  'metadata.google.internal',
]);

function isPrivateIpOrHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (/^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (/^127\./.test(host) || /^169\.254\./.test(host)) return true;
  if (host === 'emkc.org' || host.endsWith('.emkc.org')) return true;
  return false;
}

function validateRunnerUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (isPrivateIpOrHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ message: 'Invalid JSON payload' }, { status: 400 });
    }

    const runnerRaw =
      typeof body.runnerUrl === 'string' && body.runnerUrl.trim()
        ? body.runnerUrl.trim()
        : process.env.SELF_HOSTED_PISTON_URL || '';

    if (!runnerRaw) {
      return NextResponse.json(
        {
          message:
            'No self-hosted code runner configured. Use the built-in JS/TS runner or configure a self-hosted HTTPS runner URL in VS Code Runner Settings.',
        },
        { status: 400 }
      );
    }

    const validUrl = validateRunnerUrl(runnerRaw);
    if (!validUrl) {
      return NextResponse.json(
        { message: 'Invalid runner URL. Provide a public HTTPS endpoint for your self-hosted runner.' },
        { status: 400 }
      );
    }

    const language = typeof body.language === 'string' ? body.language.slice(0, 32) : '';
    const version = typeof body.version === 'string' ? body.version.slice(0, 32) : '*';
    const stdin = typeof body.stdin === 'string' ? body.stdin.slice(0, 8000) : '';
    const files = Array.isArray(body.files)
      ? body.files.slice(0, 4).map((f: { name?: unknown; content?: unknown }) => ({
          name: typeof f?.name === 'string' ? f.name.slice(0, 64) : 'main',
          content: typeof f?.content === 'string' ? f.content.slice(0, 64000) : '',
        }))
      : [];

    if (!language || files.length === 0) {
      return NextResponse.json({ message: 'Missing language or source files.' }, { status: 400 });
    }

    const res = await fetch(validUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, version, files, stdin }),
      signal: AbortSignal.timeout(8000),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return NextResponse.json(
        { message: `Self-hosted runner returned status ${res.status}.` },
        { status: res.status >= 400 && res.status < 600 ? res.status : 502 }
      );
    }

    return NextResponse.json({
      compile: data?.compile
        ? { stdout: String(data.compile.stdout || ''), stderr: String(data.compile.stderr || ''), code: data.compile.code ?? 0 }
        : undefined,
      run: data?.run
        ? { stdout: String(data.run.stdout || ''), stderr: String(data.run.stderr || ''), code: data.run.code ?? 0 }
        : undefined,
    });
  } catch {
    return NextResponse.json(
      { message: 'Unable to reach the configured self-hosted code runner.' },
      { status: 502 }
    );
  }
}
